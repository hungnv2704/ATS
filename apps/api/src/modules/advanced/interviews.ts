import type { FastifyInstance } from 'fastify';
import {
  isDepartmentScoped,
  safeJsonParse,
  type InterviewParticipant,
  type Recommendation,
} from '@talentvision/types';
import { prisma } from '../../core/prisma.js';
import { requireAuth, requireRole } from '../../core/auth.js';
import { writeAuditLog } from '../../core/audit.js';

interface ConflictItem {
  userId: string;
  interviewerId: string;
  interviewerName: string;
  name: string;
  interviewId: string;
  start: string;
  end: string;
  message: string;
}

function formatTimeHHMM(d: Date): string {
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false });
}

async function detectInterviewerConflicts(params: {
  interviewerIds: string[];
  scheduledAt: Date;
  durationMinutes: number;
  excludeInterviewId?: string;
}): Promise<ConflictItem[]> {
  const { interviewerIds, scheduledAt, durationMinutes, excludeInterviewId } = params;
  if (!interviewerIds.length || Number.isNaN(scheduledAt.getTime())) return [];

  const startMs = scheduledAt.getTime();
  const endMs = startMs + durationMinutes * 60_000;

  // Query active interviews within +/- 24 hours to check overlap
  const windowStart = new Date(startMs - 86_400_000);
  const windowEnd = new Date(endMs + 86_400_000);

  const candidates = await prisma.interviewSchedule.findMany({
    where: {
      status: { not: 'CANCELLED' },
      scheduledAt: { gte: windowStart, lte: windowEnd },
      ...(excludeInterviewId ? { id: { not: excludeInterviewId } } : {}),
    },
  });

  const conflicts: ConflictItem[] = [];
  for (const iv of candidates) {
    const ivStart = iv.scheduledAt.getTime();
    const ivEnd = ivStart + (iv.durationMinutes || 60) * 60_000;
    if (startMs < ivEnd && endMs > ivStart) {
      const participants = safeJsonParse<Array<{ userId?: string; id?: string; name: string }>>(
        iv.participantsJson,
        [],
      );
      for (const p of participants) {
        const pid = p.userId ?? p.id;
        if (pid && interviewerIds.includes(pid)) {
          const startStr = formatTimeHHMM(iv.scheduledAt);
          const endStr = formatTimeHHMM(new Date(ivEnd));
          conflicts.push({
            userId: pid,
            interviewerId: pid,
            interviewerName: p.name,
            name: p.name,
            interviewId: iv.id,
            start: startStr,
            end: endStr,
            message: `Người phỏng vấn ${p.name} đã có lịch họp khác vào lúc ${startStr} - ${endStr}.`,
          });
        }
      }
    }
  }
  return conflicts;
}

function buildSkillGapQuestions(params: {
  candidateName: string;
  jobTitle: string;
  skills: string[];
  missingSkills: string[];
}) {
  const { candidateName, jobTitle, skills, missingSkills } = params;
  const topSkill = skills[0] || 'kiến trúc hệ thống & chuyên môn cốt lõi';
  const gap1 = missingSkills[0];
  const gap2 = missingSkills[1];

  const technical: string[] = [];
  if (gap1) {
    technical.push(
      `[Skill Gap: ${gap1}] Hồ sơ của ${candidateName} chưa nêu sâu về ${gap1}. Hãy mô tả cách bạn sẽ tiếp cận hoặc áp dụng ${gap1} vào bài toán thực tế của vị trí ${jobTitle}?`,
    );
  } else {
    technical.push(
      `Hãy trình bày cách bạn thiết kế giải pháp ${topSkill} để đảm bảo tính toàn vẹn dữ liệu và chống xung đột (race-condition) khi tải cao?`,
    );
  }

  if (gap2) {
    technical.push(
      `[Skill Gap: ${gap2}] Bạn đã từng tìm hiểu hoặc giải quyết vấn đề tương đương ${gap2} bằng công cụ/phương pháp nào khác chưa?`,
    );
  } else {
    technical.push(
      `Trong các kỹ năng ${skills.slice(0, 3).join(', ') || topSkill}, đâu là quyết định thiết kế kỹ thuật khó khăn nhất bạn từng đưa ra?`,
    );
  }

  const experience = [
    `Kể về một dự án thực tế gần đây nhất bạn trực tiếp sử dụng ${topSkill} từ giai đoạn thiết kế đến khi vận hành ổn định?`,
    `Khi phát hiện yêu cầu nghiệp vụ hoặc đặc tả có điểm mâu thuẫn ở giai đoạn giữa dự án, bạn xử lý và phối hợp với các bên liên quan thế nào?`,
  ];

  const behavioral = [
    `Khi có bất đồng quan điểm chuyên môn với đồng nghiệp hoặc Hiring Manager dưới áp lực deadline gấp, bạn ưu tiên giải quyết theo nguyên tắc nào?`,
    `Điều gì trong môi trường làm việc và văn hóa kỹ thuật giúp bạn phát huy tối đa hiệu suất?`,
  ];

  return {
    technical,
    experience,
    behavioral,
    label: '[AI Generated]',
    generatedAt: new Date().toISOString(),
  };
}

