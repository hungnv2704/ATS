import type { FastifyInstance } from 'fastify';
import { safeJsonParse } from '@talentvision/types';
import { prisma } from '../../core/prisma.js';
import { requireAuth, requireRole } from '../../core/auth.js';
import { writeAuditLog } from '../../core/audit.js';

function formatCmsResponse(cms: {
  id: string;
  status: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string | null;
  coreValuesJson: string;
  benefitsJson: string;
  lifePhotosJson: string;
  testimonialsJson: string;
  faqsJson: string;
  contactJson: string;
  eventsJson: string;
  publishedAt: Date | null;
  updatedAt: Date;
}) {
  const rawBenefits = safeJsonParse<Array<string | { title?: string; description?: string }>>(
    cms.benefitsJson,
    [],
  );
  const benefitsStrings = rawBenefits.map((b) =>
    typeof b === 'string' ? b : [b.title, b.description].filter(Boolean).join(' — '),
  );

  const rawFaqs = safeJsonParse<Array<{ q?: string; a?: string; question?: string; answer?: string }>>(
    cms.faqsJson,
    [],
  );
  const faqsNormalized = rawFaqs.map((f) => ({
    q: f.q ?? f.question ?? '',
    a: f.a ?? f.answer ?? '',
    question: f.question ?? f.q ?? '',
    answer: f.answer ?? f.a ?? '',
  }));

  const testimonials = safeJsonParse<Array<{ name: string; role: string; quote: string }>>(
    cms.testimonialsJson,
    [],
  );
  const coreValues = safeJsonParse<Array<{ title: string; description: string; icon?: string }>>(
    cms.coreValuesJson,
    [],
  );
  const lifePhotos = safeJsonParse<Array<{ url: string; caption?: string }>>(cms.lifePhotosJson, []);
  const contact = safeJsonParse<Record<string, string>>(cms.contactJson, {});
  const events = safeJsonParse<Array<{ title: string; date: string; location?: string; url?: string }>>(
    cms.eventsJson,
    [],
  );

  return {
    id: cms.id,
    status: cms.status,
    heroTitle: cms.heroTitle,
    heroSubtitle: cms.heroSubtitle,
    heroImageUrl: cms.heroImageUrl,
    benefits: benefitsStrings,
    benefitDetails: rawBenefits,
    coreValues,
    quotes: testimonials,
    testimonials,
    faqs: faqsNormalized,
    lifePhotos,
    contact,
    events,
    publishedAt: cms.publishedAt?.toISOString() ?? null,
    updatedAt: cms.updatedAt.toISOString(),
  };
}

