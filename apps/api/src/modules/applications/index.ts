import type { FastifyInstance } from 'fastify';
import {
  isDepartmentScoped,
  isSlaOverdue,
  safeJsonParse,
  validateStageTransition,
  type ApplicationStage,
  type SlaConfig,
} from '@talentvision/types';
import { prisma } from '../../core/prisma.js';
import { requireAuth, requireRole } from '../../core/auth.js';
import { writeAuditLog } from '../../core/audit.js';

export function computeAiMatching(params: {
  candidateName: string;
  candidateSkills: string[];
  candidateYears: number;
  currentTitle: string;
  jobTitle: string;
  criteriaJson: string;
}) {
  const criteria = safeJsonParse<{
    mustHave?: Array<{ skill: string; minYears?: number; weight?: number }>;
    niceToHave?: Array<{ skill: string; weight?: number }>;
    minYearsExperience?: number;
  }>(params.criteriaJson, {});

  const mustHaveList =
    criteria.mustHave && criteria.mustHave.length > 0
      ? criteria.mustHave.map((m) => m.skill)
      : ['Node.js', 'TypeScript', 'SQL', 'Problem Solving'];
  const niceToHaveList =
    criteria.niceToHave && criteria.niceToHave.length > 0
      ? criteria.niceToHave.map((n) => n.skill)
      : ['Docker', 'Agile', 'SaaS'];

  const candLower = params.candidateSkills.map((s) => s.toLowerCase());
  const matchedMust: string[] = [];
  const missingMust: string[] = [];

  for (const skill of mustHaveList) {
    const token = skill.toLowerCase().split(/[\/\s(&]+/)[0] || skill.toLowerCase();
    const matched = candLower.some((cs) => cs.includes(token) || token.includes(cs));
    if (matched) matchedMust.push(skill);
    else missingMust.push(skill);
  }

  const matchedNice: string[] = [];
  for (const skill of niceToHaveList) {
    const token = skill.toLowerCase().split(/[\/\s(&]+/)[0] || skill.toLowerCase();
    if (candLower.some((cs) => cs.includes(token) || token.includes(cs))) {
      matchedNice.push(skill);
    }
  }

  const mustHavePct = mustHaveList.length > 0 ? Math.round((matchedMust.length / mustHaveList.length) * 100) : 82;
  const niceToHavePct =
    niceToHaveList.length > 0 ? Math.max(45, Math.round((matchedNice.length / niceToHaveList.length) * 100)) : 75;
  const minYears = criteria.minYearsExperience || 2;
  const experiencePct = Math.min(100, Math.max(55, Math.round((params.candidateYears / minYears) * 85)));
  const educationPct = 90;

  const matchScore = Math.min(
    98,
    Math.max(58, Math.round(mustHavePct * 0.5 + niceToHavePct * 0.2 + experiencePct * 0.2 + educationPct * 0.1)),
  );

  const matchedSkills = Array.from(new Set([...matchedMust, ...matchedNice, ...params.candidateSkills.slice(0, 4)]));
  const gaps =
    missingMust.length > 0
      ? missingMust.map((s) => `Cần kiểm chứng thêm kinh nghiệm thực tế về ${s}`)
      : ['Đáp ứng đầy đủ các tiêu chí bắt buộc trong JD'];

  const aiSummary = {
    label: '[AI Generated]',
    summary: `[AI Generated] ${params.candidateName} có ${params.candidateYears} năm kinh nghiệm (${params.currentTitle}), mức độ phù hợp đạt ${matchScore}/100 với vị trí ${params.jobTitle}.`,
    strengths: [
      `Nắm vững các kỹ năng trọng tâm: ${matchedSkills.slice(0, 4).join(', ') || 'Chuyên môn phù hợp'}.`,
      `${params.candidateYears} năm kinh nghiệm thực tế phù hợp định hướng sản phẩm.`,
    ],
    skillGaps: gaps,
    gaps,
    breakdown: {
      mustHave: mustHavePct,
      niceToHave: niceToHavePct,
      experience: experiencePct,
      education: educationPct,
      total: matchScore,
      mustHavePct,
      niceToHavePct,
      experiencePct,
      educationPct,
      matchedSkills,
      missingSkills: missingMust,
    },
    generatedAt: new Date().toISOString(),
  };

  return { matchScore, aiSummary };
}

async function getSlaConfig(): Promise<Partial<SlaConfig>> {
  const rows = await prisma.systemConfig.findMany({
    where: {
      key: {
        in: ['SLA_NEW_DAYS', 'SLA_SCREENING_DAYS', 'SLA_INTERVIEW_DAYS', 'SLA_OFFER_DAYS', 'screeningSlaDays'],
      },
    },
  });
  const cfg: Record<string, number> = {};
  for (const r of rows) {
    cfg[r.key] = Number(safeJsonParse(r.valueJson, 3));
  }
  return {
    SLA_NEW_DAYS: cfg.SLA_NEW_DAYS ?? cfg.screeningSlaDays ?? 3,
    SLA_SCREENING_DAYS: cfg.SLA_SCREENING_DAYS ?? cfg.screeningSlaDays ?? 3,
    SLA_INTERVIEW_DAYS: cfg.SLA_INTERVIEW_DAYS ?? 5,
    SLA_OFFER_DAYS: cfg.SLA_OFFER_DAYS ?? 3,
  };
}

export async function registerApplicationRoutes(app: FastifyInstance) {
  // 1. GET /api/applications
  app.get('/api/applications', { preHandler: [requireAuth] }, async (request) => {
    const query = request.query as {
      jobId?: string;
      stage?: string;
      departmentId?: string;
      q?: string;
      source?: string;
      slaOverdue?: string;
    };
    const user = request.user;
    const deptScope = isDepartmentScoped(user.role) ? user.departmentId : query.departmentId;
    const stages = query.stage
      ? query.stage
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : undefined;
    const q = query.q?.trim();

    const slaCfg = await getSlaConfig();

    const rows = await prisma.application.findMany({
      where: {
        ...(query.jobId ? { jobId: query.jobId } : {}),
        ...(stages && stages.length > 0 ? { stage: { in: stages } } : {}),
        ...(query.source ? { source: query.source } : {}),
        ...(deptScope ? { job: { departmentId: deptScope } } : {}),
        ...(q
          ? {
              OR: [
                { trackingCode: { contains: q } },
                { candidate: { fullName: { contains: q } } },
                { candidate: { email: { contains: q } } },
                { candidate: { phone: { contains: q } } },
              ],
            }
          : {}),
      },
      include: {
        candidate: true,
        job: { include: { department: true, location: true, level: true, requisition: true } },
        rejectionReason: true,
      },
      orderBy: [{ matchScore: 'desc' }, { createdAt: 'desc' }],
    });

    const now = new Date();
    const mapped = rows.map((a) => {
      const parsedProfile = safeJsonParse<{
        currentTitle?: string;
        yearsOfExperience?: number;
        skills?: string[];
      }>(a.candidate.parsedProfileJson, {});
      const skills = Array.isArray(parsedProfile.skills) ? parsedProfile.skills : [];
      const overdue = isSlaOverdue(a.stage as ApplicationStage, a.stageEnteredAt, now, slaCfg);

      return {
        id: a.id,
        version: a.version,
        trackingCode: a.trackingCode,
        stage: a.stage,
        matchScore: a.matchScore,
        source: a.source,
        referrerEmployeeId: a.referrerEmployeeId,
        referralBonusStatus: a.referralBonusStatus,
        cvFileName: a.cvFileName,
        cvFilePath: a.cvFilePath,
        cvUrl: a.cvFilePath,
        cvParseStatus: a.cvParseStatus,
        rejectionReasonId: a.rejectionReasonId,
        rejectionReason: a.rejectionReason ? { id: a.rejectionReason.id, name: a.rejectionReason.name } : null,
        rejectionNote: a.rejectionNote,
        stageEnteredAt: a.stageEnteredAt.toISOString(),
        createdAt: a.createdAt.toISOString(),
        updatedAt: a.updatedAt.toISOString(),
        slaOverdue: overdue,
        topSkills: skills.slice(0, 4),
        jobId: a.jobId,
        jobTitle: a.job.title,
        candidate: {
          id: a.candidate.id,
          fullName: a.candidate.fullName,
          email: a.candidate.email,
          phone: a.candidate.phone,
          linkedinUrl: a.candidate.linkedinUrl,
          currentTitle: a.candidate.currentTitle ?? parsedProfile.currentTitle ?? null,
          yearsOfExperience: a.candidate.yearsOfExperience ?? parsedProfile.yearsOfExperience ?? null,
          marketingConsent: a.candidate.marketingConsent,
          tags: safeJsonParse<string[]>(a.candidate.tagsJson, []),
          skills,
        },
        job: {
          id: a.job.id,
          slug: a.job.slug,
          title: a.job.title,
          departmentId: a.job.departmentId,
          departmentName: a.job.department?.name ?? null,
          salaryMin: a.job.salaryMin,
          salaryMax: a.job.salaryMax,
          requisitionMaxSalary: a.job.requisition?.maxSalary ?? a.job.salaryMax ?? null,
          interviewRounds: a.job.interviewRounds,
        },
      };
    });

    if (query.slaOverdue === 'true') {
      return mapped.filter((item) => item.slaOverdue);
    }
    return mapped;
  });

  // 2. GET /api/applications/:id
  app.get('/api/applications/:id', { preHandler: [requireAuth] }, async (request, reply) => {
    const { id } = request.params as { id: string };

    const a =
      (await prisma.application.findUnique({
        where: { id },
        include: {
          candidate: true,
          job: { include: { department: true, location: true, level: true, requisition: true } },
          rejectionReason: true,
          statusHistory: {
            include: { changedBy: { select: { id: true, name: true, email: true, role: true } } },
            orderBy: { createdAt: 'asc' },
          },
          interviews: {
            include: { evaluations: { include: { interviewer: { select: { id: true, name: true, role: true } } } } },
            orderBy: { scheduledAt: 'desc' },
          },
          offers: { orderBy: { version: 'desc' } },
          preboardingRecord: true,
        },
      })) ??
      (await prisma.application.findUnique({
        where: { trackingCode: id },
        include: {
          candidate: true,
          job: { include: { department: true, location: true, level: true, requisition: true } },
          rejectionReason: true,
          statusHistory: {
            include: { changedBy: { select: { id: true, name: true, email: true, role: true } } },
            orderBy: { createdAt: 'asc' },
          },
          interviews: {
            include: { evaluations: { include: { interviewer: { select: { id: true, name: true, role: true } } } } },
            orderBy: { scheduledAt: 'desc' },
          },
          offers: { orderBy: { version: 'desc' } },
          preboardingRecord: true,
        },
      }));

    if (!a) {
      return reply.status(404).send({ message: 'Không tìm thấy hồ sơ ứng tuyển.', code: 'NOT_FOUND' });
    }

    if (isDepartmentScoped(request.user.role) && request.user.departmentId && a.job.departmentId !== request.user.departmentId) {
      return reply.status(403).send({ message: 'Bạn không có quyền truy cập hồ sơ của phòng ban khác.', code: 'FORBIDDEN' });
    }

    const slaCfg = await getSlaConfig();
    const parsedProfile = safeJsonParse<{
      currentTitle?: string;
      yearsOfExperience?: number;
      skills?: string[];
      education?: string;
      languages?: string[];
      summary?: string;
    }>(a.candidate.parsedProfileJson, {});
    const skills = Array.isArray(parsedProfile.skills) ? parsedProfile.skills : [];

    const rawAi = safeJsonParse<Record<string, unknown>>(a.aiSummaryJson, {});
    const rawBreakdown = (rawAi.breakdown as Record<string, unknown> | undefined) ?? {};
    const mustHavePct = Number(rawBreakdown.mustHavePct ?? rawBreakdown.mustHave ?? a.matchScore ?? 80);
    const niceToHavePct = Number(rawBreakdown.niceToHavePct ?? rawBreakdown.niceToHave ?? 75);
    const experiencePct = Number(rawBreakdown.experiencePct ?? rawBreakdown.experience ?? 80);
    const educationPct = Number(rawBreakdown.educationPct ?? rawBreakdown.education ?? 90);

    const aiSummary = {
      label: '[AI Generated]',
      summary:
        (rawAi.summary as string) ||
        `[AI Generated] Ứng viên ${a.candidate.fullName} đạt mức độ phù hợp ${a.matchScore ?? 80}/100 với yêu cầu JD.`,
      strengths: Array.isArray(rawAi.strengths) ? rawAi.strengths : [],
      gaps: Array.isArray(rawAi.gaps)
        ? rawAi.gaps
        : Array.isArray(rawAi.skillGaps)
          ? rawAi.skillGaps
          : [],
      skillGaps: Array.isArray(rawAi.skillGaps)
        ? rawAi.skillGaps
        : Array.isArray(rawAi.gaps)
          ? rawAi.gaps
          : [],
      breakdown: {
        mustHave: mustHavePct,
        niceToHave: niceToHavePct,
        experience: experiencePct,
        education: educationPct,
        total: a.matchScore ?? mustHavePct,
        mustHavePct,
        niceToHavePct,
        experiencePct,
        educationPct,
        matchedSkills: Array.isArray(rawBreakdown.matchedSkills) ? rawBreakdown.matchedSkills : skills,
        missingSkills: Array.isArray(rawBreakdown.missingSkills) ? rawBreakdown.missingSkills : [],
      },
      generatedAt: (rawAi.generatedAt as string) || a.createdAt.toISOString(),
    };

    const history = a.statusHistory.map((h) => ({
      id: h.id,
      fromStage: h.fromStage,
      toStage: h.toStage,
      changedBy: h.changedBy ? h.changedBy.name : 'Hệ thống / Career Portal',
      changedByUser: h.changedBy ? { id: h.changedBy.id, name: h.changedBy.name, role: h.changedBy.role } : null,
      note: h.note,
      createdAt: h.createdAt.toISOString(),
    }));

    return reply.send({
      id: a.id,
      version: a.version,
      trackingCode: a.trackingCode,
      stage: a.stage,
      matchScore: a.matchScore,
      source: a.source,
      referrerEmployeeId: a.referrerEmployeeId,
      referralBonusStatus: a.referralBonusStatus,
      cvFileName: a.cvFileName,
      cvFilePath: a.cvFilePath,
      cvUrl: a.cvFilePath,
      cvParseStatus: a.cvParseStatus,
      rejectionReasonId: a.rejectionReasonId,
      rejectionReason: a.rejectionReason ? { id: a.rejectionReason.id, name: a.rejectionReason.name } : null,
      rejectionNote: a.rejectionNote,
      screeningAnswers: safeJsonParse(a.screeningAnswersJson, []),
      notes: safeJsonParse(a.notesJson, []),
      stageEnteredAt: a.stageEnteredAt.toISOString(),
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
      slaOverdue: isSlaOverdue(a.stage as ApplicationStage, a.stageEnteredAt, new Date(), slaCfg),
      aiSummary,
      history,
      statusHistory: history,
      candidate: {
        id: a.candidate.id,
        fullName: a.candidate.fullName,
        email: a.candidate.email,
        phone: a.candidate.phone,
        linkedinUrl: a.candidate.linkedinUrl,
        currentTitle: a.candidate.currentTitle ?? parsedProfile.currentTitle ?? null,
        yearsOfExperience: a.candidate.yearsOfExperience ?? parsedProfile.yearsOfExperience ?? null,
        marketingConsent: a.candidate.marketingConsent,
        tags: safeJsonParse<string[]>(a.candidate.tagsJson, []),
        skills,
        parsedProfile,
      },
      job: {
        id: a.job.id,
        slug: a.job.slug,
        title: a.job.title,
        departmentId: a.job.departmentId,
        departmentName: a.job.department?.name ?? null,
        interviewRounds: a.job.interviewRounds,
        salaryMin: a.job.salaryMin,
        salaryMax: a.job.salaryMax,
        requisitionMaxSalary: a.job.requisition?.maxSalary ?? a.job.salaryMax ?? null,
      },
      interviews: a.interviews,
      offers: a.offers,
      preboardingRecord: a.preboardingRecord,
    });
  });

  // 3. POST /api/applications/:id/stage (Enforces validateStageTransition BR-03 & mandatory rejectionReasonId BR-09 + ApplicationStatusHistory)
  app.post(
    '/api/applications/:id/stage',
    { preHandler: [requireRole('ADMIN', 'RECRUITER', 'HIRING_MANAGER')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const body = (request.body ?? {}) as {
        toStage?: ApplicationStage;
        rejectionReasonId?: string | null;
        rejectionNote?: string;
        note?: string;
        sendEmail?: boolean;
        expectedVersion?: number;
      };

      const toStage = body.toStage;
      if (!toStage) {
        return reply.status(400).send({ message: 'Vui lòng chọn vòng tuyển dụng đích (toStage).', code: 'VALIDATION_ERROR' });
      }

      const appRecord = await prisma.application.findUnique({
        where: { id },
        include: { job: true, candidate: true },
      });

      if (!appRecord) {
        return reply.status(404).send({ message: 'Không tìm thấy hồ sơ ứng tuyển.', code: 'NOT_FOUND' });
      }

      if (
        isDepartmentScoped(request.user.role) &&
        request.user.departmentId &&
        appRecord.job.departmentId !== request.user.departmentId
      ) {
        return reply.status(403).send({ message: 'Bạn không có quyền chuyển vòng hồ sơ của phòng ban khác.', code: 'FORBIDDEN' });
      }

      if (body.expectedVersion !== undefined && body.expectedVersion !== appRecord.version) {
        return reply.status(409).send({
          message: 'Hồ sơ vừa được người dùng khác cập nhật. Vui lòng tải lại bảng Kanban.',
          code: 'VERSION_CONFLICT',
        });
      }

      const interviewRounds = appRecord.job.interviewRounds === 1 ? 1 : 2;
      const transition = validateStageTransition(appRecord.stage as ApplicationStage, toStage, {
        interviewRounds,
        rejectionReasonId: body.rejectionReasonId,
      });

      if (!transition.ok) {
        return reply.status(400).send({
          message: transition.message || 'Chuyển vòng không hợp lệ (BR-03/BR-09).',
          code: transition.code || 'INVALID_STAGE_TRANSITION',
        });
      }

      if (toStage === 'HIRED') {
        const acceptedOffer = await prisma.offer.findFirst({
          where: { applicationId: appRecord.id, status: 'ACCEPTED' },
        });
        if (!acceptedOffer) {
          return reply.status(400).send({
            code: 'OFFER_NOT_ACCEPTED',
            message:
              'Chỉ có thể chuyển sang Đã tuyển (HIRED) sau khi ứng viên đã chấp nhận thư mời nhận việc (Offer).',
          });
        }
      }

      let rejectionReasonName: string | null = null;
      if (toStage === 'REJECTED' && body.rejectionReasonId) {
        const reason = await prisma.rejectionReason.findUnique({ where: { id: body.rejectionReasonId } });
        if (!reason) {
          return reply.status(400).send({
            message: 'Lý do từ chối không tồn tại trong danh mục chuẩn (BR-09).',
            code: 'REJECTION_REASON_REQUIRED',
          });
        }
        rejectionReasonName = reason.name;
      }

      const noteText =
        body.note?.trim() ||
        body.rejectionNote?.trim() ||
        (toStage === 'REJECTED' && rejectionReasonName
          ? `Từ chối hồ sơ: ${rejectionReasonName}`
          : `Chuyển vòng từ ${appRecord.stage} sang ${toStage}`);

      const updated = await prisma.$transaction(async (tx) => {
        const nextApp = await tx.application.update({
          where: { id: appRecord.id },
          data: {
            stage: toStage,
            version: { increment: 1 },
            stageEnteredAt: new Date(),
            ...(toStage === 'REJECTED'
              ? {
                  rejectionReasonId: body.rejectionReasonId ?? null,
                  rejectionNote: body.rejectionNote ?? body.note ?? rejectionReasonName,
                }
              : {}),
            ...(toStage === 'HIRED' && appRecord.referrerEmployeeId
              ? { referralBonusStatus: 'ELIGIBLE' }
              : {}),
          },
          include: {
            candidate: true,
            job: true,
            rejectionReason: true,
          },
        });

        await tx.applicationStatusHistory.create({
          data: {
            applicationId: appRecord.id,
            fromStage: appRecord.stage,
            toStage,
            changedById: request.user.id,
            note: noteText,
          },
        });

        return nextApp;
      });

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: 'STATUS_CHANGE',
        entityType: 'Application',
        entityId: updated.id,
        ipAddress: request.ip,
        details: {
          trackingCode: updated.trackingCode,
          candidateName: updated.candidate.fullName,
          fromStage: appRecord.stage,
          toStage,
          rejectionReasonId: body.rejectionReasonId ?? null,
          sendEmail: body.sendEmail ?? true,
        },
      });

      return reply.send({
        id: updated.id,
        version: updated.version,
        trackingCode: updated.trackingCode,
        stage: updated.stage,
        stageEnteredAt: updated.stageEnteredAt.toISOString(),
        rejectionReasonId: updated.rejectionReasonId,
        rejectionNote: updated.rejectionNote,
      });
    },
  );

  // 4. POST /api/applications/bulk-stage
  app.post(
    '/api/applications/bulk-stage',
    { preHandler: [requireRole('ADMIN', 'RECRUITER', 'HIRING_MANAGER')] },
    async (request, reply) => {
      const body = (request.body ?? {}) as {
        ids?: string[];
        applicationIds?: string[];
        toStage?: ApplicationStage;
        rejectionReasonId?: string | null;
        rejectionNote?: string;
        note?: string;
      };

      const ids = body.ids ?? body.applicationIds ?? [];
      const toStage = body.toStage;

      if (!Array.isArray(ids) || ids.length === 0 || !toStage) {
        return reply.status(400).send({
          message: 'Vui lòng chọn danh sách hồ sơ và vòng tuyển dụng đích.',
          code: 'VALIDATION_ERROR',
        });
      }

      if (toStage === 'REJECTED' && !body.rejectionReasonId) {
        return reply.status(400).send({
          message: 'Bắt buộc chọn lý do từ chối khi từ chối hàng loạt (BR-09).',
          code: 'REJECTION_REASON_REQUIRED',
        });
      }

      const succeeded: string[] = [];
      const failed: Array<{ id: string; applicationId: string; code: string; message: string }> = [];

      for (const appId of ids) {
        const record = await prisma.application.findUnique({
          where: { id: appId },
          include: { job: true },
        });
        if (!record) {
          failed.push({
            id: appId,
            applicationId: appId,
            code: 'NOT_FOUND',
            message: 'Không tìm thấy hồ sơ',
          });
          continue;
        }

        const rounds = record.job.interviewRounds === 1 ? 1 : 2;
        const check = validateStageTransition(record.stage as ApplicationStage, toStage, {
          interviewRounds: rounds,
          rejectionReasonId: body.rejectionReasonId,
        });

        if (!check.ok) {
          failed.push({
            id: appId,
            applicationId: appId,
            code: check.code || 'INVALID_STAGE_TRANSITION',
            message: check.message || 'Chuyển vòng không hợp lệ',
          });
          continue;
        }

        await prisma.$transaction([
          prisma.application.update({
            where: { id: appId },
            data: {
              stage: toStage,
              version: { increment: 1 },
              stageEnteredAt: new Date(),
              ...(toStage === 'REJECTED'
                ? {
                    rejectionReasonId: body.rejectionReasonId ?? null,
                    rejectionNote: body.rejectionNote ?? body.note ?? 'Từ chối hàng loạt',
                  }
                : {}),
            },
          }),
          prisma.applicationStatusHistory.create({
            data: {
              applicationId: appId,
              fromStage: record.stage,
              toStage,
              changedById: request.user.id,
              note: body.note ?? body.rejectionNote ?? `Chuyển vòng hàng loạt sang ${toStage}`,
            },
          }),
        ]);

        succeeded.push(appId);
      }

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: 'STATUS_CHANGE',
        entityType: 'ApplicationBulk',
        ipAddress: request.ip,
        details: { toStage, succeededCount: succeeded.length, failedCount: failed.length },
      });

      return reply.send({ succeeded, failed });
    },
  );

  // 5. POST /api/applications/:id/recalculate-score
  app.post(
    '/api/applications/:id/recalculate-score',
    { preHandler: [requireRole('ADMIN', 'RECRUITER', 'HIRING_MANAGER')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const record = await prisma.application.findUnique({
        where: { id },
        include: { candidate: true, job: true },
      });

      if (!record) {
        return reply.status(404).send({ message: 'Không tìm thấy hồ sơ ứng tuyển.', code: 'NOT_FOUND' });
      }

      const parsedProfile = safeJsonParse<{
        currentTitle?: string;
        yearsOfExperience?: number;
        skills?: string[];
      }>(record.candidate.parsedProfileJson, {});

      const { matchScore, aiSummary } = computeAiMatching({
        candidateName: record.candidate.fullName,
        candidateSkills: Array.isArray(parsedProfile.skills) ? parsedProfile.skills : ['Node.js', 'TypeScript', 'SQL'],
        candidateYears: record.candidate.yearsOfExperience ?? parsedProfile.yearsOfExperience ?? 3,
        currentTitle: record.candidate.currentTitle ?? parsedProfile.currentTitle ?? 'Chuyên viên',
        jobTitle: record.job.title,
        criteriaJson: record.job.criteriaJson,
      });

      const updated = await prisma.application.update({
        where: { id },
        data: {
          matchScore,
          aiSummaryJson: JSON.stringify(aiSummary),
          cvParseStatus: 'PARSED',
        },
      });

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: 'UPDATE',
        entityType: 'Application',
        entityId: updated.id,
        ipAddress: request.ip,
        details: { action: 'RECALCULATE_AI_SCORE', matchScore },
      });

      return reply.send({
        id: updated.id,
        matchScore: updated.matchScore,
        aiSummary,
        cvParseStatus: updated.cvParseStatus,
      });
    },
  );

  // 6. POST /api/applications/:id/notes — Append internal HR/HM note
  app.post(
    '/api/applications/:id/notes',
    { preHandler: [requireRole('ADMIN', 'RECRUITER', 'HIRING_MANAGER', 'INTERVIEWER', 'LEADERSHIP')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const body = (request.body ?? {}) as { content?: string };
      const content = body.content?.trim();
      if (!content) {
        return reply.status(400).send({ message: 'Vui lòng nhập nội dung ghi chú.', code: 'VALIDATION_ERROR' });
      }
      const record = await prisma.application.findUnique({ where: { id } });
      if (!record) {
        return reply.status(404).send({ message: 'Không tìm thấy hồ sơ ứng tuyển.', code: 'NOT_FOUND' });
      }
      const existing = safeJsonParse<
        Array<{ id: string; content: string; authorId: string; authorName: string; authorRole: string; createdAt: string }>
      >(record.notesJson, []);
      const nextNote = {
        id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        content,
        authorId: request.user.id,
        authorName: request.user.name,
        authorRole: request.user.role,
        createdAt: new Date().toISOString(),
      };
      const notes = [nextNote, ...existing];
      await prisma.application.update({
        where: { id },
        data: { notesJson: JSON.stringify(notes) },
      });
      return reply.status(201).send({ note: nextNote, notes });
    },
  );
}
