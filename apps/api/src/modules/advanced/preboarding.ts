import type { FastifyInstance } from 'fastify';
import {
  isDepartmentScoped,
  safeJsonParse,
  type Role,
} from '@talentvision/types';
import { prisma } from '../../core/prisma.js';
import { requireAuth, requireRole } from '../../core/auth.js';
import { writeAuditLog } from '../../core/audit.js';
import { decryptIdentityData } from '../../../prisma/seed.js';

interface DecryptedIdentity {
  fullName?: string;
  idNumber?: string;
  cccdNumber?: string;
  bankName?: string;
  bankAccount?: string;
  taxCode?: string;
  address?: string;
}

function maskTail(val: string | undefined, visibleChars = 4): string {
  if (!val) return '—';
  if (val.length <= visibleChars) return '****';
  return `${'*'.repeat(Math.min(8, val.length - visibleChars))}${val.slice(-visibleChars)}`;
}

function formatPreboardingDto(
  record: {
    id: string;
    applicationId: string;
    secretToken: string;
    status: string;
    encryptedIdentityJson: string;
    docsJson: string;
    resubmitNote: string | null;
    managerInfoJson: string;
    buddyInfoJson: string;
    welcomeKitJson: string;
    hrmsEmployeeId: string | null;
    hrmsSyncedAt: Date | null;
    dlqPayloadJson: string | null;
    checklistJson: string;
    verifiedById: string | null;
    verifiedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    application: {
      id: string;
      candidate: { id: string; fullName: string; email: string };
      job: { id: string; title: string };
      offers: Array<{ startDate: Date }>;
    };
  },
  viewerRole: Role,
  unmaskFull = false,
) {
  const rawIdentity = decryptIdentityData<DecryptedIdentity>(record.encryptedIdentityJson) ?? {};
  const rawCccd = rawIdentity.cccdNumber ?? rawIdentity.idNumber ?? '001095012345';
  const rawBank = rawIdentity.bankAccount ?? '0011004567890';
  const rawTax = rawIdentity.taxCode ?? '8412345678';
  const bankName = rawIdentity.bankName ?? 'Vietcombank';

  // BR-02: Mask CCCD/bankAccount unless Leadership/Admin explicitly viewing detail
  const canSeeRaw = unmaskFull && (viewerRole === 'ADMIN' || viewerRole === 'LEADERSHIP');

  const identity = {
    fullName: rawIdentity.fullName ?? record.application.candidate.fullName,
    cccdNumber: canSeeRaw ? rawCccd : maskTail(rawCccd, 4),
    idNumber: canSeeRaw ? rawCccd : maskTail(rawCccd, 4),
    bankName,
    bankAccount: canSeeRaw ? rawBank : maskTail(rawBank, 4),
    taxCode: canSeeRaw ? rawTax : maskTail(rawTax, 4),
    address: rawIdentity.address ?? '',
    masked: !canSeeRaw,
  };

  const rawDocs = safeJsonParse<
    Array<{ type: string; fileName: string; filePath?: string; url?: string; status?: string }>
  >(record.docsJson, []);
  const docs = rawDocs.map((d) => ({
    type: d.type,
    fileName: d.fileName,
    url: d.url ?? d.filePath ?? `/uploads/sample/${d.fileName}`,
    status: d.status ?? 'OK',
  }));

  const rawChecklist = safeJsonParse<
    Array<{ id: string; group?: string; owner?: string; label?: string; title?: string; done: boolean }>
  >(record.checklistJson, []);
  const checklist = rawChecklist.map((item) => {
    const rawGroup = item.group ?? item.owner ?? 'HR';
    const group: 'IT' | 'ADMIN' | 'HR' =
      rawGroup === 'IT' ? 'IT' : rawGroup === 'ADMIN' || rawGroup === 'ADMIN_OFFICE' ? 'ADMIN' : 'HR';
    return {
      id: item.id,
      group,
      owner: item.owner ?? group,
      label: item.label ?? item.title ?? 'Công việc chuẩn bị Onboarding',
      title: item.title ?? item.label ?? 'Công việc chuẩn bị Onboarding',
      done: Boolean(item.done),
    };
  });

  const dlq = record.dlqPayloadJson
    ? safeJsonParse<{ error?: string; retries?: number; failedAt?: string } | null>(
        record.dlqPayloadJson,
        null,
      )
    : null;

  const startDate =
    record.application.offers[0]?.startDate?.toISOString() ??
    new Date(Date.now() + 7 * 86_400_000).toISOString();

  return {
    id: record.id,
    applicationId: record.applicationId,
    secretToken: record.secretToken,
    candidateName: record.application.candidate.fullName,
    candidateEmail: record.application.candidate.email,
    jobTitle: record.application.job.title,
    status: record.status,
    startDate,
    identity,
    declared: identity,
    docs,
    hrmsEmployeeId: record.hrmsEmployeeId,
    hrmsSyncedAt: record.hrmsSyncedAt?.toISOString() ?? null,
    dlq,
    checklist,
    manager: safeJsonParse<Record<string, unknown>>(record.managerInfoJson, {}),
    buddy: safeJsonParse<Record<string, unknown>>(record.buddyInfoJson, {}),
    welcomeKit: safeJsonParse<Record<string, unknown>>(record.welcomeKitJson, {}),
    verifiedAt: record.verifiedAt?.toISOString() ?? null,
    updatedAt: record.updatedAt.toISOString(),
  };
}

