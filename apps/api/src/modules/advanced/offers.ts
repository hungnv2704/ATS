import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import {
  addBusinessDays,
  isDepartmentScoped,
  safeJsonParse,
} from '@talentvision/types';
import { prisma } from '../../core/prisma.js';
import { requireAuth, requireRole } from '../../core/auth.js';
import { writeAuditLog } from '../../core/audit.js';

function formatOfferDto(offer: {
  id: string;
  code: string | null;
  applicationId: string;
  version: number;
  templateKey: string;
  baseSalary: number;
  allowance: number;
  bonus: number;
  probationMonths: number;
  probationRate: number;
  startDate: Date;
  expiresAt: Date;
  status: string;
  budgetExceeded: boolean;
  secretToken: string;
  viewedAt: Date | null;
  respondedAt: Date | null;
  declineReason: string | null;
  negotiationNote: string | null;
  approvalHistoryJson: string;
  createdAt: Date;
  updatedAt: Date;
  application: {
    id: string;
    candidate: { id: string; fullName: string; email: string };
    job: {
      id: string;
      title: string;
      salaryMax: number | null;
      requisition?: { id: string; maxSalary: number; minSalary: number } | null;
    };
  };
}) {
  const budgetMax =
    offer.application.job.requisition?.maxSalary ??
    offer.application.job.salaryMax ??
    undefined;

  const approvalHistory = safeJsonParse<
    Array<{
      level?: number;
      action: string;
      actorId?: string;
      actorName?: string;
      actorRole?: string;
      by?: string;
      reason?: string | null;
      comment?: string | null;
      at?: string;
    }>
  >(offer.approvalHistoryJson, []);

  return {
    id: offer.id,
    code: offer.code,
    applicationId: offer.applicationId,
    version: offer.version,
    status: offer.status,
    candidateName: offer.application.candidate.fullName,
    candidateEmail: offer.application.candidate.email,
    jobTitle: offer.application.job.title,
    baseSalary: offer.baseSalary,
    allowance: offer.allowance,
    bonus: offer.bonus,
    probationMonths: offer.probationMonths,
    probationRate: offer.probationRate,
    startDate: offer.startDate.toISOString(),
    expiresAt: offer.expiresAt.toISOString(),
    budgetExceeded: offer.budgetExceeded,
    budgetMax,
    secretToken: offer.secretToken,
    declineReason: offer.declineReason,
    negotiationNote: offer.negotiationNote,
    approvalHistory,
    createdAt: offer.createdAt.toISOString(),
    updatedAt: offer.updatedAt.toISOString(),
  };
}

