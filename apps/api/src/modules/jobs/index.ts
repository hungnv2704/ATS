import type { FastifyInstance } from 'fastify';
import { isDepartmentScoped, safeJsonParse } from '@talentvision/types';
import { prisma } from '../../core/prisma.js';
import { requireAuth, requireRole } from '../../core/auth.js';
import { writeAuditLog } from '../../core/audit.js';

function slugifyJobTitle(title: string, suffix?: string): string {
  const base = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
  return suffix ? `${base || 'job'}-${suffix}` : base || `job-${Date.now().toString(36)}`;
}

function serializeJob(job: {
  id: string;
  code: string | null;
  slug: string;
  title: string;
  departmentId: string;
  locationId: string;
  levelId: string;
  employmentType: string;
  requisitionId: string | null;
  description: string;
  requirements: string;
  benefits: string;
  status: string;
  headcount: number;
  salaryMin: number | null;
  salaryMax: number | null;
  showSalary: boolean;
  expiredDate: Date;
  openedAt: Date | null;
  closedAt: Date | null;
  jdVersion: string;
  interviewRounds: number;
  criteriaJson: string;
  screeningQuestionsJson: string;
  hmsAssignedJson: string;
  referralBonus: number | null;
  isHot: boolean;
  createdById: string | null;
  createdAt: Date;
  updatedAt: Date;
  department?: { id: string; code: string; name: string } | null;
  location?: { id: string; code: string; name: string } | null;
  level?: { id: string; code: string; name: string } | null;
  requisition?: { id: string; code: string; status: string; minSalary: number; maxSalary: number } | null;
  _count?: { applications: number };
}) {
  return {
    id: job.id,
    code: job.code,
    slug: job.slug,
    title: job.title,
    departmentId: job.departmentId,
    departmentName: job.department?.name ?? null,
    department: job.department
      ? { id: job.department.id, code: job.department.code, name: job.department.name }
      : { id: job.departmentId, code: job.departmentId, name: job.departmentId },
    locationId: job.locationId,
    locationName: job.location?.name ?? null,
    location: job.location
      ? { id: job.location.id, code: job.location.code, name: job.location.name }
      : { id: job.locationId, code: job.locationId, name: job.locationId },
    levelId: job.levelId,
    levelName: job.level?.name ?? null,
    level: job.level
      ? { id: job.level.id, code: job.level.code, name: job.level.name }
      : { id: job.levelId, code: job.levelId, name: job.levelId },
    employmentType: job.employmentType,
    requisitionId: job.requisitionId,
    requisition: job.requisition ?? null,
    description: job.description,
    requirements: job.requirements,
    benefits: job.benefits,
    status: job.status,
    headcount: job.headcount,
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
    showSalary: job.showSalary,
    expiredDate: job.expiredDate.toISOString(),
    openedAt: job.openedAt ? job.openedAt.toISOString() : null,
    closedAt: job.closedAt ? job.closedAt.toISOString() : null,
    jdVersion: job.jdVersion,
    interviewRounds: job.interviewRounds,
    criteria: safeJsonParse(job.criteriaJson, { mustHave: [], niceToHave: [] }),
    screeningQuestions: safeJsonParse(job.screeningQuestionsJson, []),
    hiringTeam: safeJsonParse(job.hmsAssignedJson, []),
    hmsAssigned: safeJsonParse(job.hmsAssignedJson, []),
    referralBonus: job.referralBonus,
    isHot: job.isHot,
    applicationCount: job._count?.applications ?? 0,
    createdAt: job.createdAt.toISOString(),
    updatedAt: job.updatedAt.toISOString(),
  };
}

