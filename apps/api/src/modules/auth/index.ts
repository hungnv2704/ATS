import type { FastifyInstance } from 'fastify';
import bcrypt from 'bcryptjs';
import { loginSchema, type Role } from '@talentvision/types';
import { prisma } from '../../core/prisma.js';
import { requireAuth } from '../../core/auth.js';
import { writeAuditLog } from '../../core/audit.js';

export async function registerAuthRoutes(app: FastifyInstance) {
  app.post('/api/auth/login', async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        message: parsed.error.issues[0]?.message || 'Thông tin đăng nhập không hợp lệ.',
        code: 'VALIDATION_ERROR',
      });
    }

    const { email, password } = parsed.data;
    const user = await prisma.user.findUnique({
      where: { email },
      include: { department: true },
    });

    if (!user || !user.isActive) {
      await writeAuditLog({
        actorEmail: email,
        action: 'LOGIN_FAILED',
        entityType: 'User',
        ipAddress: request.ip,
        details: { email, reason: !user ? 'NOT_FOUND' : 'INACTIVE' },
      });
      return reply.status(401).send({
        message: 'Email hoặc mật khẩu không chính xác, hoặc tài khoản đã bị vô hiệu hóa.',
        code: 'UNAUTHORIZED',
      });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      await writeAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: 'LOGIN_FAILED',
        entityType: 'User',
        entityId: user.id,
        ipAddress: request.ip,
        details: { email, reason: 'WRONG_PASSWORD' },
      });
      return reply.status(401).send({
        message: 'Email hoặc mật khẩu không chính xác.',
        code: 'UNAUTHORIZED',
      });
    }

    const token = app.jwt.sign(
      {
        sub: user.id,
        email: user.email,
        name: user.name,
        role: user.role as Role,
        departmentId: user.departmentId,
      },
      { expiresIn: '7d' },
    );

    await writeAuditLog({
      actorId: user.id,
      actorEmail: user.email,
      action: 'LOGIN',
      entityType: 'User',
      entityId: user.id,
      ipAddress: request.ip,
      details: { role: user.role },
    });

    return reply.send({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        departmentId: user.departmentId,
        departmentName: user.department?.name ?? null,
        title: user.title,
        employeeCode: user.employeeCode,
      },
    });
  });

  app.get('/api/auth/me', { preHandler: [requireAuth] }, async (request) => {
    const u = await prisma.user.findUnique({
      where: { id: request.user.id },
      include: { department: true },
    });
    if (!u) {
      return request.user;
    }
    return {
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      departmentId: u.departmentId,
      departmentName: u.department?.name ?? null,
      title: u.title,
      employeeCode: u.employeeCode,
      user: {
        id: u.id,
        email: u.email,
        name: u.name,
        role: u.role,
        departmentId: u.departmentId,
        departmentName: u.department?.name ?? null,
      },
    };
  });
}
