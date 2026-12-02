import type { FastifyInstance } from 'fastify';
import { isDepartmentScoped, safeJsonParse } from '@talentvision/types';
import { prisma } from '../../core/prisma.js';
import { requireAuth, requireRole } from '../../core/auth.js';
import { writeAuditLog } from '../../core/audit.js';

function slugifyJobTitle(title: string, suffix: string): string {
  const base = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 45);
  return `${base || 'job'}-${suffix}`;
}

async function getApprovalLevels(): Promise<number> {
  const row =
    (await prisma.systemConfig.findUnique({ where: { key: 'approvalLevels' } })) ??
    (await prisma.systemConfig.findUnique({ where: { key: 'REQUISITION_APPROVAL_LEVELS' } }));
  if (!row) return 2;
  const val = Number(safeJsonParse(row.valueJson, 2));
  return val >= 1 && val <= 3 ? val : 2;
}

function serializeRequisition(req: {
  id: string;
  code: string;
  title: string;
  status: string;
  minSalary: number;
  maxSalary: number;
  headcount: number;
  reason: string;
  targetDate: Date;
  description: string;
  employmentType: string;
  departmentId: string;
  levelId: string | null;
  locationId: string | null;
  createdById: string;
  approvalHistoryJson: string;
  approvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  department?: { id: string; code: string; name: string } | null;
  level?: { id: string; code: string; name: string } | null;
  location?: { id: string; code: string; name: string } | null;
  createdBy?: { id: string; name: string; email: string; role: string } | null;
  jobs?: Array<{ id: string; slug: string; title: string; status: string }>;
}) {
  const history = safeJsonParse<
    Array<{
      level: number;
      action: string;
      actorId?: string;
      actorName?: string;
      actorRole?: string;
      by?: string;
      reason?: string | null;
      comment?: string | null;
      at: string;
    }>
  >(req.approvalHistoryJson, []).map((h) => ({
    ...h,
    by: h.by || h.actorName || 'Hệ thống',
    reason: h.reason ?? h.comment ?? '',
    comment: h.comment ?? h.reason ?? '',
  }));

  return {
    id: req.id,
    code: req.code,
    title: req.title,
    status: req.status,
    minSalary: req.minSalary,
    maxSalary: req.maxSalary,
    headcount: req.headcount,
    reason: req.reason,
    targetDate: req.targetDate.toISOString(),
    description: req.description,
    employmentType: req.employmentType,
    departmentId: req.departmentId,
    departmentName: req.department?.name ?? null,
    department: req.department
      ? { id: req.department.id, code: req.department.code, name: req.department.name }
      : { id: req.departmentId, code: req.departmentId, name: req.departmentId },
    levelId: req.levelId,
    level: req.level ? { id: req.level.id, code: req.level.code, name: req.level.name } : null,
    locationId: req.locationId,
    location: req.location ? { id: req.location.id, code: req.location.code, name: req.location.name } : null,
    createdById: req.createdById,
    createdBy: req.createdBy
      ? { id: req.createdBy.id, name: req.createdBy.name, email: req.createdBy.email, role: req.createdBy.role }
      : { id: req.createdById, name: req.createdById },
    approvalHistory: history,
    approvedAt: req.approvedAt ? req.approvedAt.toISOString() : null,
    createdAt: req.createdAt.toISOString(),
    updatedAt: req.updatedAt.toISOString(),
    jobs: req.jobs ?? [],
  };
}