export async function registerCmsRoutes(app: FastifyInstance) {
  /**
   * GET /api/cms
   */
  app.get('/api/cms', { preHandler: [requireAuth] }, async () => {
    const cms = await prisma.cmsContent.findUnique({ where: { id: 'default' } });
    if (!cms) {
      return {
        id: 'default',
        status: 'PUBLISHED',
        heroTitle: 'Quy trình tuyển dụng rõ ràng, từ ngày bạn nộp CV.',
        heroSubtitle:
          'Tại TalentVision, mọi hồ sơ đều được phản hồi minh bạch trong 3 ngày làm việc.',
        benefits: [
          'Lương tháng 13 + thưởng hiệu suất theo quý',
          'Làm việc Hybrid linh hoạt & cấp MacBook Pro',
          'Bảo hiểm sức khỏe cao cấp & 15 ngày phép năm',
        ],
        coreValues: [],
        quotes: [],
        testimonials: [],
        faqs: [
          {
            q: 'Thời gian phản hồi CV là bao lâu?',
            a: 'Tối đa 3 ngày làm việc kể từ khi nộp hồ sơ.',
            question: 'Thời gian phản hồi CV là bao lâu?',
            answer: 'Tối đa 3 ngày làm việc kể từ khi nộp hồ sơ.',
          },
        ],
      };
    }
    return formatCmsResponse(cms);
  });

  /**
   * PUT /api/cms
   * Saves & publishes Career Portal CMS content (UC-ATS-02)
   */
  app.put(
    '/api/cms',
    { preHandler: [requireAuth, requireRole('ADMIN', 'RECRUITER')] },
    async (request, reply) => {
      const rawBody = (request.body ?? {}) as Record<string, unknown>;
      const payload = (
        rawBody.content && typeof rawBody.content === 'object' ? rawBody.content : rawBody
      ) as {
        heroTitle?: string;
        heroSubtitle?: string;
        heroImageUrl?: string | null;
        benefits?: Array<string | { title: string; description?: string }>;
        coreValues?: Array<{ title: string; description: string; icon?: string }>;
        quotes?: Array<{ name: string; role: string; quote: string }>;
        testimonials?: Array<{ name: string; role: string; quote: string }>;
        faqs?: Array<{ q?: string; a?: string; question?: string; answer?: string }>;
        contact?: Record<string, string>;
        events?: Array<{ title: string; date: string; location?: string; url?: string }>;
      };

      const heroTitle = (payload.heroTitle ?? '').trim();
      if (!heroTitle) {
        return reply.status(400).send({
          message: 'Tiêu đề Hero Banner không được để trống.',
          code: 'VALIDATION_ERROR',
        });
      }

      const existing = await prisma.cmsContent.findUnique({ where: { id: 'default' } });

      const benefitsNormalized = Array.isArray(payload.benefits)
        ? payload.benefits.map((b) =>
            typeof b === 'string' ? { title: b, description: '' } : b,
          )
        : undefined;

      const faqsNormalized = Array.isArray(payload.faqs)
        ? payload.faqs.map((f) => ({
            q: f.q ?? f.question ?? '',
            a: f.a ?? f.answer ?? '',
            question: f.question ?? f.q ?? '',
            answer: f.answer ?? f.a ?? '',
          }))
        : undefined;

      const testimonialsNormalized = payload.testimonials ?? payload.quotes;

      const updated = await prisma.cmsContent.upsert({
        where: { id: 'default' },
        update: {
          status: 'PUBLISHED',
          heroTitle,
          heroSubtitle: (payload.heroSubtitle ?? existing?.heroSubtitle ?? '').trim(),
          heroImageUrl: payload.heroImageUrl !== undefined ? payload.heroImageUrl : existing?.heroImageUrl,
          ...(benefitsNormalized ? { benefitsJson: JSON.stringify(benefitsNormalized) } : {}),
          ...(payload.coreValues ? { coreValuesJson: JSON.stringify(payload.coreValues) } : {}),
          ...(testimonialsNormalized ? { testimonialsJson: JSON.stringify(testimonialsNormalized) } : {}),
          ...(faqsNormalized ? { faqsJson: JSON.stringify(faqsNormalized) } : {}),
          ...(payload.contact ? { contactJson: JSON.stringify(payload.contact) } : {}),
          ...(payload.events ? { eventsJson: JSON.stringify(payload.events) } : {}),
          publishedAt: new Date(),
          updatedById: request.user.id,
        },
        create: {
          id: 'default',
          status: 'PUBLISHED',
          heroTitle,
          heroSubtitle: (payload.heroSubtitle ?? '').trim(),
          heroImageUrl: payload.heroImageUrl ?? '/images/hero-team.jpg',
          benefitsJson: JSON.stringify(benefitsNormalized ?? []),
          coreValuesJson: JSON.stringify(payload.coreValues ?? []),
          testimonialsJson: JSON.stringify(testimonialsNormalized ?? []),
          faqsJson: JSON.stringify(faqsNormalized ?? []),
          contactJson: JSON.stringify(payload.contact ?? {}),
          eventsJson: JSON.stringify(payload.events ?? []),
          publishedAt: new Date(),
          updatedById: request.user.id,
        },
      });

      await writeAuditLog({
        actorId: request.user.id,
        actorEmail: request.user.email,
        action: 'PUBLISH',
        entityType: 'CmsContent',
        entityId: updated.id,
        ipAddress: request.ip,
        details: { heroTitle: updated.heroTitle },
      });

      return formatCmsResponse(updated);
    },
  );
}