export async function registerJobRoutes(app: FastifyInstance) {
  // 1. GET /api/jobs
  app.get('/api/jobs', { preHandler: [requireAuth] }, async (request) => {
    const query = request.query as { status?: string; departmentId?: string; q?: string };
    const user = request.user;
    const deptScope = isDepartmentScoped(user.role) ? user.departmentId : query.departmentId;

    const list = await prisma.job.findMany({
      where: {
        ...(query.status ? { status: query.status } : {}),
        ...(deptScope ? { departmentId: deptScope } : {}),
        ...(query.q ? { title: { contains: query.q.trim() } } : {}),
      },
      include: {
        department: true,
        location: true,
        level: true,
        requisition: { select: { id: true, code: true, status: true, minSalary: true, maxSalary: true } },
        _count: { select: { applications: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return list.map(serializeJob);
  });

  // 2. GET /api/jobs/:id
  app.get('/api/jobs/:id', { preHandler: [requireAuth] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const job =
      (await prisma.job.findUnique({
        where: { id },
        include: {
          department: true,
          location: true,
          level: true,
          requisition: { select: { id: true, code: true, status: true, minSalary: true, maxSalary: true } },
          _count: { select: { applications: true } },
        },
      })) ??
      (await prisma.job.findUnique({
        where: { slug: id },
        include: {
          department: true,
          location: true,
          level: true,
          requisition: { select: { id: true, code: true, status: true, minSalary: true, maxSalary: true } },
          _count: { select: { applications: true } },
        },
      }));

    if (!job) {
      return reply.status(404).send({ message: 'Không tìm thấy tin tuyển dụng.', code: 'NOT_FOUND' });
    }

    if (isDepartmentScoped(request.user.role) && request.user.departmentId && job.departmentId !== request.user.departmentId) {
      return reply.status(403).send({ message: 'Bạn không có quyền truy cập tin tuyển dụng của phòng ban khác.', code: 'FORBIDDEN' });
    }

    return reply.send(serializeJob(job));
  });

  // 3. POST /api/jobs
  app.post(
    '/api/jobs',
    { preHandler: [requireRole('ADMIN', 'RECRUITER', 'HIRING_MANAGER')] },
    async (request, reply) => {
      const user = request.user;
      const body = (request.body ?? {}) as {
        requisitionId?: string | null;
        title?: string;
        departmentId?: string;
        locationId?: string;
        levelId?: string;
        employmentType?: string;
        headcount?: number;
        salaryMin?: number | null;
        salaryMax?: number | null;
        showSalary?: boolean;
        description?: string;
        requirements?: string;
        benefits?: string;
        expiredDate?: string;
        interviewRounds?: number;
        criteria?: unknown;
        screeningQuestions?: unknown;
        hiringTeam?: unknown;
        referralBonus?: number | null;
        isHot?: boolean;
        status?: string;
      };

      const title = body.title?.trim();
      if (!title) {
        return reply.status(400).send({ message: 'Vui lòng nhập chức danh tin tuyển dụng.', code: 'VALIDATION_ERROR' });
      }

      let requisition = null;
      if (body.requisitionId) {
        requisition = await prisma.jobRequisition.findUnique({ where: { id: body.requisitionId } });
      }

      const departmentId =
        body.departmentId ||
        requisition?.departmentId ||
        user.departmentId ||
        (await prisma.department.findFirst({ where: { isActive: true } }))?.id ||
        'dept-tech';

      const locationId =
        body.locationId ||
        requisition?.locationId ||
        (await prisma.location.findFirst({ where: { isActive: true } }))?.id ||
        'loc-hn';

      const levelId =
        body.levelId ||
        requisition?.levelId ||
        (await prisma.jobLevel.findFirst({ where: { isActive: true } }))?.id ||
        'lvl-middle';

      // BR-01: Cannot create directly in OPEN status unless linked requisition is APPROVED
      let initialStatus = body.status || (requisition?.status === 'APPROVED' ? 'APPROVED' : 'DRAFT');
      if (initialStatus === 'OPEN') {
        if (!requisition || requisition.status !== 'APPROVED') {
          return reply.status(400).send({
            message: 'Vi phạm quy tắc nghiệp vụ (BR-01): Tin tuyển dụng chỉ được mở (OPEN) khi có Đề xuất tuyển dụng (Requisition) ở trạng thái APPROVED.',
            code: 'REQUISITION_NOT_APPROVED',
          });
        }
      }

      const count = await prisma.job.count();
      const baseSlug = slugifyJobTitle(title);
      const slugCollision = await prisma.job.findUnique({ where: { slug: baseSlug } });
      const slug = slugCollision ? slugifyJobTitle(title, `${count + 1}-${Date.now().toString(36).slice(-3)}`) : baseSlug;

      const created = await prisma.job.create({
        data: {
          code: `JOB-2026-${String(count + 1).padStart(3, '0')}`,
          slug,
          title,
          departmentId,
          locationId,
          levelId,
          employmentType: body.employmentType || requisition?.employmentType || 'ONSITE',
          requisitionId: requisition?.id ?? null,
          status: initialStatus,
          headcount: Number(body.headcount ?? requisition?.headcount ?? 1),
          salaryMin: body.salaryMin !== undefined ? body.salaryMin : (requisition?.minSalary ?? null),
          salaryMax: body.salaryMax !== undefined ? body.salaryMax : (requisition?.maxSalary ?? null),
          showSalary: body.showSalary ?? true,
          description: body.description ?? '',
          requirements: body.requirements ?? '',
          benefits: body.benefits ?? '',
          expiredDate: body.expiredDate ? new Date(body.expiredDate) : new Date(Date.now() + 30 * 86_400_000),
          openedAt: initialStatus === 'OPEN' ? new Date() : null,
          interviewRounds: Number(body.interviewRounds ?? 2),
          criteriaJson: body.criteria ? JSON.stringify(body.criteria) : '{}',
          screeningQuestionsJson: body.screeningQuestions ? JSON.stringify(body.screeningQuestions) : '[]',
          hmsAssignedJson: body.hiringTeam ? JSON.stringify(body.hiringTeam) : '[]',
          referralBonus: body.referralBonus !== undefined ? body.referralBonus : 5_000_000,
          isHot: Boolean(body.isHot),
          createdById: user.id,
        },
        include: {
          department: true,
          location: true,
          level: true,
          requisition: { select: { id: true, code: true, status: true, minSalary: true, maxSalary: true } },
          _count: { select: { applications: true } },
        },
      });

      await writeAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: 'CREATE',
        entityType: 'Job',
        entityId: created.id,
        ipAddress: request.ip,
        details: { code: created.code, slug: created.slug, title: created.title, status: created.status },
      });

      return reply.status(201).send(serializeJob(created));
    },
  );

  // 4. PATCH /api/jobs/:id
  app.patch(
    '/api/jobs/:id',
    { preHandler: [requireRole('ADMIN', 'RECRUITER', 'HIRING_MANAGER')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const body = (request.body ?? {}) as Record<string, unknown>;

      const existing = await prisma.job.findUnique({ where: { id } });
      if (!existing) {
        return reply.status(404).send({ message: 'Không tìm thấy tin tuyển dụng.', code: 'NOT_FOUND' });
      }

      if (isDepartmentScoped(request.user.role) && request.user.departmentId && existing.departmentId !== request.user.departmentId) {
        return reply.status(403).send({ message: 'Bạn không có quyền chỉnh sửa tin của phòng ban khác.', code: 'FORBIDDEN' });
      }

      // Bump JD version if description or requirements change
      const jdChanged =
        (body.description !== undefined && body.description !== existing.description) ||
        (body.requirements !== undefined && body.requirements !== existing.requirements);
      const nextJdVersion = jdChanged
        ? `1.${Number(existing.jdVersion.split('.')[1] || 0) + 1}`
        : (body.jdVersion as string | undefined) ?? existing.jdVersion;

      const updated = await prisma.job.update({
        where: { id },
        data: {
          ...(body.title !== undefined ? { title: String(body.title).trim() } : {}),
          ...(body.departmentId !== undefined ? { departmentId: String(body.departmentId) } : {}),
          ...(body.locationId !== undefined ? { locationId: String(body.locationId) } : {}),
          ...(body.levelId !== undefined ? { levelId: String(body.levelId) } : {}),
          ...(body.employmentType !== undefined ? { employmentType: String(body.employmentType) } : {}),
          ...(body.requisitionId !== undefined ? { requisitionId: (body.requisitionId as string | null) || null } : {}),
          ...(body.headcount !== undefined ? { headcount: Number(body.headcount) } : {}),
          ...(body.salaryMin !== undefined ? { salaryMin: body.salaryMin === null ? null : Number(body.salaryMin) } : {}),
          ...(body.salaryMax !== undefined ? { salaryMax: body.salaryMax === null ? null : Number(body.salaryMax) } : {}),
          ...(body.showSalary !== undefined ? { showSalary: Boolean(body.showSalary) } : {}),
          ...(body.description !== undefined ? { description: String(body.description) } : {}),
          ...(body.requirements !== undefined ? { requirements: String(body.requirements) } : {}),
          ...(body.benefits !== undefined ? { benefits: String(body.benefits) } : {}),
          ...(body.expiredDate !== undefined ? { expiredDate: new Date(String(body.expiredDate)) } : {}),
          ...(body.interviewRounds !== undefined ? { interviewRounds: Number(body.interviewRounds) } : {}),
          ...(body.criteria !== undefined ? { criteriaJson: JSON.stringify(body.criteria) } : {}),
          ...(body.screeningQuestions !== undefined ? { screeningQuestionsJson: JSON.stringify(body.screeningQuestions) } : {}),
          ...(body.hiringTeam !== undefined ? { hmsAssignedJson: JSON.stringify(body.hiringTeam) } : {}),
          ...(body.hmsAssigned !== undefined ? { hmsAssignedJson: JSON.stringify(body.hmsAssigned) } : {}),
          ...(body.referralBonus !== undefined ? { referralBonus: body.referralBonus === null ? null : Number(body.referralBonus) } : {}),
          ...(body.isHot !== undefined ? { isHot: Boolean(body.isHot) } : {}),
          jdVersion: nextJdVersion,
        },
        include: {
          department: true,
          location: true,
          level: true,
          requisition: { select: { id: true, code: true, status: true, minSalary: true, maxSalary: true } },
          _count: { select: { applications: true } },
        },
      });

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: 'UPDATE',
        entityType: 'Job',
        entityId: updated.id,
        ipAddress: request.ip,
        details: { title: updated.title, jdVersion: updated.jdVersion },
      });

      return reply.send(serializeJob(updated));
    },
  );

  // 5. POST /api/jobs/:id/status (enforces BR-01 Requisition APPROVED before OPEN)
  app.post(
    '/api/jobs/:id/status',
    { preHandler: [requireRole('ADMIN', 'RECRUITER', 'HIRING_MANAGER')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const body = (request.body ?? {}) as { status?: string };
      const nextStatus = body.status;

      if (!nextStatus || !['OPEN', 'PAUSED', 'CLOSED', 'DRAFT', 'APPROVED'].includes(nextStatus)) {
        return reply.status(400).send({ message: 'Trạng thái tin tuyển dụng không hợp lệ.', code: 'VALIDATION_ERROR' });
      }

      const existing = await prisma.job.findUnique({
        where: { id },
        include: { requisition: true },
      });
      if (!existing) {
        return reply.status(404).send({ message: 'Không tìm thấy tin tuyển dụng.', code: 'NOT_FOUND' });
      }

      // BR-01: Must have an APPROVED JobRequisition before opening a Job
      if (nextStatus === 'OPEN') {
        if (!existing.requisitionId || !existing.requisition || existing.requisition.status !== 'APPROVED') {
          return reply.status(400).send({
            message:
              'Vi phạm quy tắc nghiệp vụ (BR-01): Tin tuyển dụng chỉ được phép mở (OPEN) khi gắn với một Đề xuất tuyển dụng (Job Requisition) đã được phê duyệt (APPROVED).',
            code: 'REQUISITION_NOT_APPROVED',
          });
        }
      }

      const updated = await prisma.job.update({
        where: { id },
        data: {
          status: nextStatus,
          ...(nextStatus === 'OPEN' && !existing.openedAt ? { openedAt: new Date() } : {}),
          ...(nextStatus === 'CLOSED' ? { closedAt: new Date() } : {}),
        },
        include: {
          department: true,
          location: true,
          level: true,
          requisition: { select: { id: true, code: true, status: true, minSalary: true, maxSalary: true } },
          _count: { select: { applications: true } },
        },
      });

      // Ensure CAREER_PORTAL multiposting record is created/synced when opened
      if (nextStatus === 'OPEN') {
        await prisma.multipostingRecord.upsert({
          where: { jobId_channel: { jobId: updated.id, channel: 'CAREER_PORTAL' } },
          create: {
            jobId: updated.id,
            channel: 'CAREER_PORTAL',
            status: 'PUBLISHED',
            utmSource: 'career_portal',
            externalUrl: `http://localhost:3000/jobs/${updated.slug}?utm_source=career_portal`,
          },
          update: {
            status: 'PUBLISHED',
            externalUrl: `http://localhost:3000/jobs/${updated.slug}?utm_source=career_portal`,
          },
        });
      }

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: nextStatus === 'OPEN' ? 'PUBLISH' : 'STATUS_CHANGE',
        entityType: 'Job',
        entityId: updated.id,
        ipAddress: request.ip,
        details: { fromStatus: existing.status, toStatus: nextStatus, slug: updated.slug },
      });

      return reply.send(serializeJob(updated));
    },
  );

  // 6. POST /api/jobs/:id/clone
  app.post(
    '/api/jobs/:id/clone',
    { preHandler: [requireRole('ADMIN', 'RECRUITER', 'HIRING_MANAGER')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const existing = await prisma.job.findUnique({ where: { id } });
      if (!existing) {
        return reply.status(404).send({ message: 'Không tìm thấy tin tuyển dụng cần nhân bản.', code: 'NOT_FOUND' });
      }

      const count = await prisma.job.count();
      const suffix = `copy-${count + 1}-${Date.now().toString(36).slice(-4)}`;
      const cloned = await prisma.job.create({
        data: {
          code: `JOB-2026-${String(count + 1).padStart(3, '0')}`,
          slug: slugifyJobTitle(existing.title, suffix),
          title: `${existing.title} (Bản sao)`,
          departmentId: existing.departmentId,
          locationId: existing.locationId,
          levelId: existing.levelId,
          employmentType: existing.employmentType,
          requisitionId: existing.requisitionId,
          description: existing.description,
          requirements: existing.requirements,
          benefits: existing.benefits,
          status: 'DRAFT',
          headcount: existing.headcount,
          salaryMin: existing.salaryMin,
          salaryMax: existing.salaryMax,
          showSalary: existing.showSalary,
          expiredDate: new Date(Date.now() + 30 * 86_400_000),
          jdVersion: '1.0',
          interviewRounds: existing.interviewRounds,
          criteriaJson: existing.criteriaJson,
          screeningQuestionsJson: existing.screeningQuestionsJson,
          hmsAssignedJson: existing.hmsAssignedJson,
          referralBonus: existing.referralBonus,
          isHot: false,
          createdById: request.user.id,
        },
        include: {
          department: true,
          location: true,
          level: true,
          requisition: { select: { id: true, code: true, status: true, minSalary: true, maxSalary: true } },
          _count: { select: { applications: true } },
        },
      });

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: 'CREATE',
        entityType: 'Job',
        entityId: cloned.id,
        ipAddress: request.ip,
        details: { clonedFrom: existing.id, slug: cloned.slug, title: cloned.title },
      });

      return reply.status(201).send(serializeJob(cloned));
    },
  );

  // 7. DELETE /api/jobs/:id — Only allowed for DRAFT/CLOSED jobs with 0 applications
  app.delete(
    '/api/jobs/:id',
    { preHandler: [requireRole('ADMIN', 'RECRUITER')] },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const existing = await prisma.job.findUnique({
        where: { id },
        include: { _count: { select: { applications: true } } },
      });

      if (!existing) {
        return reply.status(404).send({ message: 'Không tìm thấy tin tuyển dụng.', code: 'NOT_FOUND' });
      }

      if (!['DRAFT', 'CLOSED'].includes(existing.status)) {
        return reply.status(400).send({
          code: 'JOB_STATUS_NOT_DELETABLE',
          message: 'Chỉ có thể xóa tin tuyển dụng ở trạng thái Nháp hoặc Đã đóng. Vui lòng đóng tin trước khi xóa.',
        });
      }

      if (existing._count.applications > 0) {
        return reply.status(400).send({
          code: 'JOB_HAS_APPLICATIONS',
          message: `Tin tuyển dụng đã có ${existing._count.applications} hồ sơ ứng tuyển nên không thể xóa hẳn để bảo toàn lịch sử. Vui lòng giữ ở trạng thái Đã đóng.`,
        });
      }

      await prisma.job.delete({ where: { id } });

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: 'DELETE',
        entityType: 'Job',
        entityId: id,
        ipAddress: request.ip,
        details: { title: existing.title, slug: existing.slug, status: existing.status },
      });

      return reply.status(204).send();
    },
  );
}
