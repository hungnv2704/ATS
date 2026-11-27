import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import bcrypt from 'bcryptjs';
import {
  DEMO_PASSWORD,
  ROLES,
  SYSTEM_CONFIG_DEFAULTS,
  safeJsonParse,
  type MasterDataType,
} from '@talentvision/types';
import { prisma } from '../../core/prisma.js';
import { requireAuth, requireRole } from '../../core/auth.js';
import { writeAuditLog } from '../../core/audit.js';
import { resetSampleData } from '../../../prisma/seed.js';

function slugifyCode(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40) || `CODE_${Date.now().toString(36).toUpperCase()}`;
}

export async function registerAdminRoutes(app: FastifyInstance) {
  // 1. Users list (accessible to authenticated users so Recruiter/HM can pick interviewers)
  app.get('/api/users', { preHandler: [requireAuth] }, async (request) => {
    const query = request.query as { role?: string; departmentId?: string; isActive?: string };
    const roleFilter = query.role
      ? query.role
          .split(/[|,]/)
          .map((s) => s.trim())
          .filter(Boolean)
      : undefined;

    const users = await prisma.user.findMany({
      where: {
        ...(roleFilter && roleFilter.length > 0 ? { role: { in: roleFilter } } : {}),
        ...(query.departmentId ? { departmentId: query.departmentId } : {}),
        ...(query.isActive !== undefined ? { isActive: query.isActive === 'true' } : {}),
      },
      include: { department: true },
      orderBy: { createdAt: 'asc' },
    });

    return users.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      employeeCode: u.employeeCode,
      title: u.title,
      departmentId: u.departmentId,
      departmentName: u.department?.name ?? null,
      department: u.department ? { id: u.department.id, code: u.department.code, name: u.department.name } : null,
      isActive: u.isActive,
      createdAt: u.createdAt.toISOString(),
    }));
  });

  // 2. Create User (ADMIN only)
  app.post('/api/users', { preHandler: [requireRole('ADMIN')] }, async (request, reply) => {
    const body = (request.body ?? {}) as {
      name?: string;
      email?: string;
      role?: string;
      departmentId?: string | null;
      title?: string;
      employeeCode?: string;
      password?: string;
    };

    const name = body.name?.trim();
    const email = body.email?.trim().toLowerCase();
    const role = (body.role?.trim() || 'RECRUITER') as (typeof ROLES)[number];

    if (!name || !email || !email.includes('@')) {
      return reply.status(400).send({ message: 'Vui lòng nhập đầy đủ Họ tên và Email hợp lệ.', code: 'VALIDATION_ERROR' });
    }
    if (!ROLES.includes(role)) {
      return reply.status(400).send({ message: 'Vai trò không hợp lệ.', code: 'VALIDATION_ERROR' });
    }

    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) {
      return reply.status(409).send({ message: 'Email này đã tồn tại trong hệ thống.', code: 'CONFLICT' });
    }

    const passwordHash = await bcrypt.hash(body.password || DEMO_PASSWORD, 10);
    const created = await prisma.user.create({
      data: {
        name,
        email,
        role,
        departmentId: body.departmentId || null,
        title: body.title || null,
        employeeCode: body.employeeCode || `NV${Math.floor(10000 + Math.random() * 90000)}`,
        passwordHash,
        isActive: true,
      },
      include: { department: true },
    });

    await writeAuditLog({
      actorId: request.user.id,
      actorEmail: request.user.email,
      action: 'CREATE',
      entityType: 'User',
      entityId: created.id,
      ipAddress: request.ip,
      details: { email: created.email, role: created.role, departmentId: created.departmentId },
    });

    return reply.status(201).send({
      id: created.id,
      email: created.email,
      name: created.name,
      role: created.role,
      employeeCode: created.employeeCode,
      title: created.title,
      departmentId: created.departmentId,
      departmentName: created.department?.name ?? null,
      department: created.department ? { id: created.department.id, code: created.department.code, name: created.department.name } : null,
      isActive: created.isActive,
      createdAt: created.createdAt.toISOString(),
    });
  });

  // 3. Update User (ADMIN only)
  app.patch('/api/users/:id', { preHandler: [requireRole('ADMIN')] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = (request.body ?? {}) as {
      name?: string;
      role?: string;
      departmentId?: string | null;
      title?: string;
      isActive?: boolean;
    };

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) {
      return reply.status(404).send({ message: 'Không tìm thấy người dùng.', code: 'NOT_FOUND' });
    }

    if (body.role && !ROLES.includes(body.role as (typeof ROLES)[number])) {
      return reply.status(400).send({ message: 'Vai trò không hợp lệ.', code: 'VALIDATION_ERROR' });
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(body.name !== undefined ? { name: body.name.trim() } : {}),
        ...(body.role !== undefined ? { role: body.role } : {}),
        ...(body.departmentId !== undefined ? { departmentId: body.departmentId || null } : {}),
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
      },
      include: { department: true },
    });

    await writeAuditLog({
      actorId: request.user.id,
      actorEmail: request.user.email,
      action: 'UPDATE',
      entityType: 'User',
      entityId: updated.id,
      ipAddress: request.ip,
      details: {
        before: { role: existing.role, isActive: existing.isActive, departmentId: existing.departmentId },
        after: { role: updated.role, isActive: updated.isActive, departmentId: updated.departmentId },
      },
    });

    return reply.send({
      id: updated.id,
      email: updated.email,
      name: updated.name,
      role: updated.role,
      employeeCode: updated.employeeCode,
      title: updated.title,
      departmentId: updated.departmentId,
      departmentName: updated.department?.name ?? null,
      department: updated.department ? { id: updated.department.id, code: updated.department.code, name: updated.department.name } : null,
      isActive: updated.isActive,
      createdAt: updated.createdAt.toISOString(),
    });
  });

  // 4. System Config GET / PUT
  app.get('/api/config', { preHandler: [requireAuth] }, async () => {
    const rows = await prisma.systemConfig.findMany();
    const map: Record<string, unknown> = { ...SYSTEM_CONFIG_DEFAULTS };
    for (const r of rows) {
      map[r.key] = safeJsonParse(r.valueJson, r.valueJson);
    }

    return {
      ...map,
      screeningSlaDays: Number(map.screeningSlaDays ?? map.SLA_SCREENING_DAYS ?? 3),
      interviewSlaDays: Number(map.interviewSlaDays ?? map.SLA_INTERVIEW_DAYS ?? 5),
      feedbackSlaHours: Number(map.feedbackSlaHours ?? 24),
      offerExpiryDays: Number(map.offerExpiryDays ?? map.OFFER_EXPIRY_BUSINESS_DAYS ?? 3),
      approvalLevels: Number(map.approvalLevels ?? map.REQUISITION_APPROVAL_LEVELS ?? 2),
      SLA_NEW_DAYS: Number(map.SLA_NEW_DAYS ?? map.screeningSlaDays ?? 3),
      SLA_SCREENING_DAYS: Number(map.SLA_SCREENING_DAYS ?? map.screeningSlaDays ?? 3),
      SLA_INTERVIEW_DAYS: Number(map.SLA_INTERVIEW_DAYS ?? map.interviewSlaDays ?? 5),
      SLA_OFFER_DAYS: Number(map.SLA_OFFER_DAYS ?? map.offerExpiryDays ?? 3),
      REQUISITION_APPROVAL_LEVELS: Number(map.REQUISITION_APPROVAL_LEVELS ?? map.approvalLevels ?? 2),
      OFFER_EXPIRY_BUSINESS_DAYS: Number(map.OFFER_EXPIRY_BUSINESS_DAYS ?? map.offerExpiryDays ?? 3),
      values: map,
    };
  });

  app.put('/api/config', { preHandler: [requireRole('ADMIN', 'RECRUITER')] }, async (request) => {
    const rawBody = (request.body ?? {}) as Record<string, unknown>;
    const updates: Record<string, unknown> =
      rawBody.values && typeof rawBody.values === 'object'
        ? (rawBody.values as Record<string, unknown>)
        : rawBody;

    // Synchronize camelCase dashboard keys and UPPER_SNAKE_CASE keys
    const synced: Record<string, unknown> = { ...updates };
    if (updates.screeningSlaDays !== undefined) {
      synced.SLA_SCREENING_DAYS = Number(updates.screeningSlaDays);
      synced.SLA_NEW_DAYS = Number(updates.screeningSlaDays);
    }
    if (updates.SLA_SCREENING_DAYS !== undefined && updates.screeningSlaDays === undefined) {
      synced.screeningSlaDays = Number(updates.SLA_SCREENING_DAYS);
    }
    if (updates.interviewSlaDays !== undefined) {
      synced.SLA_INTERVIEW_DAYS = Number(updates.interviewSlaDays);
    }
    if (updates.offerExpiryDays !== undefined) {
      synced.OFFER_EXPIRY_BUSINESS_DAYS = Number(updates.offerExpiryDays);
      synced.SLA_OFFER_DAYS = Number(updates.offerExpiryDays);
    }
    if (updates.approvalLevels !== undefined) {
      synced.REQUISITION_APPROVAL_LEVELS = Number(updates.approvalLevels);
    }

    for (const [key, val] of Object.entries(synced)) {
      if (key === 'values') continue;
      await prisma.systemConfig.upsert({
        where: { key },
        create: {
          key,
          valueJson: JSON.stringify(val),
          updatedById: request.user.id,
        },
        update: {
          valueJson: JSON.stringify(val),
          updatedById: request.user.id,
        },
      });
    }

    await writeAuditLog({
      actorId: request.user.id,
      actorEmail: request.user.email,
      action: 'UPDATE',
      entityType: 'SystemConfig',
      ipAddress: request.ip,
      details: synced,
    });

    const rows = await prisma.systemConfig.findMany();
    const map: Record<string, unknown> = { ...SYSTEM_CONFIG_DEFAULTS };
    for (const r of rows) {
      map[r.key] = safeJsonParse(r.valueJson, r.valueJson);
    }

    return {
      ...map,
      screeningSlaDays: Number(map.screeningSlaDays ?? map.SLA_SCREENING_DAYS ?? 3),
      interviewSlaDays: Number(map.interviewSlaDays ?? map.SLA_INTERVIEW_DAYS ?? 5),
      feedbackSlaHours: Number(map.feedbackSlaHours ?? 24),
      offerExpiryDays: Number(map.offerExpiryDays ?? map.OFFER_EXPIRY_BUSINESS_DAYS ?? 3),
      approvalLevels: Number(map.approvalLevels ?? map.REQUISITION_APPROVAL_LEVELS ?? 2),
      values: map,
    };
  });

  // 5. Email Templates GET / PUT
  app.get('/api/email-templates', { preHandler: [requireAuth] }, async () => {
    const list = await prisma.emailTemplate.findMany({ orderBy: { key: 'asc' } });
    return list.map((t) => ({
      id: t.id,
      key: t.key,
      name: t.name,
      subjectVi: t.subjectVi,
      bodyVi: t.bodyVi,
      subjectEn: t.subjectEn,
      bodyEn: t.bodyEn,
      variables: safeJsonParse<string[]>(t.variablesJson, []),
      isActive: t.isActive,
      version: t.version,
      updatedAt: t.updatedAt.toISOString(),
    }));
  });

  app.put('/api/email-templates/:id', { preHandler: [requireRole('ADMIN', 'RECRUITER')] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = (request.body ?? {}) as {
      name?: string;
      subjectVi?: string;
      bodyVi?: string;
      subjectEn?: string;
      bodyEn?: string;
      isActive?: boolean;
    };

    const existing =
      (await prisma.emailTemplate.findUnique({ where: { id } })) ??
      (await prisma.emailTemplate.findUnique({ where: { key: id } }));

    if (!existing) {
      return reply.status(404).send({ message: 'Không tìm thấy mẫu email.', code: 'NOT_FOUND' });
    }

    const updated = await prisma.emailTemplate.update({
      where: { id: existing.id },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.subjectVi !== undefined ? { subjectVi: body.subjectVi } : {}),
        ...(body.bodyVi !== undefined ? { bodyVi: body.bodyVi } : {}),
        ...(body.subjectEn !== undefined ? { subjectEn: body.subjectEn } : {}),
        ...(body.bodyEn !== undefined ? { bodyEn: body.bodyEn } : {}),
        ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
        version: { increment: 1 },
      },
    });

    await writeAuditLog({
      actorId: request.user.id,
      actorEmail: request.user.email,
      action: 'UPDATE',
      entityType: 'EmailTemplate',
      entityId: updated.id,
      ipAddress: request.ip,
      details: { key: updated.key, version: updated.version },
    });

    return reply.send({
      id: updated.id,
      key: updated.key,
      name: updated.name,
      subjectVi: updated.subjectVi,
      bodyVi: updated.bodyVi,
      subjectEn: updated.subjectEn,
      bodyEn: updated.bodyEn,
      variables: safeJsonParse<string[]>(updated.variablesJson, []),
      isActive: updated.isActive,
      version: updated.version,
      updatedAt: updated.updatedAt.toISOString(),
    });
  });

  // 6. Audit Logs GET (append-only reader)
  app.get('/api/audit-logs', { preHandler: [requireRole('ADMIN', 'LEADERSHIP', 'RECRUITER')] }, async (request) => {
    const query = request.query as {
      page?: string;
      pageSize?: string;
      entityType?: string;
      action?: string;
      actorId?: string;
      q?: string;
    };

    const page = Math.max(1, Number(query.page || 1));
    const pageSize = Math.min(100, Math.max(1, Number(query.pageSize || 30)));
    const q = query.q?.trim();

    const where = {
      ...(query.entityType ? { entityType: query.entityType } : {}),
      ...(query.action ? { action: query.action } : {}),
      ...(query.actorId ? { actorId: query.actorId } : {}),
      ...(q
        ? {
            OR: [
              { actorEmail: { contains: q } },
              { action: { contains: q } },
              { entityType: { contains: q } },
              { entityId: { contains: q } },
              { detailsJson: { contains: q } },
            ],
          }
        : {}),
    };

    const [total, rows] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        include: { actor: { select: { id: true, name: true, email: true, role: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    const items = rows.map((r) => ({
      id: r.id,
      actorId: r.actorId,
      actorEmail: r.actorEmail ?? r.actor?.email ?? 'system',
      actorName: r.actor?.name ?? r.actorEmail ?? 'Hệ thống',
      actorRole: r.actor?.role ?? null,
      action: r.action,
      entityType: r.entityType,
      entityId: r.entityId,
      ipAddress: r.ipAddress,
      details: safeJsonParse<Record<string, unknown>>(r.detailsJson, {}),
      createdAt: r.createdAt.toISOString(),
    }));

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  });

  // 7. 1-Click Reset Sample Data (NFR-L2)
  app.post('/api/admin/reset-sample-data', { preHandler: [requireRole('ADMIN', 'RECRUITER')] }, async (request, reply) => {
    const summary = await resetSampleData(prisma);
    await writeAuditLog({
      actorId: request.user.id,
      actorEmail: request.user.email,
      action: 'SAMPLE_DATA_RESET',
      entityType: 'SYSTEM',
      entityId: '1-click-reset',
      ipAddress: request.ip,
      details: { summary },
    });
    return reply.send({
      ok: true,
      message: 'Đã khôi phục toàn bộ dữ liệu mẫu chuẩn hóa thành công.',
      summary,
    });
  });

  // 8. Master Data CRUD: /api/master/:kind (departments|locations|levels|sources|rejection-reasons)
  app.get('/api/master/:kind', async (request, reply) => {
    const { kind } = request.params as { kind: MasterDataType };
    const query = request.query as { activeOnly?: string };
    const where = query.activeOnly === 'true' ? { isActive: true } : {};

    switch (kind) {
      case 'departments':
        return prisma.department.findMany({ where, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
      case 'locations':
        return prisma.location.findMany({ where, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
      case 'levels':
        return prisma.jobLevel.findMany({ where, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
      case 'sources':
        return prisma.candidateSource.findMany({ where, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
      case 'rejection-reasons':
        return prisma.rejectionReason.findMany({ where, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
      default:
        return reply.status(400).send({ message: `Danh mục không hợp lệ: ${kind}`, code: 'VALIDATION_ERROR' });
    }
  });

  app.post('/api/master/:kind', { preHandler: [requireRole('ADMIN', 'RECRUITER')] }, async (request, reply) => {
    const { kind } = request.params as { kind: MasterDataType };
    const body = (request.body ?? {}) as {
      code?: string;
      name?: string;
      nameEn?: string | null;
      isActive?: boolean;
      sortOrder?: number;
    };

    const name = body.name?.trim();
    if (!name) {
      return reply.status(400).send({ message: 'Vui lòng nhập tên danh mục.', code: 'VALIDATION_ERROR' });
    }
    const code = body.code?.trim().toUpperCase() || slugifyCode(name);
    const data = {
      code,
      name,
      nameEn: body.nameEn?.trim() || null,
      isActive: body.isActive ?? true,
      sortOrder: Number(body.sortOrder ?? 10),
    };

    try {
      let created: unknown;
      switch (kind) {
        case 'departments':
          created = await prisma.department.create({ data });
          break;
        case 'locations':
          created = await prisma.location.create({ data });
          break;
        case 'levels':
          created = await prisma.jobLevel.create({ data });
          break;
        case 'sources':
          created = await prisma.candidateSource.create({ data });
          break;
        case 'rejection-reasons':
          created = await prisma.rejectionReason.create({ data });
          break;
        default:
          return reply.status(400).send({ message: `Danh mục không hợp lệ: ${kind}`, code: 'VALIDATION_ERROR' });
      }

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: 'CREATE',
        entityType: `MasterData:${kind}`,
        entityId: (created as { id: string }).id,
        ipAddress: request.ip,
        details: data,
      });

      return reply.status(201).send(created);
    } catch {
      return reply.status(409).send({ message: 'Mã hoặc tên danh mục đã tồn tại.', code: 'CONFLICT' });
    }
  });

  const handlePatchMaster = async (
    kind: MasterDataType,
    id: string,
    body: { code?: string; name?: string; nameEn?: string | null; isActive?: boolean; sortOrder?: number },
    request: FastifyRequest,
    reply: FastifyReply,
  ) => {
    const updateData = {
      ...(body.code !== undefined ? { code: body.code.trim().toUpperCase() } : {}),
      ...(body.name !== undefined ? { name: body.name.trim() } : {}),
      ...(body.nameEn !== undefined ? { nameEn: body.nameEn } : {}),
      ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
      ...(body.sortOrder !== undefined ? { sortOrder: Number(body.sortOrder) } : {}),
    };

    try {
      let updated: unknown;
      switch (kind) {
        case 'departments':
          updated = await prisma.department.update({ where: { id }, data: updateData });
          break;
        case 'locations':
          updated = await prisma.location.update({ where: { id }, data: updateData });
          break;
        case 'levels':
          updated = await prisma.jobLevel.update({ where: { id }, data: updateData });
          break;
        case 'sources':
          updated = await prisma.candidateSource.update({ where: { id }, data: updateData });
          break;
        case 'rejection-reasons':
          updated = await prisma.rejectionReason.update({ where: { id }, data: updateData });
          break;
        default:
          return reply.status(400).send({ message: `Danh mục không hợp lệ: ${kind}`, code: 'VALIDATION_ERROR' });
      }

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: 'UPDATE',
        entityType: `MasterData:${kind}`,
        entityId: id,
        ipAddress: request.ip,
        details: updateData,
      });

      return reply.send(updated);
    } catch {
      return reply.status(404).send({ message: 'Không tìm thấy mục dữ liệu cần cập nhật.', code: 'NOT_FOUND' });
    }
  };

  app.patch('/api/master/:kind/:id', { preHandler: [requireRole('ADMIN', 'RECRUITER')] }, async (request, reply) => {
    const { kind, id } = request.params as { kind: MasterDataType; id: string };
    const body = (request.body ?? {}) as {
      code?: string;
      name?: string;
      nameEn?: string | null;
      isActive?: boolean;
      sortOrder?: number;
    };
    return handlePatchMaster(kind, id, body, request, reply);
  });

  app.patch('/api/master/:kind', { preHandler: [requireRole('ADMIN', 'RECRUITER')] }, async (request, reply) => {
    const { kind } = request.params as { kind: MasterDataType };
    const body = (request.body ?? {}) as {
      id?: string;
      code?: string;
      name?: string;
      nameEn?: string | null;
      isActive?: boolean;
      sortOrder?: number;
    };
    if (!body.id) {
      return reply.status(400).send({ message: 'Thiếu id danh mục cần cập nhật.', code: 'VALIDATION_ERROR' });
    }
    return handlePatchMaster(kind, body.id, body, request, reply);
  });
}