function normalizeScoresToObject(rawScoresJson: string): Record<string, number> {
  const parsed = safeJsonParse<unknown>(rawScoresJson, {});
  if (Array.isArray(parsed)) {
    const out: Record<string, number> = {};
    for (const item of parsed) {
      if (item && typeof item === 'object') {
        const rec = item as { criterion?: string; key?: string; score?: number };
        const k = rec.criterion ?? rec.key;
        if (k && typeof rec.score === 'number') {
          out[k] = rec.score;
          // Also map snake_case <-> camelCase aliases so UI works seamlessly
          if (k === 'expertise') out.technical = rec.score;
          if (k === 'problem_solving') out.problemSolving = rec.score;
          if (k === 'culture_fit') out.cultureFit = rec.score;
        }
      }
    }
    return out;
  }
  if (parsed && typeof parsed === 'object') {
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'number') out[k] = v;
    }
    return out;
  }
  return {};
}

export async function registerInterviewRoutes(app: FastifyInstance) {
  /**
   * GET /api/interviews
   */
  app.get('/api/interviews', { preHandler: [requireAuth] }, async (request) => {
    const user = request.user;
    const deptFilter = isDepartmentScoped(user.role) && user.departmentId ? user.departmentId : undefined;

    const list = await prisma.interviewSchedule.findMany({
      where: deptFilter ? { application: { job: { departmentId: deptFilter } } } : {},
      include: {
        application: {
          include: {
            candidate: true,
            job: true,
          },
        },
        evaluations: true,
      },
      orderBy: { scheduledAt: 'asc' },
    });

    return list.map((iv) => {
      const participants = safeJsonParse<Array<{ userId?: string; id?: string; name: string; email?: string; role?: string }>>(
        iv.participantsJson,
        [],
      ).map((p) => ({
        id: p.userId ?? p.id,
        userId: p.userId ?? p.id,
        name: p.name,
        email: p.email,
        role: p.role,
      }));

      return {
        id: iv.id,
        applicationId: iv.applicationId,
        roundName: iv.roundName,
        roundStage: iv.roundStage,
        format: iv.format,
        scheduledAt: iv.scheduledAt.toISOString(),
        durationMinutes: iv.durationMinutes,
        meetingLink: iv.meetingLink,
        location: iv.location,
        status: iv.status,
        candidateName: iv.application.candidate.fullName,
        jobTitle: iv.application.job.title,
        candidate: {
          id: iv.application.candidate.id,
          fullName: iv.application.candidate.fullName,
          email: iv.application.candidate.email,
        },
        job: {
          id: iv.application.job.id,
          title: iv.application.job.title,
        },
        participants,
        evaluationCount: iv.evaluations.length,
      };
    });
  });

  /**
   * POST /api/interviews/check-conflict
   */
  app.post('/api/interviews/check-conflict', { preHandler: [requireAuth] }, async (request) => {
    const body = (request.body ?? {}) as {
      interviewerIds?: string[];
      scheduledAt?: string;
      durationMinutes?: number;
      excludeId?: string;
    };

    const conflicts = await detectInterviewerConflicts({
      interviewerIds: Array.isArray(body.interviewerIds) ? body.interviewerIds : [],
      scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : new Date(),
      durationMinutes: Number(body.durationMinutes) || 60,
      excludeInterviewId: body.excludeId,
    });

    return { conflicts };
  });

  /**
   * POST /api/interviews
   * Checks interviewer time conflicts -> 409 { code: 'CONFLICT', conflicts } unless force: true (AC-26)
   */
  app.post(
    '/api/interviews',
    { preHandler: [requireAuth, requireRole('ADMIN', 'RECRUITER', 'HIRING_MANAGER')] },
    async (request, reply) => {
      const body = (request.body ?? {}) as {
        applicationId?: string;
        roundName?: string;
        roundStage?: 'INTERVIEW_1' | 'INTERVIEW_2';
        format?: 'ONLINE' | 'OFFLINE';
        scheduledAt?: string;
        durationMinutes?: number;
        meetingLink?: string;
        location?: string;
        interviewerIds?: string[];
        force?: boolean;
      };

      if (!body.applicationId) {
        return reply.status(400).send({ message: 'Vui lòng chọn hồ sơ ứng viên.', code: 'VALIDATION_ERROR' });
      }

      const application = await prisma.application.findUnique({
        where: { id: body.applicationId },
        include: { candidate: true, job: true },
      });

      if (!application) {
        return reply.status(404).send({ message: 'Không tìm thấy hồ sơ ứng viên.', code: 'NOT_FOUND' });
      }

      const scheduledAt = body.scheduledAt ? new Date(body.scheduledAt) : new Date(Date.now() + 86_400_000);
      const durationMinutes = Number(body.durationMinutes) || 60;
      const interviewerIds = Array.isArray(body.interviewerIds) ? body.interviewerIds : [];

      // AC-26: Conflict detection
      const conflicts = await detectInterviewerConflicts({
        interviewerIds,
        scheduledAt,
        durationMinutes,
      });

      if (conflicts.length > 0 && !body.force) {
        return reply.status(409).send({
          code: 'CONFLICT',
          message: conflicts[0].message,
          conflicts,
        });
      }

      // Resolve interviewer participant records
      const users = interviewerIds.length
        ? await prisma.user.findMany({ where: { id: { in: interviewerIds } } })
        : [];
      const participants: InterviewParticipant[] = users.map((u) => ({
        userId: u.id,
        name: u.name,
        email: u.email,
        role: u.role as InterviewParticipant['role'],
      }));

      // Generate skill-gap AI questions (AC-32)
      const parsedProfile = safeJsonParse<{ skills?: string[] }>(application.candidate.parsedProfileJson, {});
      const aiSummary = safeJsonParse<{ breakdown?: { missingSkills?: string[] } }>(application.aiSummaryJson, {});
      const aiQuestions = buildSkillGapQuestions({
        candidateName: application.candidate.fullName,
        jobTitle: application.job.title,
        skills: parsedProfile.skills ?? [],
        missingSkills: aiSummary.breakdown?.missingSkills ?? [],
      });

      const roundName = (body.roundName || 'Phỏng vấn Vòng 1').trim();
      const roundStage =
        body.roundStage || (roundName.includes('2') ? 'INTERVIEW_2' : 'INTERVIEW_1');
      const format = body.format === 'OFFLINE' ? 'OFFLINE' : 'ONLINE';

      const created = await prisma.interviewSchedule.create({
        data: {
          applicationId: application.id,
          roundName,
          roundStage,
          format,
          scheduledAt,
          durationMinutes,
          meetingLink:
            format === 'ONLINE'
              ? body.meetingLink || `https://meet.talentvision.vn/${application.trackingCode.toLowerCase()}`
              : null,
          location: format === 'OFFLINE' ? body.location || 'Phòng họp Fansipan - Tầng 12' : 'Google Meet',
          status: 'SCHEDULED',
          participantsJson: JSON.stringify(participants),
          aiQuestionsJson: JSON.stringify(aiQuestions),
          icsUid: `ics-${Date.now()}@talentvision.vn`,
          createdById: request.user.id,
        },
      });

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: 'CREATE',
        entityType: 'InterviewSchedule',
        entityId: created.id,
        ipAddress: request.ip,
        details: {
          applicationId: application.id,
          candidateName: application.candidate.fullName,
          roundName,
          scheduledAt: scheduledAt.toISOString(),
          forcedWithConflict: conflicts.length > 0,
        },
      });

      return reply.status(201).send({
        id: created.id,
        applicationId: created.applicationId,
        roundName: created.roundName,
        roundStage: created.roundStage,
        format: created.format,
        scheduledAt: created.scheduledAt.toISOString(),
        durationMinutes: created.durationMinutes,
        meetingLink: created.meetingLink,
        location: created.location,
        status: created.status,
        candidateName: application.candidate.fullName,
        jobTitle: application.job.title,
        participants,
        conflicts,
      });
    },
  );

  /**
   * POST /api/interviews/:id/reschedule
   */
  app.post(
    '/api/interviews/:id/reschedule',
    { preHandler: [requireAuth, requireRole('ADMIN', 'RECRUITER', 'HIRING_MANAGER')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const body = (request.body ?? {}) as {
        scheduledAt?: string;
        durationMinutes?: number;
        reason?: string;
        force?: boolean;
      };

      const existing = await prisma.interviewSchedule.findUnique({
        where: { id },
        include: { application: { include: { candidate: true, job: true } } },
      });
      if (!existing) {
        return reply.status(404).send({ message: 'Không tìm thấy lịch phỏng vấn.', code: 'NOT_FOUND' });
      }

      if (!body.scheduledAt) {
        return reply.status(400).send({ message: 'Vui lòng chọn thời gian phỏng vấn mới.', code: 'VALIDATION_ERROR' });
      }

      const newScheduledAt = new Date(body.scheduledAt);
      const durationMinutes = Number(body.durationMinutes) || existing.durationMinutes;
      const participants = safeJsonParse<Array<{ userId?: string; id?: string; name: string }>>(
        existing.participantsJson,
        [],
      );
      const interviewerIds = participants.map((p) => p.userId ?? p.id).filter(Boolean) as string[];

      const conflicts = await detectInterviewerConflicts({
        interviewerIds,
        scheduledAt: newScheduledAt,
        durationMinutes,
        excludeInterviewId: existing.id,
      });

      if (conflicts.length > 0 && !body.force) {
        return reply.status(409).send({
          code: 'CONFLICT',
          message: conflicts[0].message,
          conflicts,
        });
      }

      const updated = await prisma.interviewSchedule.update({
        where: { id },
        data: {
          scheduledAt: newScheduledAt,
          durationMinutes,
          status: 'RESCHEDULED',
        },
      });

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: 'UPDATE',
        entityType: 'InterviewSchedule',
        entityId: updated.id,
        ipAddress: request.ip,
        details: {
          action: 'RESCHEDULE',
          previousScheduledAt: existing.scheduledAt.toISOString(),
          newScheduledAt: newScheduledAt.toISOString(),
          reason: body.reason ?? '',
        },
      });

      return {
        id: updated.id,
        applicationId: updated.applicationId,
        roundName: updated.roundName,
        format: updated.format,
        scheduledAt: updated.scheduledAt.toISOString(),
        durationMinutes: updated.durationMinutes,
        status: updated.status,
        candidateName: existing.application.candidate.fullName,
        jobTitle: existing.application.job.title,
      };
    },
  );

  /**
   * POST /api/interviews/:id/cancel
   */
  app.post(
    '/api/interviews/:id/cancel',
    { preHandler: [requireAuth, requireRole('ADMIN', 'RECRUITER', 'HIRING_MANAGER')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const body = (request.body ?? {}) as { reason?: string };

      const existing = await prisma.interviewSchedule.findUnique({ where: { id } });
      if (!existing) {
        return reply.status(404).send({ message: 'Không tìm thấy lịch phỏng vấn.', code: 'NOT_FOUND' });
      }

      const updated = await prisma.interviewSchedule.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          cancelReason: (body.reason || 'Hủy lịch theo yêu cầu').trim(),
        },
      });

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: 'STATUS_CHANGE',
        entityType: 'InterviewSchedule',
        entityId: updated.id,
        ipAddress: request.ip,
        details: { status: 'CANCELLED', reason: updated.cancelReason },
      });

      return {
        id: updated.id,
        status: updated.status,
        cancelReason: updated.cancelReason,
      };
    },
  );

  /**
   * GET /api/interviews/:id/ics
   * AC-27: Standard iCalendar (.ics) file response
   */
  app.get('/api/interviews/:id/ics', { preHandler: [requireAuth] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const iv = await prisma.interviewSchedule.findUnique({
      where: { id },
      include: {
        application: {
          include: { candidate: true, job: true },
        },
      },
    });

    if (!iv) {
      return reply.status(404).send({ message: 'Không tìm thấy lịch phỏng vấn.', code: 'NOT_FOUND' });
    }

    const start = iv.scheduledAt;
    const end = new Date(start.getTime() + (iv.durationMinutes || 60) * 60_000);
    const fmtIcsDate = (d: Date) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const participants = safeJsonParse<Array<{ name: string; email?: string }>>(iv.participantsJson, []);

    const summary = `[TalentVision] ${iv.roundName} - ${iv.application.candidate.fullName} (${iv.application.job.title})`;
    const location = iv.format === 'ONLINE' ? iv.meetingLink || 'Google Meet' : iv.location || 'Văn phòng TalentVision';
    const description = [
      `Ứng viên: ${iv.application.candidate.fullName} (${iv.application.candidate.email})`,
      `Vị trí: ${iv.application.job.title}`,
      `Vòng: ${iv.roundName}`,
      `Hội đồng phỏng vấn: ${participants.map((p) => p.name).join(', ') || 'Chuyên viên phỏng vấn'}`,
      iv.meetingLink ? `Link tham dự: ${iv.meetingLink}` : '',
    ]
      .filter(Boolean)
      .join('\\n');

    const icsLines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//TalentVision//ATS//VI',
      'CALSCALE:GREGORIAN',
      'METHOD:REQUEST',
      'BEGIN:VEVENT',
      `UID:${iv.icsUid || `${iv.id}@talentvision.vn`}`,
      `DTSTAMP:${fmtIcsDate(new Date())}`,
      `DTSTART:${fmtIcsDate(start)}`,
      `DTEND:${fmtIcsDate(end)}`,
      `SUMMARY:${summary}`,
      `DESCRIPTION:${description}`,
      `LOCATION:${location}`,
      'STATUS:CONFIRMED',
      'END:VEVENT',
      'END:VCALENDAR',
    ];

    return reply
      .header('Content-Type', 'text/calendar; charset=utf-8')
      .header('Content-Disposition', `attachment; filename="interview-${iv.id}.ics"`)
      .send(icsLines.join('\r\n'));
  });

  /**
   * GET /api/interviews/:id/questions
   * AC-32: AI Skill-Gap Interview Questions
   */
  app.get('/api/interviews/:id/questions', { preHandler: [requireAuth] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const iv = await prisma.interviewSchedule.findUnique({
      where: { id },
      include: {
        application: {
          include: { candidate: true, job: true },
        },
      },
    });

    if (!iv) {
      return reply.status(404).send({ message: 'Không tìm thấy lịch phỏng vấn.', code: 'NOT_FOUND' });
    }

    const stored = safeJsonParse<{
      technical?: string[];
      experience?: string[];
      behavioral?: string[];
      generatedAt?: string;
    }>(iv.aiQuestionsJson, {});

    if (stored.technical?.length && stored.experience?.length && stored.behavioral?.length) {
      return {
        technical: stored.technical,
        experience: stored.experience,
        behavioral: stored.behavioral,
        label: '[AI Generated]',
        generatedAt: stored.generatedAt ?? iv.createdAt.toISOString(),
      };
    }

    const parsedProfile = safeJsonParse<{ skills?: string[] }>(
      iv.application.candidate.parsedProfileJson,
      {},
    );
    const aiSummary = safeJsonParse<{ breakdown?: { missingSkills?: string[] } }>(
      iv.application.aiSummaryJson,
      {},
    );

    const generated = buildSkillGapQuestions({
      candidateName: iv.application.candidate.fullName,
      jobTitle: iv.application.job.title,
      skills: parsedProfile.skills ?? [],
      missingSkills: aiSummary.breakdown?.missingSkills ?? [],
    });

    await prisma.interviewSchedule.update({
      where: { id: iv.id },
      data: { aiQuestionsJson: JSON.stringify(generated) },
    });

    return generated;
  });

  /**
   * GET /api/interviews/:id/evaluations
   * Independence rule: If user is INTERVIEWER, hide other interviewers' evaluations until all panel members have submitted (or user has submitted).
   * Recruiter/Admin/HM see all submitted evaluations.
   */
  app.get('/api/interviews/:id/evaluations', { preHandler: [requireAuth] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const user = request.user;

    const iv = await prisma.interviewSchedule.findUnique({
      where: { id },
      include: {
        evaluations: {
          include: { interviewer: true },
          orderBy: { submittedAt: 'asc' },
        },
      },
    });

    if (!iv) {
      return reply.status(404).send({ message: 'Không tìm thấy lịch phỏng vấn.', code: 'NOT_FOUND' });
    }

    const participants = safeJsonParse<Array<{ userId?: string; id?: string }>>(iv.participantsJson, []);
    const expectedCount = Math.max(1, participants.length);
    const allPanelSubmitted = iv.evaluations.filter((e) => e.isLocked).length >= expectedCount;

    const visibleEvaluations =
      user.role === 'INTERVIEWER' && !allPanelSubmitted
        ? iv.evaluations.filter((e) => e.interviewerId === user.id)
        : iv.evaluations;

    return visibleEvaluations.map((ev) => ({
      id: ev.id,
      interviewId: ev.interviewId,
      interviewerId: ev.interviewerId,
      interviewerName: ev.interviewer.name,
      scores: normalizeScoresToObject(ev.scoresJson),
      scoresArray: safeJsonParse<unknown[]>(ev.scoresJson, []),
      totalScore: ev.totalScore,
      strengths: ev.strengths,
      weaknesses: ev.weaknesses,
      recommendation: ev.recommendation as Recommendation,
      isLocked: ev.isLocked,
      submittedAt: ev.submittedAt?.toISOString() ?? null,
      unlockedAt: ev.unlockedAt?.toISOString() ?? null,
      unlockReason: ev.unlockReason,
    }));
  });

  /**
   * POST /api/interviews/:id/evaluations
   * AC-28: Submits scorecard and locks it (`isLocked: true`). Blocks edit if already locked.
   */
  app.post(
    '/api/interviews/:id/evaluations',
    { preHandler: [requireAuth, requireRole('ADMIN', 'RECRUITER', 'HIRING_MANAGER', 'INTERVIEWER')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const user = request.user;

      const iv = await prisma.interviewSchedule.findUnique({
        where: { id },
        include: { evaluations: true },
      });

      if (!iv) {
        return reply.status(404).send({ message: 'Không tìm thấy lịch phỏng vấn.', code: 'NOT_FOUND' });
      }

      const existingEval = await prisma.interviewEvaluation.findUnique({
        where: {
          interviewId_interviewerId: {
            interviewId: iv.id,
            interviewerId: user.id,
          },
        },
      });

      if (existingEval && existingEval.isLocked) {
        return reply.status(409).send({
          code: 'SCORECARD_LOCKED',
          message:
            'Phiếu đánh giá Scorecard đã được khóa sau khi nộp (AC-28). Vui lòng yêu cầu Recruiter hoặc Admin mở khóa nếu cần chỉnh sửa.',
        });
      }

      const body = (request.body ?? {}) as {
        scores?: Record<string, number> | Array<{ criterion: string; score: number; comment?: string }>;
        strengths?: string;
        weaknesses?: string;
        recommendation?: Recommendation;
      };

      const scoreEntries: Array<{ criterion: string; score: number; comment?: string }> = [];
      if (Array.isArray(body.scores)) {
        for (const s of body.scores) {
          if (s && typeof s.criterion === 'string' && typeof s.score === 'number') {
            scoreEntries.push({
              criterion: s.criterion,
              score: Math.min(5, Math.max(1, Number(s.score))),
              comment: s.comment,
            });
          }
        }
      } else if (body.scores && typeof body.scores === 'object') {
        for (const [k, v] of Object.entries(body.scores)) {
          const num = Number(v);
          if (!Number.isNaN(num)) {
            scoreEntries.push({
              criterion: k,
              score: Math.min(5, Math.max(1, num)),
            });
          }
        }
      }

      if (scoreEntries.length === 0) {
        scoreEntries.push(
          { criterion: 'technical', score: 4 },
          { criterion: 'problemSolving', score: 4 },
          { criterion: 'communication', score: 4 },
          { criterion: 'cultureFit', score: 4 },
        );
      }

      const totalScore = Number(
        (scoreEntries.reduce((sum, s) => sum + s.score, 0) / scoreEntries.length).toFixed(2),
      );
      const recommendation: Recommendation =
        body.recommendation && ['RECOMMEND_HIRE', 'HOLD', 'REJECT'].includes(body.recommendation)
          ? body.recommendation
          : 'RECOMMEND_HIRE';

      const saved = await prisma.interviewEvaluation.upsert({
        where: {
          interviewId_interviewerId: {
            interviewId: iv.id,
            interviewerId: user.id,
          },
        },
        update: {
          scoresJson: JSON.stringify(scoreEntries),
          totalScore,
          strengths: (body.strengths ?? '').trim(),
          weaknesses: (body.weaknesses ?? '').trim(),
          recommendation,
          isLocked: true,
          submittedAt: new Date(),
        },
        create: {
          interviewId: iv.id,
          interviewerId: user.id,
          scoresJson: JSON.stringify(scoreEntries),
          totalScore,
          strengths: (body.strengths ?? '').trim(),
          weaknesses: (body.weaknesses ?? '').trim(),
          recommendation,
          isLocked: true,
          submittedAt: new Date(),
        },
        include: { interviewer: true },
      });

      // Mark interview COMPLETED if all participants submitted
      const participants = safeJsonParse<Array<{ userId?: string; id?: string }>>(iv.participantsJson, []);
      const totalEvals = await prisma.interviewEvaluation.count({
        where: { interviewId: iv.id, isLocked: true },
      });
      if (totalEvals >= Math.max(1, participants.length) && iv.status !== 'COMPLETED') {
        await prisma.interviewSchedule.update({
          where: { id: iv.id },
          data: { status: 'COMPLETED' },
        });
      }

      await writeAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: 'CREATE',
        entityType: 'InterviewEvaluation',
        entityId: saved.id,
        ipAddress: request.ip,
        details: {
          interviewId: iv.id,
          totalScore,
          recommendation,
          isLocked: true,
        },
      });

      return {
        id: saved.id,
        interviewId: saved.interviewId,
        interviewerId: saved.interviewerId,
        interviewerName: saved.interviewer.name,
        scores: normalizeScoresToObject(saved.scoresJson),
        totalScore: saved.totalScore,
        strengths: saved.strengths,
        weaknesses: saved.weaknesses,
        recommendation: saved.recommendation,
        isLocked: saved.isLocked,
        submittedAt: saved.submittedAt?.toISOString() ?? null,
      };
    },
  );

  /**
   * POST /api/evaluations/:id/unlock (and alias POST /api/interviews/:interviewId/evaluations/:id/unlock)
   * AC-28: Recruiter / Admin only + mandatory reason + AuditLog
   */
  const unlockHandler = async (request: any, reply: any) => {
    const { id } = request.params as { id: string };
    const body = (request.body ?? {}) as { reason?: string };
    const reason = (body.reason ?? '').trim();

    if (reason.length < 3) {
      return reply.status(400).send({
        message: 'Bắt buộc nhập lý do mở khóa phiếu đánh giá Scorecard (AC-28).',
        code: 'VALIDATION_ERROR',
      });
    }

    const evaluation = await prisma.interviewEvaluation.findUnique({
      where: { id },
      include: { interviewer: true },
    });

    if (!evaluation) {
      return reply.status(404).send({ message: 'Không tìm thấy phiếu đánh giá Scorecard.', code: 'NOT_FOUND' });
    }

    const updated = await prisma.interviewEvaluation.update({
      where: { id },
      data: {
        isLocked: false,
        unlockedById: request.user.id,
        unlockedAt: new Date(),
        unlockReason: reason,
      },
      include: { interviewer: true },
    });

    await writeAuditLog({
      actorId: request.user.id,
      actorEmail: request.user.email,
      action: 'UNLOCK_SCORECARD',
      entityType: 'InterviewEvaluation',
      entityId: updated.id,
      ipAddress: request.ip,
      details: {
        interviewId: updated.interviewId,
        interviewerId: updated.interviewerId,
        interviewerName: updated.interviewer.name,
        reason,
      },
    });

    return {
      id: updated.id,
      interviewId: updated.interviewId,
      interviewerId: updated.interviewerId,
      interviewerName: updated.interviewer.name,
      isLocked: updated.isLocked,
      unlockedAt: updated.unlockedAt?.toISOString() ?? null,
      unlockReason: updated.unlockReason,
    };
  };

  app.post(
    '/api/evaluations/:id/unlock',
    { preHandler: [requireAuth, requireRole('ADMIN', 'RECRUITER')] },
    unlockHandler,
  );

  app.post(
    '/api/interviews/:interviewId/evaluations/:id/unlock',
    { preHandler: [requireAuth, requireRole('ADMIN', 'RECRUITER')] },
    unlockHandler,
  );
}
