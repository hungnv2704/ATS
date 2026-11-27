import type { FastifyInstance } from 'fastify';
import { safeJsonParse } from '@talentvision/types';
import { prisma } from '../../core/prisma.js';
import { requireAuth, requireRole } from '../../core/auth.js';
import { writeAuditLog } from '../../core/audit.js';

export async function registerTalentPoolRoutes(app: FastifyInstance) {
  /**
   * GET /api/talent-pools
   */
  app.get('/api/talent-pools', { preHandler: [requireAuth] }, async () => {
    const pools = await prisma.talentPool.findMany({
      include: {
        _count: { select: { members: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    return pools.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      tags: safeJsonParse<string[]>(p.tagsJson, []),
      memberCount: p._count.members,
      createdAt: p.createdAt.toISOString(),
    }));
  });

  /**
   * GET /api/talent-pools/suggestions?jobId
   * AI candidate suggestions from Talent Pool / past candidates for an open Job
   */
  app.get('/api/talent-pools/suggestions', { preHandler: [requireAuth] }, async (request) => {
    const { jobId } = request.query as { jobId?: string };

    const job = jobId
      ? await prisma.job.findUnique({ where: { id: jobId } })
      : await prisma.job.findFirst({ where: { status: 'OPEN' } });

    const jobCriteria = safeJsonParse<{
      mustHave?: Array<{ skill: string; weight?: number }>;
      niceToHave?: Array<{ skill: string; weight?: number }>;
    }>(job?.criteriaJson, {});

    const requiredSkills = [
      ...(jobCriteria.mustHave ?? []).map((s) => s.skill.toLowerCase()),
      ...(jobCriteria.niceToHave ?? []).map((s) => s.skill.toLowerCase()),
    ];

    const poolMembers = await prisma.talentPoolMember.findMany({
      include: {
        candidate: {
          include: {
            applications: { orderBy: { createdAt: 'desc' }, take: 1 },
          },
        },
      },
      orderBy: { addedAt: 'desc' },
    });

    const seenCandidates = new Set<string>();
    const results: Array<{
      candidateId: string;
      fullName: string;
      email: string;
      currentTitle: string | null;
      matchScore: number;
      skills: string[];
      matchedSkills: string[];
      tags: string[];
      marketingConsent: boolean;
    }> = [];

    for (const m of poolMembers) {
      if (seenCandidates.has(m.candidateId)) continue;
      seenCandidates.add(m.candidateId);

      const cand = m.candidate;
      const parsedProfile = safeJsonParse<{ skills?: string[] }>(cand.parsedProfileJson, {});
      const skills = parsedProfile.skills ?? [];
      const memberTags = safeJsonParse<string[]>(m.tagsJson, []);
      const candTags = safeJsonParse<string[]>(cand.tagsJson, []);
      const mergedTags = Array.from(new Set([...memberTags, ...candTags]));

      // Compute similarity score against target job criteria
      let computedScore = cand.applications[0]?.matchScore ?? 85;
      if (requiredSkills.length > 0 && skills.length > 0) {
        const hitCount = skills.filter((sk) =>
          requiredSkills.some(
            (req) => req.includes(sk.toLowerCase()) || sk.toLowerCase().includes(req.split(' ')[0]),
          ),
        ).length;
        computedScore = Math.min(98, Math.max(72, 74 + hitCount * 6));
      }

      results.push({
        candidateId: cand.id,
        fullName: cand.fullName,
        email: cand.email,
        currentTitle: cand.currentTitle,
        matchScore: computedScore,
        skills,
        matchedSkills: skills.slice(0, 4),
        tags: mergedTags,
        marketingConsent: Boolean(cand.marketingConsent && !cand.unsubscribedAt),
      });
    }

    results.sort((a, b) => b.matchScore - a.matchScore);
    return results;
  });

  /**
   * GET /api/talent-pools/:id/members
   */
  app.get('/api/talent-pools/:id/members', { preHandler: [requireAuth] }, async (request) => {
    const { id } = request.params as { id: string };

    const pool =
      id === 'default'
        ? await prisma.talentPool.findFirst({ orderBy: { createdAt: 'asc' } })
        : await prisma.talentPool.findUnique({ where: { id } });

    const members = await prisma.talentPoolMember.findMany({
      where: pool ? { poolId: pool.id } : {},
      include: {
        candidate: {
          include: {
            applications: { orderBy: { createdAt: 'desc' }, take: 1 },
          },
        },
      },
      orderBy: { addedAt: 'desc' },
    });

    return members.map((m) => {
      const parsedProfile = safeJsonParse<{ skills?: string[] }>(m.candidate.parsedProfileJson, {});
      const memberTags = safeJsonParse<string[]>(m.tagsJson, []);
      const candTags = safeJsonParse<string[]>(m.candidate.tagsJson, []);
      const tags = Array.from(new Set([...memberTags, ...candTags]));

      return {
        id: m.id,
        poolId: m.poolId,
        candidateId: m.candidate.id,
        fullName: m.candidate.fullName,
        email: m.candidate.email,
        phone: m.candidate.phone,
        currentTitle: m.candidate.currentTitle,
        tags,
        skills: parsedProfile.skills ?? [],
        marketingConsent: Boolean(m.candidate.marketingConsent && !m.candidate.unsubscribedAt),
        unsubscribedAt: m.candidate.unsubscribedAt?.toISOString() ?? null,
        matchScore: m.candidate.applications[0]?.matchScore ?? 85,
        note: m.note,
        addedAt: m.addedAt.toISOString(),
      };
    });
  });

  /**
   * POST /api/talent-pools/:id/members
   * Supports { candidateId, tags, note } or { candidateIds: [], tags, note }
   */
  app.post(
    '/api/talent-pools/:id/members',
    { preHandler: [requireAuth, requireRole('ADMIN', 'RECRUITER', 'HIRING_MANAGER')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const body = (request.body ?? {}) as {
        candidateId?: string;
        candidateIds?: string[];
        tags?: string[];
        note?: string;
      };

      let pool =
        id === 'default'
          ? await prisma.talentPool.findFirst({ orderBy: { createdAt: 'asc' } })
          : await prisma.talentPool.findUnique({ where: { id } });

      if (!pool) {
        pool = await prisma.talentPool.findFirst({ orderBy: { createdAt: 'asc' } });
      }
      if (!pool) {
        return reply.status(404).send({ message: 'Không tìm thấy nhóm Talent Pool.', code: 'NOT_FOUND' });
      }

      const ids = Array.isArray(body.candidateIds)
        ? body.candidateIds
        : body.candidateId
          ? [body.candidateId]
          : [];

      if (ids.length === 0) {
        return reply.status(400).send({ message: 'Vui lòng chọn ứng viên để thêm vào Talent Pool.', code: 'VALIDATION_ERROR' });
      }

      const tags = Array.isArray(body.tags) ? body.tags.filter(Boolean) : ['Silver Medalist'];
      const added: unknown[] = [];

      for (const candidateId of ids) {
        const candidate = await prisma.candidate.findUnique({ where: { id: candidateId } });
        if (!candidate) continue;

        const member = await prisma.talentPoolMember.upsert({
          where: {
            poolId_candidateId: {
              poolId: pool.id,
              candidateId: candidate.id,
            },
          },
          update: {
            tagsJson: JSON.stringify(tags),
            note: body.note ?? undefined,
          },
          create: {
            poolId: pool.id,
            candidateId: candidate.id,
            tagsJson: JSON.stringify(tags),
            note: body.note ?? 'Lưu vào kho ứng viên tiềm năng',
            addedById: request.user.id,
          },
        });

        // Merge tags onto candidate record as well
        const existingTags = safeJsonParse<string[]>(candidate.tagsJson, []);
        const merged = Array.from(new Set([...existingTags, ...tags]));
        await prisma.candidate.update({
          where: { id: candidate.id },
          data: { tagsJson: JSON.stringify(merged) },
        });

        added.push({
          id: member.id,
          poolId: pool.id,
          candidateId: candidate.id,
          fullName: candidate.fullName,
          email: candidate.email,
          tags: merged,
          marketingConsent: Boolean(candidate.marketingConsent && !candidate.unsubscribedAt),
        });
      }

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: 'CREATE',
        entityType: 'TalentPoolMember',
        entityId: pool.id,
        ipAddress: request.ip,
        details: { poolId: pool.id, candidateIds: ids, tags },
      });

      return added.length === 1 ? added[0] : { items: added };
    },
  );

  /**
   * POST /api/talent-pools/:id/campaigns
   * BR-05 / BR-06 / BR-11 / AC-42: Filters out candidates with marketingConsent === false or unsubscribedAt != null!
   */
  app.post(
    '/api/talent-pools/:id/campaigns',
    { preHandler: [requireAuth, requireRole('ADMIN', 'RECRUITER')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const body = (request.body ?? {}) as {
        name?: string;
        jobId?: string | null;
        subject?: string;
        body?: string;
      };

      let pool =
        id === 'default'
          ? await prisma.talentPool.findFirst({ orderBy: { createdAt: 'asc' } })
          : await prisma.talentPool.findUnique({ where: { id } });

      if (!pool) {
        pool = await prisma.talentPool.findFirst({ orderBy: { createdAt: 'asc' } });
      }
      if (!pool) {
        return reply.status(404).send({ message: 'Không tìm thấy nhóm Talent Pool.', code: 'NOT_FOUND' });
      }

      const subject = (body.subject ?? '').trim();
      const emailBody = (body.body ?? '').trim();
      if (!subject || !emailBody) {
        return reply.status(400).send({
          message: 'Vui lòng nhập đầy đủ tiêu đề và nội dung chiến dịch Email.',
          code: 'VALIDATION_ERROR',
        });
      }

      const members = await prisma.talentPoolMember.findMany({
        where: { poolId: pool.id },
        include: { candidate: true },
      });

      // Strict PDPD Marketing Consent filtering (BR-05 / BR-06 / AC-42)
      const eligibleRecipients = members.filter(
        (m) => m.candidate.marketingConsent === true && m.candidate.unsubscribedAt === null,
      );
      const excludedRecipients = members.filter(
        (m) => m.candidate.marketingConsent !== true || m.candidate.unsubscribedAt !== null,
      );

      const campaign = await prisma.reengagementCampaign.create({
        data: {
          name: body.name || `Chiến dịch Re-engagement - ${pool.name}`,
          poolId: pool.id,
          jobId: body.jobId ?? null,
          templateKey: 'REENGAGEMENT',
          subject,
          body: emailBody,
          status: 'SENT',
          sentCount: eligibleRecipients.length,
          excludedCount: excludedRecipients.length,
          openedCount: 0,
          clickedCount: 0,
          reappliedCount: 0,
          sentAt: new Date(),
          createdById: request.user.id,
        },
      });

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: 'CREATE',
        entityType: 'ReengagementCampaign',
        entityId: campaign.id,
        ipAddress: request.ip,
        details: {
          poolId: pool.id,
          subject,
          sentCount: eligibleRecipients.length,
          excludedCount: excludedRecipients.length,
          excludedEmails: excludedRecipients.map((e) => e.candidate.email),
        },
      });

      return {
        id: campaign.id,
        campaignId: campaign.id,
        sent: eligibleRecipients.length,
        sentCount: eligibleRecipients.length,
        skippedNoConsent: excludedRecipients.length,
        excludedCount: excludedRecipients.length,
        recipients: eligibleRecipients.map((r) => ({
          candidateId: r.candidate.id,
          fullName: r.candidate.fullName,
          email: r.candidate.email,
        })),
      };
    },
  );
}
