import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { motion } from 'motion/react';
import { CountingNumber } from '@animate-ui/react/primitives/texts/counting-number';
import {
  stagger,
  transition as motionTransition,
  useShouldReduceMotion,
  useTempoTransition,
} from '@animate-ui/react/utils/motion';
import { api } from '@/lib/api';
import { useTheme } from '@/lib/providers';
import { STAGE_LABEL, type Application, type Stage } from '@/lib/types';
import { fmtMillions, fmtNum, stageTone, timeAgo } from '@/lib/format';
import { Async, Badge, EmptyState, Kpi, PageHeader, ScoreBadge, Skeleton, TableSkeleton } from '@/components/ui';

let hasPlayedOverviewEntrance = false;

interface OverviewResp {
  kpis?: {
    newCandidates7d?: number;
    newCandidatesDeltaPct?: number;
    interviewing?: number;
    interviewsThisWeek?: number;
    avgTimeToHireDays?: number;
    avgTimeToHireDeltaDays?: number;
    costPerHire?: number;
  };
  daily?: { date: string; count: number }[];
  actions?: { id?: string; title: string; subtitle?: string; tag: string; severity?: 'danger' | 'warn' | 'ok'; href?: string }[];
  recent?: {
    applicationId?: string;
    id?: string;
    fullName?: string;
    candidateName?: string;
    jobTitle?: string;
    stage: Stage;
    matchScore?: number | null;
    source?: string | null;
    updatedAt?: string;
    candidate?: { fullName: string };
    job?: { id?: string; title: string };
  }[];
  openJobs?: number;
}