export async function registerOfferRoutes(app: FastifyInstance) {
  /**
   * GET /api/offers
   */
  app.get('/api/offers', { preHandler: [requireAuth] }, async (request) => {
    const user = request.user;
    const deptFilter = isDepartmentScoped(user.role) && user.departmentId ? user.departmentId : undefined;

    const offers = await prisma.offer.findMany({
      where: deptFilter ? { application: { job: { departmentId: deptFilter } } } : {},
      include: {
        application: {
          include: {
            candidate: true,
            job: { include: { requisition: true } },
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { version: 'desc' }],
    });

    return offers.map(formatOfferDto);
  });

  /**
   * POST /api/offers
   * Checks Requisition.maxSalary -> sets budgetExceeded: true (AC-35)
   */
  app.post(
    '/api/offers',
    { preHandler: [requireAuth, requireRole('ADMIN', 'RECRUITER', 'LEADERSHIP')] },
    async (request, reply) => {
      const body = (request.body ?? {}) as {
        applicationId?: string;
        baseSalary?: number;
        allowance?: number;
        bonus?: number;
        probationMonths?: number;
        probationRate?: number;
        startDate?: string;
        expiresAt?: string;
        templateKey?: string;
      };

      if (!body.applicationId) {
        return reply.status(400).send({ message: 'Vui lòng chọn hồ sơ ứng viên.', code: 'VALIDATION_ERROR' });
      }

      const application = await prisma.application.findUnique({
        where: { id: body.applicationId },
        include: {
          candidate: true,
          job: { include: { requisition: true } },
          offers: { orderBy: { version: 'desc' } },
        },
      });

      if (!application) {
        return reply.status(404).send({ message: 'Không tìm thấy hồ sơ ứng viên.', code: 'NOT_FOUND' });
      }

      if (application.stage !== 'OFFER') {
        return reply.status(400).send({
          code: 'STAGE_NOT_OFFER',
          message: `Chỉ có thể tạo Offer cho ứng viên đang ở giai đoạn Offer trên bảng Kanban (hiện tại: ${application.stage}).`,
        });
      }

      const baseSalary = Math.max(0, Number(body.baseSalary) || 30_000_000);
      const allowance = Math.max(0, Number(body.allowance) || 0);
      const bonus = Math.max(0, Number(body.bonus) || 0);
      const probationMonths = Math.min(6, Math.max(0, Number(body.probationMonths) || 2));
      const probationRate = Math.min(100, Math.max(85, Number(body.probationRate) || 85));

      const startDate = body.startDate ? new Date(body.startDate) : addBusinessDays(new Date(), 10);
      const expiresAt = body.expiresAt ? new Date(body.expiresAt) : addBusinessDays(new Date(), 3);

      // AC-35: Check Requisition.maxSalary (or Job.salaryMax fallback)
      const budgetMax =
        application.job.requisition?.maxSalary ??
        application.job.salaryMax ??
        null;
      const budgetExceeded = budgetMax !== null ? baseSalary > budgetMax : false;

      const latestVersion = application.offers[0]?.version ?? 0;
      const nextVersion = latestVersion + 1;
      const count = await prisma.offer.count();
      const code = `OFF-2026-${String(count + 1).padStart(3, '0')}`;
      const secretToken = `offer-${crypto.randomBytes(12).toString('hex')}`;

      const created = await prisma.offer.create({
        data: {
          code,
          applicationId: application.id,
          version: nextVersion,
          templateKey: body.templateKey || 'OFFER_LETTER',
          baseSalary,
          allowance,
          bonus,
          probationMonths,
          probationRate,
          startDate,
          expiresAt,
          status: 'DRAFT',
          budgetExceeded,
          secretToken,
          approvalHistoryJson: JSON.stringify([]),
          createdById: request.user.id,
        },
        include: {
          application: {
            include: {
              candidate: true,
              job: { include: { requisition: true } },
            },
          },
        },
      });

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: 'CREATE',
        entityType: 'Offer',
        entityId: created.id,
        ipAddress: request.ip,
        details: {
          code,
          applicationId: application.id,
          candidateName: application.candidate.fullName,
          baseSalary,
          budgetMax,
          budgetExceeded,
          version: nextVersion,
        },
      });

      return reply.status(201).send(formatOfferDto(created));
    },
  );

  /**
   * POST /api/offers/:id/submit
   * Transitions DRAFT -> PENDING_SPECIAL_APPROVAL (if budgetExceeded) or PENDING_APPROVAL
   */
  app.post(
    '/api/offers/:id/submit',
    { preHandler: [requireAuth, requireRole('ADMIN', 'RECRUITER', 'LEADERSHIP')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const offer = await prisma.offer.findUnique({
        where: { id },
        include: {
          application: {
            include: {
              candidate: true,
              job: { include: { requisition: true } },
            },
          },
        },
      });

      if (!offer) {
        return reply.status(404).send({ message: 'Không tìm thấy Offer.', code: 'NOT_FOUND' });
      }

      const budgetMax =
        offer.application.job.requisition?.maxSalary ??
        offer.application.job.salaryMax ??
        null;
      const budgetExceeded = offer.budgetExceeded || (budgetMax !== null && offer.baseSalary > budgetMax);
      const nextStatus = budgetExceeded ? 'PENDING_SPECIAL_APPROVAL' : 'PENDING_APPROVAL';

      const history = safeJsonParse<unknown[]>(offer.approvalHistoryJson, []);
      history.push({
        level: 0,
        action: 'SUBMIT',
        actorId: request.user.id,
        actorName: request.user.name,
        actorRole: request.user.role,
        by: `${request.user.name} (${request.user.role})`,
        reason: budgetExceeded
          ? 'Trình duyệt đặc biệt do mức lương đề xuất vượt trần ngân sách Requisition (AC-35).'
          : 'Trình phê duyệt Offer chuẩn.',
        at: new Date().toISOString(),
      });

      const updated = await prisma.offer.update({
        where: { id },
        data: {
          status: nextStatus,
          budgetExceeded,
          approvalHistoryJson: JSON.stringify(history),
        },
        include: {
          application: {
            include: {
              candidate: true,
              job: { include: { requisition: true } },
            },
          },
        },
      });

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: 'STATUS_CHANGE',
        entityType: 'Offer',
        entityId: updated.id,
        ipAddress: request.ip,
        details: { status: nextStatus, budgetExceeded },
      });

      return formatOfferDto(updated);
    },
  );

  /**
   * POST /api/offers/:id/decision
   * Leadership / Admin only: APPROVE -> APPROVED, REJECT -> DECLINED / DRAFT
   */
  app.post(
    '/api/offers/:id/decision',
    { preHandler: [requireAuth, requireRole('ADMIN', 'LEADERSHIP')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const body = (request.body ?? {}) as {
        action?: 'APPROVE' | 'REJECT';
        reason?: string;
        comment?: string;
      };

      const offer = await prisma.offer.findUnique({
        where: { id },
        include: {
          application: {
            include: {
              candidate: true,
              job: { include: { requisition: true } },
            },
          },
        },
      });

      if (!offer) {
        return reply.status(404).send({ message: 'Không tìm thấy Offer.', code: 'NOT_FOUND' });
      }

      const action = body.action === 'REJECT' ? 'REJECT' : 'APPROVE';
      const reasonText = (body.reason ?? body.comment ?? '').trim();

      if (action === 'REJECT' && !reasonText) {
        return reply.status(400).send({
          message: 'Bắt buộc nhập lý do từ chối phê duyệt Offer.',
          code: 'VALIDATION_ERROR',
        });
      }

      const nextStatus = action === 'APPROVE' ? 'APPROVED' : 'DECLINED';
      const history = safeJsonParse<unknown[]>(offer.approvalHistoryJson, []);
      history.push({
        level: offer.budgetExceeded ? 2 : 1,
        action,
        actorId: request.user.id,
        actorName: request.user.name,
        actorRole: request.user.role,
        by: `${request.user.name} (${request.user.role})`,
        reason: reasonText || 'Phê duyệt gói đãi ngộ Offer.',
        at: new Date().toISOString(),
      });

      const updated = await prisma.offer.update({
        where: { id },
        data: {
          status: nextStatus,
          declineReason: action === 'REJECT' ? reasonText : offer.declineReason,
          approvalHistoryJson: JSON.stringify(history),
        },
        include: {
          application: {
            include: {
              candidate: true,
              job: { include: { requisition: true } },
            },
          },
        },
      });

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: action === 'APPROVE' ? 'APPROVE' : 'REJECT',
        entityType: 'Offer',
        entityId: updated.id,
        ipAddress: request.ip,
        details: {
          code: updated.code,
          status: nextStatus,
          budgetExceeded: updated.budgetExceeded,
          reason: reasonText,
        },
      });

      return formatOfferDto(updated);
    },
  );

  /**
   * POST /api/offers/:id/send
   * BR-04: Blocked if Offer is not APPROVED!
   */
  app.post(
    '/api/offers/:id/send',
    { preHandler: [requireAuth, requireRole('ADMIN', 'RECRUITER', 'LEADERSHIP')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const offer = await prisma.offer.findUnique({
        where: { id },
        include: {
          application: {
            include: {
              candidate: true,
              job: { include: { requisition: true } },
            },
          },
        },
      });

      if (!offer) {
        return reply.status(404).send({ message: 'Không tìm thấy Offer.', code: 'NOT_FOUND' });
      }

      if (offer.status !== 'APPROVED') {
        return reply.status(400).send({
          code: 'OFFER_NOT_APPROVED',
          message:
            'Vi phạm quy tắc BR-04: Chỉ được phép gửi thư mời nhận việc (Offer) cho ứng viên sau khi Offer đã được cấp có thẩm quyền phê duyệt (APPROVED).',
        });
      }

      const updated = await prisma.offer.update({
        where: { id },
        data: {
          status: 'SENT',
        },
        include: {
          application: {
            include: {
              candidate: true,
              job: { include: { requisition: true } },
            },
          },
        },
      });

      // Also ensure the application stage is OFFER if not already OFFER/HIRED
      if (offer.application.id) {
        const appRecord = await prisma.application.findUnique({ where: { id: offer.applicationId } });
        if (appRecord && appRecord.stage !== 'OFFER' && appRecord.stage !== 'HIRED') {
          await prisma.application.update({
            where: { id: appRecord.id },
            data: { stage: 'OFFER', stageEnteredAt: new Date(), version: { increment: 1 } },
          });
          await prisma.applicationStatusHistory.create({
            data: {
              applicationId: appRecord.id,
              fromStage: appRecord.stage,
              toStage: 'OFFER',
              changedById: request.user.id,
              note: `Phát hành Offer ${updated.code || updated.id} (v${updated.version}.0)`,
            },
          });
        }
      }

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: 'STATUS_CHANGE',
        entityType: 'Offer',
        entityId: updated.id,
        ipAddress: request.ip,
        details: { status: 'SENT', candidateEmail: updated.application.candidate.email },
      });

      return formatOfferDto(updated);
    },
  );

  /**
   * POST /api/offers/:id/revise
   * Creates Offer version v+1 for negotiation (UC-ATS-08)
   */
  app.post(
    '/api/offers/:id/revise',
    { preHandler: [requireAuth, requireRole('ADMIN', 'RECRUITER', 'LEADERSHIP')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const body = (request.body ?? {}) as {
        baseSalary?: number;
        allowance?: number;
        bonus?: number;
        probationMonths?: number;
        probationRate?: number;
        startDate?: string;
        expiresAt?: string;
        note?: string;
      };

      const existing = await prisma.offer.findUnique({
        where: { id },
        include: {
          application: {
            include: {
              candidate: true,
              job: { include: { requisition: true } },
              offers: { orderBy: { version: 'desc' } },
            },
          },
        },
      });

      if (!existing) {
        return reply.status(404).send({ message: 'Không tìm thấy Offer.', code: 'NOT_FOUND' });
      }

      const maxVer = existing.application.offers[0]?.version ?? existing.version;
      const nextVersion = maxVer + 1;

      const baseSalary = body.baseSalary !== undefined ? Number(body.baseSalary) : existing.baseSalary;
      const allowance = body.allowance !== undefined ? Number(body.allowance) : existing.allowance;
      const bonus = body.bonus !== undefined ? Number(body.bonus) : existing.bonus;
      const probationMonths =
        body.probationMonths !== undefined ? Number(body.probationMonths) : existing.probationMonths;
      const probationRate =
        body.probationRate !== undefined ? Number(body.probationRate) : existing.probationRate;
      const startDate = body.startDate ? new Date(body.startDate) : existing.startDate;
      const expiresAt = body.expiresAt ? new Date(body.expiresAt) : addBusinessDays(new Date(), 3);

      const budgetMax =
        existing.application.job.requisition?.maxSalary ??
        existing.application.job.salaryMax ??
        null;
      const budgetExceeded = budgetMax !== null ? baseSalary > budgetMax : false;

      const secretToken = `offer-${crypto.randomBytes(12).toString('hex')}`;
      const revised = await prisma.offer.create({
        data: {
          code: existing.code ? `${existing.code}-V${nextVersion}` : `OFF-V${nextVersion}`,
          applicationId: existing.applicationId,
          version: nextVersion,
          templateKey: existing.templateKey,
          baseSalary,
          allowance,
          bonus,
          probationMonths,
          probationRate,
          startDate,
          expiresAt,
          status: 'DRAFT',
          budgetExceeded,
          secretToken,
          negotiationNote: body.note || `Bản đàm phán v${nextVersion}.0 nâng cấp từ v${existing.version}.0`,
          approvalHistoryJson: JSON.stringify([
            {
              level: 0,
              action: 'REVISE',
              actorId: request.user.id,
              actorName: request.user.name,
              actorRole: request.user.role,
              by: request.user.name,
              reason: `Khởi tạo phiên bản đàm phán v${nextVersion}.0`,
              at: new Date().toISOString(),
            },
          ]),
          createdById: request.user.id,
        },
        include: {
          application: {
            include: {
              candidate: true,
              job: { include: { requisition: true } },
            },
          },
        },
      });

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: 'CREATE',
        entityType: 'Offer',
        entityId: revised.id,
        ipAddress: request.ip,
        details: {
          previousOfferId: existing.id,
          version: nextVersion,
          baseSalary,
          budgetExceeded,
        },
      });

      return reply.status(201).send(formatOfferDto(revised));
    },
  );

  /**
   * DELETE /api/offers/:id
   * Only allowed for non-sent/non-accepted offers (DRAFT, PENDING_APPROVAL, PENDING_SPECIAL_APPROVAL, DECLINED, EXPIRED)
   */
  app.delete(
    '/api/offers/:id',
    { preHandler: [requireAuth, requireRole('ADMIN', 'RECRUITER', 'LEADERSHIP')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const existing = await prisma.offer.findUnique({
        where: { id },
        include: { application: { include: { candidate: true } } },
      });

      if (!existing) {
        return reply.status(404).send({ message: 'Không tìm thấy Offer.', code: 'NOT_FOUND' });
      }

      const deletable = ['DRAFT', 'PENDING_APPROVAL', 'PENDING_SPECIAL_APPROVAL', 'DECLINED', 'EXPIRED'];
      if (!deletable.includes(existing.status)) {
        return reply.status(400).send({
          code: 'OFFER_NOT_DELETABLE',
          message: 'Không thể xóa Offer đã được duyệt hoặc đã gửi / chấp nhận bởi ứng viên để bảo toàn lịch sử chứng từ.',
        });
      }

      await prisma.offer.delete({ where: { id } });

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: 'DELETE',
        entityType: 'Offer',
        entityId: id,
        ipAddress: request.ip,
        details: {
          code: existing.code,
          version: existing.version,
          status: existing.status,
          candidateName: existing.application.candidate.fullName,
        },
      });

      return reply.status(204).send();
    },
  );
}