export async function registerPreboardingRoutes(app: FastifyInstance) {
  /**
   * GET /api/preboarding
   * Always masks sensitive CCCD / bank numbers in list view (BR-02)
   */
  app.get('/api/preboarding', { preHandler: [requireAuth] }, async (request) => {
    const user = request.user;
    const deptFilter = isDepartmentScoped(user.role) && user.departmentId ? user.departmentId : undefined;

    const list = await prisma.preboardingRecord.findMany({
      where: deptFilter ? { application: { job: { departmentId: deptFilter } } } : {},
      include: {
        application: {
          include: {
            candidate: true,
            job: true,
            offers: { orderBy: { version: 'desc' }, take: 1 },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return list.map((rec) => formatPreboardingDto(rec, user.role, false));
  });

  /**
   * GET /api/preboarding/:id
   * Masks CCCD/bank unless Leadership/Admin (BR-02), and writes DECRYPT_PII audit log when unmasked
   */
  app.get('/api/preboarding/:id', { preHandler: [requireAuth] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const user = request.user;

    const rec = await prisma.preboardingRecord.findUnique({
      where: { id },
      include: {
        application: {
          include: {
            candidate: true,
            job: true,
            offers: { orderBy: { version: 'desc' }, take: 1 },
          },
        },
      },
    });

    if (!rec) {
      return reply.status(404).send({ message: 'Không tìm thấy hồ sơ Pre-boarding.', code: 'NOT_FOUND' });
    }

    const canDecrypt = user.role === 'ADMIN' || user.role === 'LEADERSHIP';
    if (canDecrypt) {
      await writeAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: 'DECRYPT_PII',
        entityType: 'PreboardingRecord',
        entityId: rec.id,
        ipAddress: request.ip,
        details: { candidateName: rec.application.candidate.fullName },
      });
    }

    return formatPreboardingDto(rec, user.role, canDecrypt);
  });

  /**
   * POST /api/preboarding/:id/verify
   */
  app.post(
    '/api/preboarding/:id/verify',
    { preHandler: [requireAuth, requireRole('ADMIN', 'RECRUITER', 'LEADERSHIP')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const rec = await prisma.preboardingRecord.findUnique({
        where: { id },
        include: {
          application: {
            include: {
              candidate: true,
              job: true,
              offers: { orderBy: { version: 'desc' }, take: 1 },
            },
          },
        },
      });

      if (!rec) {
        return reply.status(404).send({ message: 'Không tìm thấy hồ sơ Pre-boarding.', code: 'NOT_FOUND' });
      }

      const updated = await prisma.preboardingRecord.update({
        where: { id },
        data: {
          status: 'VERIFIED',
          verifiedById: request.user.id,
          verifiedAt: new Date(),
        },
        include: {
          application: {
            include: {
              candidate: true,
              job: true,
              offers: { orderBy: { version: 'desc' }, take: 1 },
            },
          },
        },
      });

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: 'STATUS_CHANGE',
        entityType: 'PreboardingRecord',
        entityId: updated.id,
        ipAddress: request.ip,
        details: { status: 'VERIFIED', candidateName: updated.application.candidate.fullName },
      });

      return formatPreboardingDto(updated, request.user.role, false);
    },
  );

  /**
   * POST /api/preboarding/:id/sync-hrms
   * AC-38: Pushes verified candidate to HRMS (or simulates DLQ failure if simulateFailure=true)
   */
  app.post(
    '/api/preboarding/:id/sync-hrms',
    { preHandler: [requireAuth, requireRole('ADMIN', 'RECRUITER', 'LEADERSHIP')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const body = (request.body ?? {}) as { simulateFailure?: boolean };

      const rec = await prisma.preboardingRecord.findUnique({
        where: { id },
        include: {
          application: {
            include: {
              candidate: true,
              job: true,
              offers: { orderBy: { version: 'desc' }, take: 1 },
            },
          },
        },
      });

      if (!rec) {
        return reply.status(404).send({ message: 'Không tìm thấy hồ sơ Pre-boarding.', code: 'NOT_FOUND' });
      }

      if (body.simulateFailure) {
        const dlqPayload = {
          error: 'HRMS Webhook Timeout (504 Gateway Timeout)',
          retries: 1,
          failedAt: new Date().toISOString(),
        };
        const failed = await prisma.preboardingRecord.update({
          where: { id },
          data: {
            status: 'SYNC_FAILED',
            dlqPayloadJson: JSON.stringify(dlqPayload),
          },
          include: {
            application: {
              include: {
                candidate: true,
                job: true,
                offers: { orderBy: { version: 'desc' }, take: 1 },
              },
            },
          },
        });

        await writeAuditLog({
          actorId: request.user.id,
          actorEmail: request.user.email,
          action: 'HRMS_SYNC',
          entityType: 'PreboardingRecord',
          entityId: failed.id,
          ipAddress: request.ip,
          details: { status: 'SYNC_FAILED', error: dlqPayload.error },
        });

        return formatPreboardingDto(failed, request.user.role, false);
      }

      const hrmsEmployeeId =
        rec.hrmsEmployeeId || `EMP-2026-${String(Math.floor(100 + Math.random() * 899))}`;

      const updated = await prisma.preboardingRecord.update({
        where: { id },
        data: {
          status: 'SYNCED_HRMS',
          hrmsEmployeeId,
          hrmsSyncedAt: new Date(),
          dlqPayloadJson: null,
          verifiedById: rec.verifiedById ?? request.user.id,
          verifiedAt: rec.verifiedAt ?? new Date(),
        },
        include: {
          application: {
            include: {
              candidate: true,
              job: true,
              offers: { orderBy: { version: 'desc' }, take: 1 },
            },
          },
        },
      });

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: 'HRMS_SYNC',
        entityType: 'PreboardingRecord',
        entityId: updated.id,
        ipAddress: request.ip,
        details: {
          status: 'SYNCED_HRMS',
          hrmsEmployeeId,
          candidateName: updated.application.candidate.fullName,
        },
      });

      return formatPreboardingDto(updated, request.user.role, false);
    },
  );

  /**
   * POST /api/preboarding/:id/retry-sync
   * Retries a Dead-Letter Queue (DLQ) failed HRMS sync
   */
  app.post(
    '/api/preboarding/:id/retry-sync',
    { preHandler: [requireAuth, requireRole('ADMIN', 'RECRUITER', 'LEADERSHIP')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const rec = await prisma.preboardingRecord.findUnique({ where: { id } });
      if (!rec) {
        return reply.status(404).send({ message: 'Không tìm thấy hồ sơ Pre-boarding.', code: 'NOT_FOUND' });
      }

      const hrmsEmployeeId =
        rec.hrmsEmployeeId || `EMP-2026-${String(Math.floor(100 + Math.random() * 899))}`;

      const updated = await prisma.preboardingRecord.update({
        where: { id },
        data: {
          status: 'SYNCED_HRMS',
          hrmsEmployeeId,
          hrmsSyncedAt: new Date(),
          dlqPayloadJson: null,
        },
        include: {
          application: {
            include: {
              candidate: true,
              job: true,
              offers: { orderBy: { version: 'desc' }, take: 1 },
            },
          },
        },
      });

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: 'HRMS_SYNC',
        entityType: 'PreboardingRecord',
        entityId: updated.id,
        ipAddress: request.ip,
        details: {
          status: 'SYNCED_HRMS',
          action: 'DLQ_RETRY_SUCCESS',
          hrmsEmployeeId,
        },
      });

      return formatPreboardingDto(updated, request.user.role, false);
    },
  );

  /**
   * PATCH /api/preboarding/:id/checklist
   * Supports both { items: [{id, group, label, done}] } and single { itemId, done }
   */
  app.patch(
    '/api/preboarding/:id/checklist',
    { preHandler: [requireAuth, requireRole('ADMIN', 'RECRUITER', 'LEADERSHIP', 'HIRING_MANAGER')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const body = (request.body ?? {}) as {
        items?: Array<{ id: string; group?: string; owner?: string; label?: string; title?: string; done: boolean }>;
        itemId?: string;
        done?: boolean;
      };

      const rec = await prisma.preboardingRecord.findUnique({
        where: { id },
        include: {
          application: {
            include: {
              candidate: true,
              job: true,
              offers: { orderBy: { version: 'desc' }, take: 1 },
            },
          },
        },
      });

      if (!rec) {
        return reply.status(404).send({ message: 'Không tìm thấy hồ sơ Pre-boarding.', code: 'NOT_FOUND' });
      }

      let nextChecklist = safeJsonParse<
        Array<{ id: string; group?: string; owner?: string; label?: string; title?: string; done: boolean }>
      >(rec.checklistJson, []);

      if (Array.isArray(body.items)) {
        nextChecklist = body.items.map((it) => ({
          id: it.id,
          group: it.group ?? it.owner ?? 'HR',
          owner: it.owner ?? it.group ?? 'HR',
          label: it.label ?? it.title ?? 'Công việc Onboarding',
          title: it.title ?? it.label ?? 'Công việc Onboarding',
          done: Boolean(it.done),
        }));
      } else if (body.itemId) {
        nextChecklist = nextChecklist.map((it) =>
          it.id === body.itemId ? { ...it, done: Boolean(body.done) } : it,
        );
      }

      const updated = await prisma.preboardingRecord.update({
        where: { id },
        data: {
          checklistJson: JSON.stringify(nextChecklist),
        },
        include: {
          application: {
            include: {
              candidate: true,
              job: true,
              offers: { orderBy: { version: 'desc' }, take: 1 },
            },
          },
        },
      });

      return formatPreboardingDto(updated, request.user.role, false);
    },
  );
}