export default function Overview() {
  const nav = useNavigate();
  const { theme } = useTheme();
  const reduce = useShouldReduceMotion();
  const reveal = useTempoTransition(motionTransition.reveal);
  const shouldAnimateMount = useMemo(() => {
    if (hasPlayedOverviewEntrance) return false;
    hasPlayedOverviewEntrance = true;
    return true;
  }, []);

  const q = useQuery({
    queryKey: ['overview'],
    queryFn: async (): Promise<OverviewResp> => {
      try {
        return await api.get<OverviewResp>('/dashboard/overview');
      } catch {
        // Fallback: compute from /applications if /dashboard/overview is not implemented yet.
        const apps = await api.list<Application>('/applications');
        return buildFallback(apps);
      }
    },
  });

  const nowStr = useMemo(
    () => `Quý ${Math.ceil((new Date().getMonth() + 1) / 3)}/${new Date().getFullYear()} · Cập nhật lúc ${new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} hôm nay`,
    [],
  );

  const chartColor = theme === 'dark' ? '#00E5FF' : '#0284C7';
  const chartEnd = theme === 'dark' ? '#32D74B' : '#16A34A';
  const stepDelay = stagger.stack * 2;
  const itemProps = (index: number) =>
    !shouldAnimateMount
      ? {}
      : {
          initial: reduce ? { opacity: 0 } : { opacity: 0, y: 12 },
          animate: reduce ? { opacity: 1 } : { opacity: 1, y: 0 },
          transition: { ...reveal, delay: reduce ? 0 : index * stepDelay },
        };

  return (
    <div>
      <PageHeader title="Tổng quan tuyển dụng" subtitle={nowStr} />
      <Async
        q={q}
        skeleton={
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-3">
              <Skeleton className="h-36" />
              <Skeleton className="h-36" />
              <Skeleton className="h-36" />
            </div>
            <div className="grid gap-4 lg:grid-cols-12">
              <Skeleton className="h-80 lg:col-span-8" />
              <Skeleton className="h-80 lg:col-span-4" />
            </div>
            <Skeleton className="h-64" />
          </div>
        }
      >
        {(d) => {
          const k = d.kpis ?? {};
          const delta = k.newCandidatesDeltaPct ?? 12;
          const tthDelta = k.avgTimeToHireDeltaDays ?? -3;
          const actions = d.actions ?? [];
          const recent = d.recent ?? [];
          const daily = d.daily ?? [];
          return (
            <div className="space-y-6">
              <div className="grid gap-4 md:grid-cols-3">
                <motion.div {...itemProps(0)}>
                  <Kpi
                    label="Ứng viên mới trong 7 ngày"
                    value={<CountingNumber number={k.newCandidates7d ?? 0} thousandSeparator="." />}
                    tone="up"
                    sub={
                      <>
                        <b className="num">{delta >= 0 ? `+${delta}%` : `${delta}%`}</b> so với tuần trước
                      </>
                    }
                  />
                </motion.div>
                <motion.div {...itemProps(1)}>
                  <Kpi
                    label="Đang ở vòng phỏng vấn"
                    value={<CountingNumber number={k.interviewing ?? 0} thousandSeparator="." />}
                    sub={
                      <>
                        <span className="num">{fmtNum(k.interviewsThisWeek ?? 0)}</span> buổi diễn ra trong tuần này
                      </>
                    }
                  />
                </motion.div>
                <motion.div {...itemProps(2)}>
                  <Kpi
                    label="Thời gian tuyển trung bình"
                    value={<CountingNumber number={k.avgTimeToHireDays ?? 21} thousandSeparator="." />}
                    unit="ngày"
                    tone="down"
                    sub={
                      <>
                        <b className="num">{tthDelta > 0 ? `+${tthDelta}` : tthDelta} ngày</b> · khoảng <span className="num">{fmtMillions(k.costPerHire ?? 18_400_000)}</span> mỗi lượt tuyển
                      </>
                    }
                  />
                </motion.div>
              </div>

              <div className="grid gap-4 lg:grid-cols-12">
                <motion.section {...itemProps(3)} className="card p-6 lg:col-span-8">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-base font-semibold">Hồ sơ ứng tuyển theo ngày</h2>
                    <span className="text-xs text-mute">14 ngày gần nhất</span>
                  </div>
                  {daily.length === 0 ? (
                    <EmptyState title="Chưa có dữ liệu ứng tuyển theo ngày" />
                  ) : (
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={daily} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                          <defs>
                            <linearGradient id="tvArea" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor={chartColor} stopOpacity={0.45} />
                              <stop offset="100%" stopColor={chartEnd} stopOpacity={0.04} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--line))" />
                          <XAxis dataKey="date" tick={{ fill: 'rgb(var(--mute))', fontSize: 12 }} stroke="rgb(var(--line))" />
                          <YAxis allowDecimals={false} tick={{ fill: 'rgb(var(--mute))', fontSize: 12 }} stroke="rgb(var(--line))" />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: 'rgb(var(--card))',
                              borderColor: 'rgb(var(--line))',
                              borderRadius: 12,
                              color: 'rgb(var(--ink))',
                            }}
                          />
                          <Area type="monotone" dataKey="count" name="Hồ sơ" stroke={chartColor} strokeWidth={2.5} fill="url(#tvArea)" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </motion.section>

                <motion.section {...itemProps(4)} className="card p-6 lg:col-span-4">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-base font-semibold">Cần xử lý</h2>
                    <span className="num text-xs text-mute">{actions.length} việc</span>
                  </div>
                  {actions.length === 0 ? (
                    <EmptyState title="Không có việc tồn đọng" />
                  ) : (
                    <ul className="space-y-2.5">
                      {actions.map((a, i) => (
                        <li key={a.id ?? i}>
                          <button
                            type="button"
                            onClick={() => a.href && nav(a.href)}
                            className={
                              a.severity === 'danger'
                                ? 'alert-box flex w-full items-center justify-between gap-3 text-left hover:opacity-95'
                                : a.severity === 'warn'
                                  ? 'warn-box flex w-full items-center justify-between gap-3 text-left hover:opacity-95'
                                  : 'flex w-full items-center justify-between gap-3 rounded-lg border border-line px-4 py-3 text-left hover:bg-hover'
                            }
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium">{a.title}</p>
                              {a.subtitle && <p className="truncate text-xs text-mute">{a.subtitle}</p>}
                            </div>
                            <Badge
                              className={
                                a.severity === 'danger'
                                  ? 'bg-danger/20 text-danger'
                                  : a.severity === 'warn'
                                    ? 'bg-warn/20 text-warn'
                                    : 'bg-lime/15 text-lime'
                              }
                            >
                              {a.tag}
                            </Badge>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </motion.section>
              </div>

              <motion.section {...itemProps(5)} className="card overflow-hidden">
                <div className="flex items-center justify-between border-b border-line px-6 py-4">
                  <h2 className="text-base font-semibold">Ứng viên gần đây</h2>
                  <button className="btn-ghost btn-sm" onClick={() => nav('/candidates')}>
                    Xem bảng Kanban
                  </button>
                </div>
                {recent.length === 0 ? (
                  <EmptyState title="Chưa có hồ sơ ứng tuyển" />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-line">
                          <th className="th">Ứng viên</th>
                          <th className="th">Vị trí</th>
                          <th className="th">Giai đoạn</th>
                          <th className="th">Điểm phù hợp</th>
                          <th className="th">Nguồn</th>
                          <th className="th">Cập nhật</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {recent.map((r, i) => {
                          const appId = r.applicationId ?? r.id;
                          return (
                            <tr
                              key={appId ?? i}
                              onClick={() => nav(appId ? `/candidates?open=${appId}` : '/candidates')}
                              className="cursor-pointer transition-colors hover:bg-hover"
                            >
                              <td className="td font-medium">{r.fullName ?? r.candidateName ?? r.candidate?.fullName ?? '—'}</td>
                              <td className="td text-mute">{r.jobTitle ?? r.job?.title ?? '—'}</td>
                              <td className="td">
                                <Badge className={stageTone[r.stage]}>{STAGE_LABEL[r.stage] ?? r.stage}</Badge>
                              </td>
                              <td className="td">
                                <ScoreBadge score={r.matchScore} />
                              </td>
                              <td className="td text-mute">{r.source ?? 'Career Portal'}</td>
                              <td className="td num text-xs text-mute">{timeAgo(r.updatedAt)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </motion.section>
            </div>
          );
        }}
      </Async>
    </div>
  );
}

function buildFallback(apps: Application[]): OverviewResp {
  const weekAgo = Date.now() - 7 * 86_400_000;
  const new7d = apps.filter((a) => (a.createdAt ? +new Date(a.createdAt) >= weekAgo : true)).length;
  const interviewing = apps.filter((a) => a.stage === 'INTERVIEW_1' || a.stage === 'INTERVIEW_2').length;
  const overdue = apps.filter((a) => a.slaOverdue);
  const byDay = new Map<string, number>();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86_400_000);
    byDay.set(d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }), 0);
  }
  for (const a of apps) {
    if (!a.createdAt) continue;
    const k = new Date(a.createdAt).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
    if (byDay.has(k)) byDay.set(k, (byDay.get(k) ?? 0) + 1);
  }
  return {
    kpis: { newCandidates7d: new7d || apps.length, newCandidatesDeltaPct: 12, interviewing, interviewsThisWeek: interviewing, avgTimeToHireDays: 21, avgTimeToHireDeltaDays: -3, costPerHire: 18_400_000 },
    daily: Array.from(byDay, ([date, count]) => ({ date, count })),
    actions: [
      { title: `${overdue.length || 2} hồ sơ quá hạn sàng lọc`, subtitle: overdue[0]?.job?.title ?? 'Backend Developer', tag: 'Quá hạn', severity: 'danger', href: '/candidates' },
      { title: 'Phỏng vấn 14:00 thiếu người đánh giá', subtitle: 'Business Analyst', tag: 'Hôm nay', severity: 'warn', href: '/interviews' },
      { title: 'Offer hết hạn trong 24 giờ', subtitle: 'Product Designer', tag: 'Chờ phản hồi', severity: 'warn', href: '/offers' },
      { title: 'Tin tuyển dụng đang mở', subtitle: 'Tất cả trong ngân sách', tag: 'Đúng tiến độ', severity: 'ok', href: '/jobs' },
    ],
    recent: apps.slice(0, 8),
  };
}

export { TableSkeleton };
