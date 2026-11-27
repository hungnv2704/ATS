import '@fastify/jwt';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Role } from '@talentvision/types';
import { prisma } from './prisma.js';
import { writeAuditLog } from './audit.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  departmentId: string | null;
  departmentName?: string | null;
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: {
      sub: string;
      email: string;
      name?: string;
      role: Role;
      departmentId: string | null;
    };
    user: AuthenticatedUser;
  }
}

export async function requireAuth(request: FastifyRequest, reply: FastifyReply) {
  try {
    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      await writeAuditLog({
        action: 'SECURITY_ALERT',
        entityType: 'AUTH',
        ipAddress: request.ip,
        details: { reason: 'MISSING_TOKEN', url: request.url, method: request.method },
      });
      return reply.status(401).send({
        message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.',
        code: 'UNAUTHORIZED',
      });
    }

    const decoded = await request.jwtVerify<{
      sub: string;
      email: string;
      name?: string;
      role: Role;
      departmentId: string | null;
    }>();

    const dbUser = await prisma.user.findUnique({
      where: { id: decoded.sub },
      include: { department: true },
    });

    if (!dbUser || !dbUser.isActive) {
      await writeAuditLog({
        actorId: decoded.sub,
        actorEmail: decoded.email,
        action: 'SECURITY_ALERT',
        entityType: 'AUTH',
        ipAddress: request.ip,
        details: { reason: 'USER_INACTIVE_OR_DELETED', url: request.url },
      });
      return reply.status(401).send({
        message: 'Tài khoản đã bị vô hiệu hóa hoặc không tồn tại.',
        code: 'UNAUTHORIZED',
      });
    }

    request.user = {
      id: dbUser.id,
      email: dbUser.email,
      name: dbUser.name,
      role: dbUser.role as Role,
      departmentId: dbUser.departmentId,
      departmentName: dbUser.department?.name ?? null,
    };
  } catch {
    await writeAuditLog({
      action: 'SECURITY_ALERT',
      entityType: 'AUTH',
      ipAddress: request.ip,
      details: { reason: 'INVALID_JWT', url: request.url, method: request.method },
    });
    return reply.status(401).send({
      message: 'Token xác thực không hợp lệ hoặc đã hết hạn.',
      code: 'UNAUTHORIZED',
    });
  }
}

export function requireRole(...allowedRoles: string[]) {
  return async function rolePreHandler(request: FastifyRequest, reply: FastifyReply) {
    if (!request.user || !request.user.id) {
      await requireAuth(request, reply);
      if (reply.sent) return;
    }

    const user = request.user;
    if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
      await writeAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: 'SECURITY_ALERT',
        entityType: 'RBAC',
        ipAddress: request.ip,
        details: {
          reason: 'FORBIDDEN_ROLE',
          userRole: user.role,
          requiredRoles: allowedRoles,
          url: request.url,
          method: request.method,
        },
      });
      return reply.status(403).send({
        message: 'Bạn không có quyền truy cập chức năng hoặc dữ liệu này (BR-01).',
        code: 'FORBIDDEN',
      });
    }
  };
}
