import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Fastify, { type FastifyReply } from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import { prisma } from './core/prisma.js';
import { resetSampleData } from '../prisma/seed.js';
import { registerAuthRoutes } from './modules/auth/index.js';
import { registerAdminRoutes } from './modules/admin/index.js';
import { registerRequisitionRoutes } from './modules/requisitions/index.js';
import { registerJobRoutes } from './modules/jobs/index.js';
import { registerApplicationRoutes } from './modules/applications/index.js';
import { registerPublicRoutes } from './modules/public/index.js';
import { registerAdvancedRoutes } from './modules/advanced/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.resolve(__dirname, '../uploads');

export async function buildApp() {
  const app = Fastify({
    logger: false,
  });

  await app.register(cors, {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  await app.register(jwt, {
    secret: process.env.JWT_SECRET || 'dev-secret-change-in-prod',
  });

  await app.register(multipart, {
    limits: {
      fileSize: 10 * 1024 * 1024, // 10MB raw buffer limit so routes can return clean 400 on >5MB CV
      files: 6,
    },
  });

  app.get('/api/health', async () => {
    const [jobs, applications, users] = await Promise.all([
      prisma.job.count(),
      prisma.application.count(),
      prisma.user.count(),
    ]);
    return {
      status: 'ok',
      service: 'talentvision-ats-api',
      timestamp: new Date().toISOString(),
      counts: { jobs, applications, users },
    };
  });

  // Serve uploaded or sample CV/documents under /uploads/* and /api/uploads/*
  const serveUpload = async (fileParam: string, reply: FastifyReply) => {
    const safeRel = fileParam.replace(/\.\./g, '').replace(/^\/+/, '');
    const fullPath = path.join(UPLOADS_DIR, safeRel);
    try {
      const data = await fs.readFile(fullPath);
      const ext = path.extname(fullPath).toLowerCase();
      const mime =
        ext === '.pdf'
          ? 'application/pdf'
          : ext === '.png'
            ? 'image/png'
            : ext === '.jpg' || ext === '.jpeg'
              ? 'image/jpeg'
              : 'application/octet-stream';
      return reply.header('Content-Type', mime).send(data);
    } catch {
      // Return a generated placeholder PDF for demo sample paths like /uploads/sample/CV_01.pdf
      const dummyPdf = `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >> endobj\nxref\n0 4\ntrailer << /Size 4 /Root 1 0 R >>\n%%EOF`;
      return reply.header('Content-Type', 'application/pdf').send(dummyPdf);
    }
  };

  app.get('/uploads/*', async (request, reply) => {
    const star = (request.params as { '*': string })['*'] || '';
    return serveUpload(star, reply);
  });

  app.get('/api/uploads/*', async (request, reply) => {
    const star = (request.params as { '*': string })['*'] || '';
    return serveUpload(star, reply);
  });

  await registerAuthRoutes(app);
  await registerAdminRoutes(app);
  await registerRequisitionRoutes(app);
  await registerJobRoutes(app);
  await registerApplicationRoutes(app);
  await registerPublicRoutes(app);
  await registerAdvancedRoutes(app);

  return app;
}

export async function startServer() {
  if (process.env.AUTO_SEED !== 'false') {
    const userCount = await prisma.user.count();
    if (userCount === 0) {
      console.log('ℹ Empty database detected — seeding TalentVision ATS demo data...');
      const summary = await resetSampleData(prisma);
      console.log('✔ Demo data seeded:', summary);
    }
  }
  const port = Number(process.env.PORT || 4000);
  const host = process.env.HOST || '0.0.0.0';
  const app = await buildApp();
  await app.listen({ port, host });
  console.log(`✔ TalentVision ATS API listening on http://${host}:${port}`);
  return app;
}

const isMain =
  typeof process.argv[1] === 'string' &&
  (process.argv[1].replace(/\\/g, '/').endsWith('src/index.ts') ||
    process.argv[1].replace(/\\/g, '/').endsWith('src/server.ts'));

if (isMain) {
  startServer().catch((err) => {
    console.error('✖ Failed to start API server:', err);
    process.exit(1);
  });
}
