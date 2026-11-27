import type { FastifyInstance } from 'fastify';
import { registerReportRoutes } from './reports.js';
import { registerAiRoutes } from './ai.js';
import { registerMultipostingRoutes } from './multiposting.js';
import { registerCmsRoutes } from './cms.js';
import { registerInterviewRoutes } from './interviews.js';
import { registerOfferRoutes } from './offers.js';
import { registerPreboardingRoutes } from './preboarding.js';
import { registerTalentPoolRoutes } from './talent-pool.js';

export async function registerAdvancedRoutes(app: FastifyInstance) {
  await registerReportRoutes(app);
  await registerAiRoutes(app);
  await registerMultipostingRoutes(app);
  await registerCmsRoutes(app);
  await registerInterviewRoutes(app);
  await registerOfferRoutes(app);
  await registerPreboardingRoutes(app);
  await registerTalentPoolRoutes(app);
}
