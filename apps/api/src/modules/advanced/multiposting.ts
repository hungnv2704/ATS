import type { FastifyInstance } from 'fastify';
import {
  MULTIPOSTING_CHANNELS,
  buildUtmUrl,
  type MultipostingChannel,
} from '@talentvision/types';
import { prisma } from '../../core/prisma.js';
import { requireAuth, requireRole } from '../../core/auth.js';
import { writeAuditLog } from '../../core/audit.js';

const CHANNEL_COST_DEFAULT: Record<MultipostingChannel, number> = {
  CAREER_PORTAL: 0,
  TOPCV: 3_500_000,
  VIETNAMWORKS: 3_800_000,
  LINKEDIN: 4_200_000,
  FACEBOOK: 1_500_000,
};

export async function registerMultipostingRoutes(app: FastifyInstance) {
  /**
   * GET /api/jobs/:id/postings
   * Returns all 5 channels for the job with UTM links and status
   */
  app.get('/api/jobs/:id/postings', { preHandler: [requireAuth] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const job = await prisma.job.findUnique({
      where: { id },
      include: { multipostingRecords: true },
    });

    if (!job) {
      return reply.status(404).send({ message: 'Không tìm thấy tin tuyển dụng.', code: 'NOT_FOUND' });
    }

    const baseUrl = process.env.CAREER_PORTAL_URL || 'http://localhost:3000';
    const byChannel = new Map(job.multipostingRecords.map((r) => [r.channel, r]));

    return MULTIPOSTING_CHANNELS.map((channel) => {
      const existing = byChannel.get(channel);
      const utmSource = channel.toLowerCase();
      const defaultUrl = buildUtmUrl(baseUrl, job.slug, channel);
      if (existing) {
        return {
          id: existing.id,
          jobId: job.id,
          channel: existing.channel,
          status: existing.status,
          externalUrl: existing.externalUrl ?? defaultUrl,
          utmSource: existing.utmSource || utmSource,
          viewsCount: existing.viewsCount,
          estimatedCost: existing.estimatedCost,
          errorMessage: existing.errorMessage,
          publishedAt: existing.publishedAt?.toISOString() ?? null,
        };
      }
      return {
        id: `${job.id}-${channel}`,
        jobId: job.id,
        channel,
        status: channel === 'CAREER_PORTAL' && job.status === 'OPEN' ? 'PUBLISHED' : 'UNPUBLISHED',
        externalUrl: defaultUrl,
        utmSource,
        viewsCount: 0,
        estimatedCost: 0,
        errorMessage: null,
        publishedAt: null,
      };
    });
  });

  /**
   * PUT /api/jobs/:id/postings/:channel
   * Enable/disable or simulate failure on a posting channel
   */
  app.put(
    '/api/jobs/:id/postings/:channel',
    { preHandler: [requireAuth, requireRole('ADMIN', 'RECRUITER')] },
    async (request, reply) => {
      const { id, channel } = request.params as { id: string; channel: string };
      const upperChannel = channel.toUpperCase() as MultipostingChannel;
      if (!MULTIPOSTING_CHANNELS.includes(upperChannel)) {
        return reply.status(400).send({ message: 'Kênh đăng tuyển không hợp lệ.', code: 'VALIDATION_ERROR' });
      }

      const job = await prisma.job.findUnique({ where: { id } });
      if (!job) {
        return reply.status(404).send({ message: 'Không tìm thấy tin tuyển dụng.', code: 'NOT_FOUND' });
      }

      const body = (request.body ?? {}) as {
        enabled?: boolean;
        status?: 'PUBLISHED' | 'UNPUBLISHED' | 'FAILED';
        simulateFailure?: boolean;
      };

      const baseUrl = process.env.CAREER_PORTAL_URL || 'http://localhost:3000';
      const utmSource = upperChannel.toLowerCase();
      const externalUrl = buildUtmUrl(baseUrl, job.slug, upperChannel);

      let nextStatus: 'PUBLISHED' | 'UNPUBLISHED' | 'FAILED' = 'PUBLISHED';
      let errorMessage: string | null = null;

      if (body.simulateFailure || body.status === 'FAILED') {
        nextStatus = 'FAILED';
        errorMessage = `Kết nối cổng ${upperChannel} gián đoạn (Token hết hạn hoặc Gateway Timeout 504). Vui lòng bấm Thử lại.`;
      } else if (body.enabled === false || body.status === 'UNPUBLISHED') {
        nextStatus = 'UNPUBLISHED';
      } else {
        nextStatus = 'PUBLISHED';
      }

      const record = await prisma.multipostingRecord.upsert({
        where: {
          jobId_channel: {
            jobId: job.id,
            channel: upperChannel,
          },
        },
        update: {
          status: nextStatus,
          externalUrl: nextStatus === 'PUBLISHED' ? externalUrl : null,
          utmSource,
          errorMessage,
          publishedAt: nextStatus === 'PUBLISHED' ? new Date() : undefined,
          unpublishedAt: nextStatus === 'UNPUBLISHED' ? new Date() : null,
        },
        create: {
          jobId: job.id,
          channel: upperChannel,
          status: nextStatus,
          externalUrl: nextStatus === 'PUBLISHED' ? externalUrl : null,
          utmSource,
          viewsCount: nextStatus === 'PUBLISHED' ? 25 : 0,
          estimatedCost: nextStatus === 'PUBLISHED' ? CHANNEL_COST_DEFAULT[upperChannel] : 0,
          errorMessage,
          publishedAt: nextStatus === 'PUBLISHED' ? new Date() : null,
        },
      });

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: nextStatus === 'PUBLISHED' ? 'PUBLISH' : 'UPDATE',
        entityType: 'MultipostingRecord',
        entityId: record.id,
        ipAddress: request.ip,
        details: { jobId: job.id, channel: upperChannel, status: nextStatus },
      });

      return {
        id: record.id,
        jobId: record.jobId,
        channel: record.channel,
        status: record.status,
        externalUrl: record.externalUrl ?? externalUrl,
        utmSource: record.utmSource,
        viewsCount: record.viewsCount,
        estimatedCost: record.estimatedCost,
        errorMessage: record.errorMessage,
      };
    },
  );

  /**
   * POST /api/jobs/:id/postings/:channel/retry
   * Retries a failed channel posting and transitions it to PUBLISHED
   */
  app.post(
    '/api/jobs/:id/postings/:channel/retry',
    { preHandler: [requireAuth, requireRole('ADMIN', 'RECRUITER')] },
    async (request, reply) => {
      const { id, channel } = request.params as { id: string; channel: string };
      const upperChannel = channel.toUpperCase() as MultipostingChannel;
      if (!MULTIPOSTING_CHANNELS.includes(upperChannel)) {
        return reply.status(400).send({ message: 'Kênh đăng tuyển không hợp lệ.', code: 'VALIDATION_ERROR' });
      }

      const job = await prisma.job.findUnique({ where: { id } });
      if (!job) {
        return reply.status(404).send({ message: 'Không tìm thấy tin tuyển dụng.', code: 'NOT_FOUND' });
      }

      const baseUrl = process.env.CAREER_PORTAL_URL || 'http://localhost:3000';
      const utmSource = upperChannel.toLowerCase();
      const externalUrl = buildUtmUrl(baseUrl, job.slug, upperChannel);

      const record = await prisma.multipostingRecord.upsert({
        where: {
          jobId_channel: {
            jobId: job.id,
            channel: upperChannel,
          },
        },
        update: {
          status: 'PUBLISHED',
          externalUrl,
          utmSource,
          errorMessage: null,
          publishedAt: new Date(),
        },
        create: {
          jobId: job.id,
          channel: upperChannel,
          status: 'PUBLISHED',
          externalUrl,
          utmSource,
          viewsCount: 40,
          estimatedCost: CHANNEL_COST_DEFAULT[upperChannel],
          errorMessage: null,
          publishedAt: new Date(),
        },
      });

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: 'PUBLISH',
        entityType: 'MultipostingRecord',
        entityId: record.id,
        ipAddress: request.ip,
        details: { jobId: job.id, channel: upperChannel, action: 'RETRY_SUCCESS' },
      });

      return {
        id: record.id,
        jobId: record.jobId,
        channel: record.channel,
        status: record.status,
        externalUrl: record.externalUrl ?? externalUrl,
        utmSource: record.utmSource,
        viewsCount: record.viewsCount,
        estimatedCost: record.estimatedCost,
        errorMessage: null,
      };
    },
  );
}
