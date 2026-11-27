import type { FastifyInstance } from 'fastify';
import { requireAuth, requireRole } from '../../core/auth.js';

interface SkillDictionaryEntry {
  skill: string;
  patterns: RegExp[];
  defaultWeight: number;
  isCore?: boolean;
}

const SKILL_DICTIONARY: SkillDictionaryEntry[] = [
  { skill: 'Node.js & TypeScript', patterns: [/node\.?js/i, /typescript/i, /fastify/i, /nestjs/i], defaultWeight: 35, isCore: true },
  { skill: 'PostgreSQL / SQL & Database Design', patterns: [/postgres/i, /\bsql\b/i, /mysql/i, /csdl/i, /database/i], defaultWeight: 25, isCore: true },
  { skill: 'Prisma ORM & Data Modeling', patterns: [/prisma/i, /typeorm/i, /orm/i, /data model/i], defaultWeight: 20, isCore: true },
  { skill: 'RESTful API & Microservices Architecture', patterns: [/rest\s*api/i, /api/i, /kiến trúc/i, /microservice/i], defaultWeight: 25, isCore: true },
  { skill: 'Docker & CI/CD Pipeline', patterns: [/docker/i, /ci\/cd/i, /kubernetes/i, /github actions/i], defaultWeight: 15, isCore: false },
  { skill: 'Cloud Infrastructure (AWS / GCP)', patterns: [/\baws\b/i, /\bgcp\b/i, /cloud/i, /azure/i], defaultWeight: 15, isCore: false },
  { skill: 'Redis & Caching Performance', patterns: [/redis/i, /cache/i, /caching/i, /hiệu năng/i], defaultWeight: 15, isCore: false },
  { skill: 'AI / LLM Integration', patterns: [/\bai\b/i, /\bllm\b/i, /openai/i, /gemini/i, /machine learning/i], defaultWeight: 15, isCore: false },
  { skill: 'SRS / FRS & Use Case Specification', patterns: [/\bsrs\b/i, /\bfrs\b/i, /use case/i, /user story/i, /đặc tả/i], defaultWeight: 30, isCore: true },
  { skill: 'BPMN 2.0 & UML Modeling', patterns: [/bpmn/i, /\buml\b/i, /sơ đồ luồng/i, /draw\.io/i], defaultWeight: 25, isCore: true },
  { skill: 'Stakeholder Management & Elicitation', patterns: [/stakeholder/i, /khảo sát/i, /nghiệp vụ/i, /business analyst/i], defaultWeight: 20, isCore: true },
  { skill: 'HR-Tech / ATS / ERP Domain', patterns: [/hr-tech/i, /\bats\b/i, /\berp\b/i, /\bcrm\b/i, /tuyển dụng/i], defaultWeight: 15, isCore: false },
  { skill: 'Figma & Design Systems', patterns: [/figma/i, /design system/i, /design token/i, /auto layout/i], defaultWeight: 35, isCore: true },
  { skill: 'SaaS / Dashboard UX Design', patterns: [/ui\/ux/i, /ux design/i, /dashboard/i, /saas/i, /wireframe/i], defaultWeight: 30, isCore: true },
  { skill: 'User Research & Interactive Prototyping', patterns: [/user research/i, /usability/i, /prototyp/i], defaultWeight: 20, isCore: true },
  { skill: 'WCAG 2.1 Accessibility & HTML/CSS', patterns: [/wcag/i, /accessibility/i, /tailwind/i, /html/i, /css/i], defaultWeight: 15, isCore: false },
  { skill: 'React & Frontend Architecture', patterns: [/react/i, /next\.?js/i, /frontend/i, /tailwind/i], defaultWeight: 25, isCore: true },
];

export async function registerAiRoutes(app: FastifyInstance) {
  /**
   * POST /api/jobs/analyze-jd
   * Extracts { mustHave: [{skill, weight}], niceToHave: [{skill, weight}] } from JD text
   */
  app.post(
    '/api/jobs/analyze-jd',
    { preHandler: [requireAuth, requireRole('ADMIN', 'RECRUITER', 'HIRING_MANAGER')] },
    async (request) => {
      const body = (request.body ?? {}) as {
        title?: string;
        description?: string;
        requirements?: string;
        text?: string;
      };

      const fullText = [body.title, body.description, body.requirements, body.text]
        .filter(Boolean)
        .join('\n');

      const lines = fullText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      const mustHave: Array<{ skill: string; weight: number }> = [];
      const niceToHave: Array<{ skill: string; weight: number }> = [];
      const seenSkills = new Set<string>();

      for (const entry of SKILL_DICTIONARY) {
        const matched = entry.patterns.some((rx) => rx.test(fullText));
        if (!matched) continue;

        seenSkills.add(entry.skill);
        // Check if skill appears primarily in a line mentioning "ưu tiên" / "nice to have" / "plus" / "bonus"
        const isOptionalLine = lines.some(
          (line) =>
            entry.patterns.some((rx) => rx.test(line)) &&
            /(ưu tiên|nice[- ]to[- ]have|lợi thế|bonus|plus|điểm cộng)/i.test(line),
        );

        if (isOptionalLine || !entry.isCore) {
          niceToHave.push({ skill: entry.skill, weight: Math.min(25, entry.defaultWeight) });
        } else {
          mustHave.push({ skill: entry.skill, weight: entry.defaultWeight });
        }
      }

      // If no dictionary matches or very few, extract clean bullet items from requirements
      if (mustHave.length === 0) {
        const bulletLines = (body.requirements || fullText)
          .split(/[\r\n•;-]+/)
          .map((s) => s.trim())
          .filter((s) => s.length >= 4 && s.length <= 75);

        for (const line of bulletLines.slice(0, 5)) {
          const isNice = /(ưu tiên|nice[- ]to[- ]have|lợi thế|điểm cộng)/i.test(line);
          const cleaned = line.replace(/^(ưu tiên|yêu cầu|có kinh nghiệm)[:\s]*/i, '').trim();
          if (!cleaned || seenSkills.has(cleaned)) continue;
          seenSkills.add(cleaned);
          if (isNice || mustHave.length >= 3) {
            niceToHave.push({ skill: cleaned, weight: 15 });
          } else {
            mustHave.push({ skill: cleaned, weight: 30 });
          }
        }
      }

      // Graceful fallback if text was empty
      if (mustHave.length === 0) {
        mustHave.push(
          { skill: 'Kinh nghiệm chuyên môn theo JD', weight: 40 },
          { skill: 'Kỹ năng giải quyết vấn đề & Tư duy hệ thống', weight: 30 },
          { skill: 'Kỹ năng phối hợp đội nhóm & Giao tiếp', weight: 20 },
        );
      }
      if (niceToHave.length === 0) {
        niceToHave.push(
          { skill: 'Kinh nghiệm trong lĩnh vực SaaS / HR-Tech', weight: 15 },
          { skill: 'Đọc hiểu tài liệu chuyên ngành Tiếng Anh', weight: 10 },
        );
      }

      return {
        mustHave: mustHave.slice(0, 5),
        niceToHave: niceToHave.slice(0, 4),
        criteria: {
          mustHave: mustHave.slice(0, 5),
          niceToHave: niceToHave.slice(0, 4),
        },
        label: '[AI Generated]',
        generatedBy: 'AI',
        generatedAt: new Date().toISOString(),
      };
    },
  );
}
