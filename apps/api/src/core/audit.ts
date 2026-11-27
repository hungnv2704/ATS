import { prisma } from './prisma.js';

export interface WriteAuditLogInput {
  actorId?: string | null;
  actorEmail?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  ipAddress?: string | null;
  details?: Record<string, unknown> | null;
}

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordHash',
  'token',
  'secretToken',
  'verificationToken',
  'otp',
  'otpCode',
  'cccdNumber',
  'idNumber',
  'bankAccount',
  'taxCode',
  'encryptedIdentityJson',
]);

function maskValue(key: string, val: unknown): unknown {
  if (val === null || val === undefined) return val;
  if (typeof val === 'string') {
    if (key === 'cccdNumber' || key === 'idNumber' || key === 'bankAccount' || key === 'taxCode') {
      return val.length > 4 ? `${'*'.repeat(val.length - 4)}${val.slice(-4)}` : '****';
    }
    return '[REDACTED]';
  }
  return '[REDACTED]';
}

function sanitizeDetails(input: unknown): unknown {
  if (input === null || input === undefined) return {};
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeDetails(item));
  }
  if (typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(k)) {
        out[k] = maskValue(k, v);
      } else if (typeof v === 'object' && v !== null) {
        out[k] = sanitizeDetails(v);
      } else {
        out[k] = v;
      }
    }
    return out;
  }
  return input;
}

/**
 * NFR-06 & BR-02: Append-only audit log writer.
 * Masks/redacts raw CCCD, bankAccount, tokens, passwords before persisting.
 */
export async function writeAuditLog(input: WriteAuditLogInput) {
  try {
    const safeDetails = sanitizeDetails(input.details ?? {});
    return await prisma.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        actorEmail: input.actorEmail ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        ipAddress: input.ipAddress ?? null,
        detailsJson: JSON.stringify(safeDetails),
      },
    });
  } catch (err) {
    // Never crash business flow if audit write encounters transient issue, but log to stderr
    console.error('[AuditLog] Failed to write audit entry:', err);
    return null;
  }
}