export async function registerRequisitionRoutes(app: FastifyInstance) {
  // 1. GET /api/requisitions (HM department-scoped per BR-01)
  app.get('/api/requisitions', { preHandler: [requireAuth] }, async (request) => {
    const query = request.query as { status?: string; departmentId?: string };
    const user = request.user;
    const deptScope = isDepartmentScoped(user.role) ? user.departmentId : query.departmentId;

    const list = await prisma.jobRequisition.findMany({
      where: {
        ...(query.status ? { status: query.status } : {}),
        ...(deptScope ? { departmentId: deptScope } : {}),
      },
      include: {
        department: true,
        level: true,
        location: true,
        createdBy: { select: { id: true, name: true, email: true, role: true } },
        jobs: { select: { id: true, slug: true, title: true, status: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return list.map(serializeRequisition);
  });

  // 2. POST /api/requisitions
  app.post(
    '/api/requisitions',
    { preHandler: [requireRole('ADMIN', 'RECRUITER', 'HIRING_MANAGER', 'LEADERSHIP')] },
    async (request, reply) => {
      const user = request.user;
      const body = (request.body ?? {}) as {
        title?: string;
        departmentId?: string;
        levelId?: string | null;
        locationId?: string | null;
        employmentType?: string;
        headcount?: number;
        minSalary?: number;
        maxSalary?: number;
        reason?: string;
        targetDate?: string;
        description?: string;
        submit?: boolean;
      };

      const title = body.title?.trim();
      if (!title) {
        return reply.status(400).send({ message: 'Vui lòng nhập chức danh tuyển dụng.', code: 'VALIDATION_ERROR' });
      }

      // BR-01: HM can only create requisition for their own department
      let departmentId = body.departmentId || user.departmentId || 'dept-tech';
      if (isDepartmentScoped(user.role) && user.departmentId && departmentId !== user.departmentId) {
        return reply.status(403).send({
          message: 'Trưởng bộ phận (HM) chỉ được tạo đề xuất tuyển dụng cho phòng ban của mình (BR-01).',
          code: 'FORBIDDEN',
        });
      }

      const minSalary = Number(body.minSalary ?? 15_000_000);
      const maxSalary = Number(body.maxSalary ?? 30_000_000);
      if (maxSalary < minSalary) {
        return reply.status(400).send({
          message: 'Lương tối đa phải lớn hơn hoặc bằng lương tối thiểu.',
          code: 'VALIDATION_ERROR',
        });
      }

      const headcount = Math.max(1, Number(body.headcount ?? 1));
      const targetDate = body.targetDate ? new Date(body.targetDate) : new Date(Date.now() + 30 * 86_400_000);
      const count = await prisma.jobRequisition.count();
      const code = `REQ-2026-${String(count + 1).padStart(3, '0')}-${Math.floor(10 + Math.random() * 89)}`;

      const defaultLevel = body.levelId || (await prisma.jobLevel.findFirst({ where: { isActive: true } }))?.id || null;
      const defaultLoc = body.locationId || (await prisma.location.findFirst({ where: { isActive: true } }))?.id || null;

      const status = body.submit ? 'PENDING_L1' : 'DRAFT';
      const initialHistory = body.submit
        ? [
            {
              level: 0,
              action: 'SUBMIT',
              actorId: user.id,
              actorName: user.name,
              actorRole: user.role,
              by: user.name,
              reason: 'Gửi đề xuất phê duyệt',
              comment: 'Gửi đề xuất phê duyệt',
              at: new Date().toISOString(),
            },
          ]
        : [];

      const created = await prisma.jobRequisition.create({
        data: {
          code,
          title,
          status,
          minSalary,
          maxSalary,
          headcount,
          reason: body.reason === 'REPLACEMENT' ? 'REPLACEMENT' : 'EXPANSION',
          targetDate,
          description: body.description ?? '',
          employmentType: body.employmentType || 'ONSITE',
          departmentId,
          levelId: defaultLevel,
          locationId: defaultLoc,
          createdById: user.id,
          approvalHistoryJson: JSON.stringify(initialHistory),
        },
        include: {
          department: true,
          level: true,
          location: true,
          createdBy: { select: { id: true, name: true, email: true, role: true } },
          jobs: { select: { id: true, slug: true, title: true, status: true } },
        },
      });

      await writeAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: 'CREATE',
        entityType: 'JobRequisition',
        entityId: created.id,
        ipAddress: request.ip,
        details: { code: created.code, title: created.title, status: created.status, minSalary, maxSalary },
      });

      return reply.status(201).send(serializeRequisition(created));
    },
  );

  // 3. POST /api/requisitions/:id/submit
  app.post(
    '/api/requisitions/:id/submit',
    { preHandler: [requireRole('ADMIN', 'RECRUITER', 'HIRING_MANAGER', 'LEADERSHIP')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const user = request.user;

      const existing = await prisma.jobRequisition.findUnique({ where: { id } });
      if (!existing) {
        return reply.status(404).send({ message: 'Không tìm thấy đề xuất tuyển dụng.', code: 'NOT_FOUND' });
      }

      if (isDepartmentScoped(user.role) && user.departmentId && existing.departmentId !== user.departmentId) {
        return reply.status(403).send({ message: 'Bạn không có quyền thao tác đề xuất của phòng ban khác.', code: 'FORBIDDEN' });
      }

      if (!['DRAFT', 'NEED_REVISION'].includes(existing.status)) {
        return reply.status(400).send({
          message: `Chỉ có thể gửi duyệt đề xuất ở trạng thái DRAFT hoặc NEED_REVISION (hiện tại: ${existing.status}).`,
          code: 'VALIDATION_ERROR',
        });
      }

      const history = safeJsonParse<Array<Record<string, unknown>>>(existing.approvalHistoryJson, []);
      history.push({
        level: 0,
        action: 'SUBMIT',
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        by: user.name,
        reason: 'Gửi đề xuất phê duyệt',
        comment: 'Gửi đề xuất phê duyệt',
        at: new Date().toISOString(),
      });

      const updated = await prisma.jobRequisition.update({
        where: { id },
        data: {
          status: 'PENDING_L1',
          approvalHistoryJson: JSON.stringify(history),
        },
        include: {
          department: true,
          level: true,
          location: true,
          createdBy: { select: { id: true, name: true, email: true, role: true } },
          jobs: { select: { id: true, slug: true, title: true, status: true } },
        },
      });

      await writeAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: 'STATUS_CHANGE',
        entityType: 'JobRequisition',
        entityId: updated.id,
        ipAddress: request.ip,
        details: { fromStatus: existing.status, toStatus: 'PENDING_L1' },
      });

      return reply.send(serializeRequisition(updated));
    },
  );

  // 4. POST /api/requisitions/:id/decision (2-level approval, self-approval blocked E1, auto-create Job APPROVED on final approval BR-01/AC-19)
  app.post(
    '/api/requisitions/:id/decision',
    { preHandler: [requireRole('ADMIN', 'RECRUITER', 'LEADERSHIP')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const user = request.user;
      const body = (request.body ?? {}) as {
        action?: 'APPROVE' | 'REQUEST_REVISION' | 'REJECT';
        reason?: string;
        comment?: string;
      };

      const action = body.action;
      const reasonText = (body.reason ?? body.comment ?? '').trim();

      if (!action || !['APPROVE', 'REQUEST_REVISION', 'REJECT'].includes(action)) {
        return reply.status(400).send({ message: 'Hành động phê duyệt không hợp lệ.', code: 'VALIDATION_ERROR' });
      }
      if (action !== 'APPROVE' && !reasonText) {
        return reply.status(400).send({
          message: 'Bắt buộc nhập lý do khi Từ chối hoặc Yêu cầu chỉnh sửa đề xuất.',
          code: 'VALIDATION_ERROR',
        });
      }

      const existing = await prisma.jobRequisition.findUnique({
        where: { id },
        include: { jobs: true },
      });
      if (!existing) {
        return reply.status(404).send({ message: 'Không tìm thấy đề xuất tuyển dụng.', code: 'NOT_FOUND' });
      }

      // E1: Self-approval blocked! (Creator cannot approve their own requisition)
      if (existing.createdById === user.id) {
        await writeAuditLog({
          actorId: user.id,
          actorEmail: user.email,
          action: 'SECURITY_ALERT',
          entityType: 'JobRequisition',
          entityId: existing.id,
          ipAddress: request.ip,
          details: { reason: 'SELF_APPROVAL_BLOCKED', code: existing.code },
        });
        return reply.status(403).send({
          message: 'Vi phạm nguyên tắc kiểm soát nội bộ (E1): Người tạo đề xuất không được tự phê duyệt đề xuất của chính mình.',
          code: 'SELF_APPROVAL_FORBIDDEN',
        });
      }

      if (!['PENDING_L1', 'PENDING_L2'].includes(existing.status)) {
        return reply.status(400).send({
          message: `Đề xuất không ở trạng thái chờ duyệt (hiện tại: ${existing.status}).`,
          code: 'VALIDATION_ERROR',
        });
      }

      const currentLevel = existing.status === 'PENDING_L1' ? 1 : 2;
      const maxLevels = await getApprovalLevels();

      let nextStatus: string;
      let isFinalApproval = false;

      if (action === 'REJECT') {
        nextStatus = 'REJECTED';
      } else if (action === 'REQUEST_REVISION') {
        nextStatus = 'NEED_REVISION';
      } else {
        // APPROVE
        if (currentLevel < maxLevels) {
          nextStatus = 'PENDING_L2';
        } else {
          nextStatus = 'APPROVED';
          isFinalApproval = true;
        }
      }

      const history = safeJsonParse<Array<Record<string, unknown>>>(existing.approvalHistoryJson, []);
      history.push({
        level: currentLevel,
        action,
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        by: `${user.name} (L${currentLevel})`,
        reason: reasonText || `Phê duyệt cấp ${currentLevel}`,
        comment: reasonText || `Phê duyệt cấp ${currentLevel}`,
        at: new Date().toISOString(),
      });

      const updated = await prisma.jobRequisition.update({
        where: { id },
        data: {
          status: nextStatus,
          approvedAt: isFinalApproval ? new Date() : existing.approvedAt,
          approvalHistoryJson: JSON.stringify(history),
        },
        include: {
          department: true,
          level: true,
          location: true,
          createdBy: { select: { id: true, name: true, email: true, role: true } },
          jobs: { select: { id: true, slug: true, title: true, status: true } },
        },
      });

      // BR-01 & AC-19: Auto-create Job in status APPROVED on final requisition approval if none exists yet
      if (isFinalApproval && existing.jobs.length === 0) {
        const fallbackLoc =
          existing.locationId || (await prisma.location.findFirst({ where: { isActive: true } }))?.id || 'loc-hn';
        const fallbackLvl =
          existing.levelId || (await prisma.jobLevel.findFirst({ where: { isActive: true } }))?.id || 'lvl-middle';
        const jobCount = await prisma.job.count();
        const suffix = `${jobCount + 1}-${Date.now().toString(36).slice(-4)}`;

        const autoJob = await prisma.job.create({
          data: {
            code: `JOB-2026-${String(jobCount + 1).padStart(3, '0')}`,
            slug: slugifyJobTitle(existing.title, suffix),
            title: existing.title,
            departmentId: existing.departmentId,
            locationId: fallbackLoc,
            levelId: fallbackLvl,
            employmentType: existing.employmentType || 'ONSITE',
            requisitionId: existing.id,
            status: 'APPROVED',
            headcount: existing.headcount,
            salaryMin: existing.minSalary,
            salaryMax: existing.maxSalary,
            showSalary: true,
            expiredDate: existing.targetDate,
            description: existing.description || `Mô tả công việc cho vị trí ${existing.title}`,
            requirements: `Yêu cầu chuyên môn cho vị trí ${existing.title}`,
            benefits: 'Chế độ đãi ngộ cạnh tranh theo khung ngân sách đã phê duyệt.',
            createdById: user.id,
          },
        });

        updated.jobs.push({
          id: autoJob.id,
          slug: autoJob.slug,
          title: autoJob.title,
          status: autoJob.status,
        });
      }

      await writeAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: action === 'APPROVE' ? 'APPROVE' : 'REJECT',
        entityType: 'JobRequisition',
        entityId: updated.id,
        ipAddress: request.ip,
        details: {
          code: updated.code,
          level: currentLevel,
          action,
          nextStatus,
          reason: reasonText,
          autoCreatedJob: isFinalApproval,
        },
      });

      return reply.send(serializeRequisition(updated));
    },
  );

  // 5. DELETE /api/requisitions/:id — Only allowed for DRAFT/NEED_REVISION/REJECTED with 0 linked jobs
  app.delete(
    '/api/requisitions/:id',
    { preHandler: [requireRole('ADMIN', 'RECRUITER', 'HIRING_MANAGER')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const user = request.user;
      const existing = await prisma.jobRequisition.findUnique({
        where: { id },
        include: { _count: { select: { jobs: true } } },
      });

      if (!existing) {
        return reply.status(404).send({ message: 'Không tìm thấy đề xuất tuyển dụng.', code: 'NOT_FOUND' });
      }

      if (isDepartmentScoped(user.role) && user.departmentId && existing.departmentId !== user.departmentId) {
        return reply.status(403).send({ message: 'Bạn không có quyền xóa đề xuất của phòng ban khác.', code: 'FORBIDDEN' });
      }

      if (!['DRAFT', 'NEED_REVISION', 'REJECTED'].includes(existing.status)) {
        return reply.status(400).send({
          code: 'REQ_STATUS_NOT_DELETABLE',
          message: 'Chỉ có thể xóa đề xuất ở trạng thái Nháp, Cần bổ sung hoặc Từ chối.',
        });
      }

      if (existing._count.jobs > 0) {
        return reply.status(400).send({
          code: 'REQ_HAS_JOBS',
          message: 'Đề xuất này đã gắn với tin tuyển dụng nên không thể xóa.',
        });
      }

      await prisma.jobRequisition.delete({ where: { id } });

      await writeAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: 'DELETE',
        entityType: 'JobRequisition',
        entityId: id,
        ipAddress: request.ip,
        details: { code: existing.code, title: existing.title, status: existing.status },
      });

      return reply.status(204).send();
    },
  );
}
