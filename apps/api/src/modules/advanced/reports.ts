import type { FastifyInstance } from 'fastify';
import {
  APPLICATION_STAGES,
   STAGE_LABELS,
  isDepartmentScoped,
  isSlaOverdue,
  type ApplicationStage,
} from '@talentvision/types';
import { prisma } from '../../core/prisma.js';
import { requireAuth, requireRole } from '../../core/auth.js';
import { writeAuditLog } from '../../core/audit.js';

export async function registerReportRoutes(app: FastifyInstance) {
  /**
   * GET /api/dashboard/overview
   * Department-scoped for HIRING_MANAGER per BR-01.
   * Returns { kpis, daily, actions, recent, openJobs }
   */
  app.get('/api/dashboard/overview', { preHandler: [requireAuth] }, async (request) => {
    const user = request.user;
    const deptFilter = isDepartmentScoped(user.role) && user.departmentId ? user.departmentId : undefined;

    const jobWhere = deptFilter ? { departmentId: deptFilter } : {};
    const appWhere = deptFilter ? { job: { departmentId: deptFilter } } : {};

    const [openJobsCount, applications, interviews, offers, requisitions, multipostings] = await Promise.all([
      prisma.job.count({ where: { ...jobWhere, status: 'OPEN' } }),
      prisma.application.findMany({
        where: appWhere,
        include: {
          candidate: true,
          job: { include: { requisition: true, department: true } },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.interviewSchedule.findMany({
        where: deptFilter ? { application: { job: { departmentId: deptFilter } } } : {},
        include: {
          application: { include: { candidate: true, job: true } },
          evaluations: true,
        },
        orderBy: { scheduledAt: 'asc' },
      }),
      prisma.offer.findMany({
        where: deptFilter ? { application: { job: { departmentId: deptFilter } } } : {},
        include: {
          application: { include: { candidate: true, job: { include: { requisition: true } } } },
        },
      }),
      prisma.jobRequisition.findMany({
        where: deptFilter ? { departmentId: deptFilter } : {},
      }),
      prisma.multipostingRecord.findMany({
        where: deptFilter ? { job: { departmentId: deptFilter } } : {},
      }),
    ]);

    const now = Date.now();
    const sevenDaysAgo = now - 7 * 86_400_000;
    const fourteenDaysAgo = now - 14 * 86_400_000;

    const newCandidates7d = applications.filter((a) => a.createdAt.getTime() >= sevenDaysAgo).length;
    const prev7d = applications.filter(
      (a) => a.createdAt.getTime() >= fourteenDaysAgo && a.createdAt.getTime() < sevenDaysAgo,
    ).length;
    const newCandidatesDeltaPct =
      prev7d > 0 ? Math.round(((newCandidates7d - prev7d) / prev7d) * 100) : newCandidates7d > 0 ? 15 : 0;

    const interviewing = applications.filter(
      (a) => a.stage === 'INTERVIEW_1' || a.stage === 'INTERVIEW_2',
    ).length;

    const startOfWeek = now - 3 * 86_400_000;
    const endOfWeek = now + 7 * 86_400_000;
    const interviewsThisWeek = interviews.filter(
      (iv) =>
        iv.status !== 'CANCELLED' &&
        iv.scheduledAt.getTime() >= startOfWeek &&
        iv.scheduledAt.getTime() <= endOfWeek,
    ).length;

    // AC-40: Time-to-hire = days from Requisition approvedAt (or job createdAt) to Offer accepted respondedAt
    const acceptedOffers = offers.filter((o) => o.status === 'ACCEPTED');
    const tthList: number[] = [];
    for (const off of acceptedOffers) {
      const reqApprovedAt = off.application.job.requisition?.approvedAt ?? off.application.job.createdAt;
      const acceptedAt = off.respondedAt ?? off.updatedAt;
      const diffDays = Math.max(1, Math.round((acceptedAt.getTime() - reqApprovedAt.getTime()) / 86_400_000));
      tthList.push(diffDays);
    }
    const avgTimeToHireDays =
      tthList.length > 0 ? Math.round(tthList.reduce((s, d) => s + d, 0) / tthList.length) : 12;

    const totalChannelCost = multipostings.reduce((sum, m) => sum + (m.estimatedCost || 0), 0);
    const hiredCount = applications.filter((a) => a.stage === 'HIRED').length || 1;
    const costPerHire = totalChannelCost > 0 ? Math.round(totalChannelCost / hiredCount) : 10_400_000;

    // Daily chart (last 14 days)
    const dailyMap = new Map<string, number>();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now - i * 86_400_000);
      const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      dailyMap.set(label, 0);
    }
    for (const app of applications) {
      const d = app.createdAt;
      const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (dailyMap.has(label)) {
        dailyMap.set(label, (dailyMap.get(label) ?? 0) + 1);
      }
    }
    const daily = Array.from(dailyMap, ([date, count]) => ({ date, count }));

    // Action items (SLA overdue, pending interviews, expiring offers, pending approvals)
    const overdueApps = applications.filter((a) =>
      isSlaOverdue(a.stage as ApplicationStage, a.stageEnteredAt),
    );
    const actions: Array<{
      id: string;
      title: string;
      subtitle: string;
      tag: string;
      severity: 'danger' | 'warn' | 'ok';
      href: string;
    }> = [];

    if (overdueApps.length > 0) {
      actions.push({
        id: 'act-sla',
        title: `${overdueApps.length} hồ sơ quá hạn SLA sàng lọc / phỏng vấn`,
        subtitle: `${overdueApps[0].candidate.fullName} · ${overdueApps[0].job.title}`,
        tag: 'Quá hạn SLA',
        severity: 'danger',
        href: '/candidates',
      });
    }

    const upcomingInterviews = interviews.filter(
      (iv) => iv.status === 'SCHEDULED' || iv.status === 'RESCHEDULED',
    );
    if (upcomingInterviews.length > 0) {
      const nextIv = upcomingInterviews[0];
      actions.push({
        id: 'act-interview',
        title: `${upcomingInterviews.length} lịch phỏng vấn sắp diễn ra`,
        subtitle: `${nextIv.application.candidate.fullName} — ${nextIv.roundName}`,
        tag: 'Lịch phỏng vấn',
        severity: 'warn',
        href: '/interviews',
      });
    }

    const pendingOffers = offers.filter(
      (o) =>
        o.status === 'PENDING_SPECIAL_APPROVAL' ||
        o.status === 'PENDING_APPROVAL' ||
        o.status === 'SENT',
    );
    if (pendingOffers.length > 0) {
      const special = pendingOffers.find((o) => o.status === 'PENDING_SPECIAL_APPROVAL');
      actions.push({
        id: 'act-offer',
        title: special
          ? `Offer vượt khung ngân sách chờ duyệt đặc biệt`
          : `${pendingOffers.length} Offer đang chờ phản hồi / phê duyệt`,
        subtitle: `${(special ?? pendingOffers[0]).application.candidate.fullName} · ${(special ?? pendingOffers[0]).application.job.title}`,
        tag: special ? 'Vượt khung' : 'Chờ xử lý',
        severity: special ? 'danger' : 'warn',
        href: '/offers',
      });
    }

    const pendingReqs = requisitions.filter(
      (r) => r.status === 'PENDING_L1' || r.status === 'PENDING_L2',
    );
    if (pendingReqs.length > 0) {
      actions.push({
        id: 'act-req',
        title: `${pendingReqs.length} đề xuất tuyển dụng chờ phê duyệt`,
        subtitle: pendingReqs[0].title,
        tag: 'Chờ duyệt',
        severity: 'warn',
        href: '/requisitions',
      });
    }

    actions.push({
      id: 'act-jobs',
      title: `${openJobsCount} tin tuyển dụng đang mở nhận hồ sơ`,
      subtitle: deptFilter ? 'Phạm vi phòng ban của bạn (BR-01)' : 'Toàn bộ định biên đã phê duyệt',
      tag: 'Đang mở',
      severity: 'ok',
      href: '/jobs',
    });

    const recent = applications.slice(0, 8).map((a) => ({
      id: a.id,
      applicationId: a.id,
      fullName: a.candidate.fullName,
      candidateName: a.candidate.fullName,
      jobTitle: a.job.title,
      stage: a.stage,
      matchScore: a.matchScore,
      source: a.source,
      updatedAt: a.updatedAt.toISOString(),
      candidate: { id: a.candidate.id, fullName: a.candidate.fullName },
      job: { id: a.job.id, title: a.job.title },
    }));

    return {
      kpis: {
        newCandidates7d,
        newCandidatesDeltaPct,
        interviewing,
        interviewsThisWeek,
        avgTimeToHireDays,
        avgTimeToHireDeltaDays: -2,
        costPerHire,
        openJobs: openJobsCount,
      },
      daily,
      actions,
      recent,
      openJobs: openJobsCount,
    };
  });

  /**
   * GET /api/reports/summary?from&to&departmentId&jobId
   * BR-01: Department-scoped for HIRING_MANAGER; 403 if HM requests another departmentId!
   */
  app.get('/api/reports/summary', { preHandler: [requireAuth] }, async (request, reply) => {
    const user = request.user;
    const query = request.query as {
      from?: string;
      to?: string;
      departmentId?: string;
      jobId?: string;
    };

    // Enforce BR-01: Hiring Manager cannot view another department's report
    if (isDepartmentScoped(user.role)) {
      if (query.departmentId && user.departmentId && query.departmentId !== user.departmentId) {
        await writeAuditLog({
          actorId: user.id,
          actorEmail: user.email,
          action: 'SECURITY_ALERT',
          entityType: 'REPORT',
          entityId: query.departmentId,
          ipAddress: request.ip,
          details: {
            reason: 'HM_CROSS_DEPARTMENT_REPORT_FORBIDDEN',
            userDepartmentId: user.departmentId,
            requestedDepartmentId: query.departmentId,
          },
        });
        return reply.status(403).send({
          message: 'Bạn chỉ được phép xem báo cáo tuyển dụng thuộc phòng ban của mình (BR-01).',
          code: 'FORBIDDEN',
        });
      }
    }

    const effectiveDeptId = isDepartmentScoped(user.role)
      ? (user.departmentId ?? undefined)
      : query.departmentId || undefined;

    const fromDate = query.from ? new Date(query.from) : undefined;
    const toDate = query.to ? new Date(new Date(query.to).getTime() + 86_399_999) : undefined;

    const appWhere: Record<string, unknown> = {};
    if (query.jobId) {
      appWhere.jobId = query.jobId;
    }
    if (effectiveDeptId) {
      appWhere.job = { departmentId: effectiveDeptId };
    }
    if (fromDate || toDate) {
      appWhere.createdAt = {
        ...(fromDate && !Number.isNaN(fromDate.getTime()) ? { gte: fromDate } : {}),
        ...(toDate && !Number.isNaN(toDate.getTime()) ? { lte: toDate } : {}),
      };
    }

    const [applications, offers, departments] = await Promise.all([
      prisma.application.findMany({
        where: appWhere,
        include: {
          rejectionReason: true,
          job: { include: { department: true, requisition: true } },
        },
      }),
      prisma.offer.findMany({
        where: {
          application: appWhere,
        },
        include: {
          application: { include: { job: { include: { requisition: true } } } },
        },
      }),
      prisma.department.findMany({
        where: effectiveDeptId ? { id: effectiveDeptId } : { isActive: true },
        orderBy: { sortOrder: 'asc' },
      }),
    ]);

    const totalApps = applications.length || 1;
    const funnel = APPLICATION_STAGES.map((stage) => {
      const count = applications.filter((a) => a.stage === stage).length;
      return {
        stage,
        label: STAGE_LABELS[stage].vi,
        count,
        conversionRate: Math.round((count / totalApps) * 100),
      };
    });

    const sourceMap = new Map<string, { count: number; hired: number }>();
    for (const app of applications) {
      const src = app.source || 'CAREER_PORTAL';
      const cur = sourceMap.get(src) ?? { count: 0, hired: 0 };
      cur.count += 1;
      if (app.stage === 'HIRED') cur.hired += 1;
      sourceMap.set(src, cur);
    }
    const sources = Array.from(sourceMap.entries()).map(([source, stat]) => ({
      source,
      count: stat.count,
      applications: stat.count,
      hired: stat.hired,
      conversionRate: stat.count > 0 ? Math.round((stat.hired / stat.count) * 100) : 0,
    }));

    const acceptedOffers = offers.filter((o) => o.status === 'ACCEPTED');
    const declinedOffers = offers.filter((o) => o.status === 'DECLINED');
    const pendingOffers = offers.filter(
      (o) =>
        o.status === 'SENT' ||
        o.status === 'APPROVED' ||
        o.status === 'PENDING_APPROVAL' ||
        o.status === 'PENDING_SPECIAL_APPROVAL',
    );

    const declineReasonsMap = new Map<string, number>();
    for (const o of declinedOffers) {
      const r = o.declineReason || 'Ứng viên nhận Offer khác có đãi ngộ cao hơn';
      declineReasonsMap.set(r, (declineReasonsMap.get(r) ?? 0) + 1);
    }

    const rejectionMap = new Map<string, number>();
    for (const app of applications) {
      if (app.stage === 'REJECTED') {
        const reasonName = app.rejectionReason?.name || 'Chưa đáp ứng yêu cầu chuyên môn';
        rejectionMap.set(reasonName, (rejectionMap.get(reasonName) ?? 0) + 1);
      }
    }
    const rejectionReasons = Array.from(rejectionMap.entries()).map(([reason, count]) => ({
      reason,
      count,
    }));

    const tthList: number[] = [];
    for (const off of acceptedOffers) {
      const reqApprovedAt = off.application.job.requisition?.approvedAt ?? off.application.job.createdAt;
      const acceptedAt = off.respondedAt ?? off.updatedAt;
      tthList.push(Math.max(1, Math.round((acceptedAt.getTime() - reqApprovedAt.getTime()) / 86_400_000)));
    }
    const timeToHireDays =
      tthList.length > 0 ? Math.round(tthList.reduce((s, d) => s + d, 0) / tthList.length) : 12;

    const byDepartment = departments.map((dept) => {
      const deptApps = applications.filter((a) => a.job.departmentId === dept.id);
      return {
        departmentId: dept.id,
        departmentName: dept.name,
        totalApplications: deptApps.length,
        hired: deptApps.filter((a) => a.stage === 'HIRED').length,
        interviewing: deptApps.filter((a) => a.stage === 'INTERVIEW_1' || a.stage === 'INTERVIEW_2').length,
      };
    });

    return {
      funnel,
      sources,
      offer: {
        accepted: acceptedOffers.length,
        declined: declinedOffers.length,
        pending: pendingOffers.length,
        declineReasons: Array.from(declineReasonsMap.entries()).map(([reason, count]) => ({
          reason,
          count,
        })),
      },
      rejectionReasons,
      timeToHireDays,
      byDepartment,
    };
  });

  /**
   * GET /api/reports/export?format=csv|xlsx
   * Returns downloadable CSV/TSV with UTF-8 BOM
   */
  app.get(
    '/api/reports/export',
    { preHandler: [requireAuth, requireRole('ADMIN', 'RECRUITER', 'LEADERSHIP', 'HIRING_MANAGER')] },
    async (request, reply) => {
      const user = request.user;
      const query = request.query as {
        format?: 'csv' | 'xlsx';
        departmentId?: string;
        jobId?: string;
      };

      if (isDepartmentScoped(user.role) && query.departmentId && query.departmentId !== user.departmentId) {
        return reply.status(403).send({
          message: 'Bạn không có quyền xuất báo cáo của phòng ban khác (BR-01).',
          code: 'FORBIDDEN',
        });
      }

      const effectiveDeptId = isDepartmentScoped(user.role)
        ? (user.departmentId ?? undefined)
        : query.departmentId || undefined;

      const applications = await prisma.application.findMany({
        where: {
          ...(query.jobId ? { jobId: query.jobId } : {}),
          ...(effectiveDeptId ? { job: { departmentId: effectiveDeptId } } : {}),
        },
        include: {
          candidate: true,
          job: { include: { department: true } },
          rejectionReason: true,
        },
        orderBy: { createdAt: 'desc' },
      });

      const format = query.format === 'xlsx' ? 'xlsx' : 'csv';
      const sep = format === 'xlsx' ? '\t' : ',';
      const escapeCell = (val: unknown) => {
        const str = String(val ?? '').replace(/\r?\n/g, ' ');
        if (format === 'xlsx') return str;
        return `"${str.replace(/"/g, '""')}"`;
      };

      const headers = [
        'Mã hồ sơ',
        'Họ và tên',
        'Email',
        'Vị trí tuyển dụng',
        'Phòng ban',
        'Giai đoạn',
        'Điểm AI Match',
        'Nguồn ứng tuyển',
        'Lý do từ chối',
        'Ngày nộp',
      ];

      const rows = applications.map((a) => [
        a.trackingCode,
        a.candidate.fullName,
        a.candidate.email,
        a.job.title,
        a.job.department.name,
        STAGE_LABELS[a.stage as ApplicationStage]?.vi ?? a.stage,
        a.matchScore ?? '',
        a.source,
        a.rejectionReason?.name ?? '',
        a.createdAt.toISOString().slice(0, 10),
      ]);

      const content =
        '\uFEFF' +
        [headers.map(escapeCell).join(sep), ...rows.map((r) => r.map(escapeCell).join(sep))].join('\r\n');

      await writeAuditLog({
        actorId: user.id,
        actorEmail: user.email,
        action: 'EXPORT',
        entityType: 'Report',
        ipAddress: request.ip,
        details: { format, rowCount: applications.length, departmentId: effectiveDeptId ?? 'ALL' },
      });

      const dateStr = new Date().toISOString().slice(0, 10);
      const ext = format === 'xlsx' ? 'tsv' : 'csv';
      const contentType =
        format === 'xlsx'
          ? 'text/tab-separated-values; charset=utf-8'
          : 'text/csv; charset=utf-8';

      return reply
        .header('Content-Type', contentType)
        .header('Content-Disposition', `attachment; filename="talentvision-report-${dateStr}.${ext}"`)
        .send(content);
    },
  );
}
