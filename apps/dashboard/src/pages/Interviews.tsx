import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowRight, Calendar, ClipboardCheck, Download, Lock, Plus, Sparkles, Unlock, Video } from 'lucide-react';
import { api, errMsg } from '@/lib/api';
import { useUsers } from '@/lib/hooks';
import { useAuth, useToast } from '@/lib/providers';
import { STAGE_LABEL, type Application, type Evaluation, type Interview } from '@/lib/types';
import { can, fmtDateTime, fmtTime, toLocalInput } from '@/lib/format';
import { Async, Badge, EmptyState, Field, Modal, PageHeader, ReasonModal, SearchableSelect, Spinner, cx } from '@/components/ui';

const CRITERIA = [
  { key: 'technical', label: 'Kiến thức chuyên môn' },
  { key: 'problemSolving', label: 'Kỹ năng giải quyết vấn đề' },
  { key: 'communication', label: 'Kỹ năng giao tiếp' },
  { key: 'cultureFit', label: 'Độ phù hợp văn hóa' },
];

export default function Interviews() {
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const prefillAppId = params.get('applicationId') ?? '';

  const q = useQuery({ queryKey: ['interviews'], queryFn: () => api.list<Interview>('/interviews') });
  const [scheduleOpen, setScheduleOpen] = useState(!!prefillAppId);
  const [active, setActive] = useState<Interview | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Interview | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const filtered = useMemo(() => {
    const raw = q.data ?? [];
    const s = search.trim().toLowerCase();
    return raw.filter((it) => {
      if (statusFilter && it.status !== statusFilter) return false;
      if (s && !`${it.candidateName ?? it.candidate?.fullName ?? ''} ${it.jobTitle ?? it.job?.title ?? ''} ${it.roundName}`.toLowerCase().includes(s)) {
        return false;
      }
      return true;
    });
  }, [q.data, search, statusFilter]);

  useEffect(() => {
    if (prefillAppId) setScheduleOpen(true);
  }, [prefillAppId]);

  const refresh = () => void qc.invalidateQueries({ queryKey: ['interviews'] });

  const cancelMut = useMutation({
    mutationFn: (v: { id: string; reason: string }) => api.post(`/interviews/${v.id}/cancel`, { reason: v.reason }),
    onSuccess: () => {
      toast.success('Đã hủy lịch phỏng vấn');
      setCancelTarget(null);
      refresh();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const downloadIcs = async (it: Interview) => {
    try {
      await api.download(`/interviews/${it.id}/ics`, `interview-${it.id}.ics`);
    } catch {
      const start = new Date(it.scheduledAt);
      const end = new Date(+start + (it.durationMinutes || 60) * 60_000);
      const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
      const ics = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//TalentVision//ATS//VI',
        'BEGIN:VEVENT',
        `UID:${it.id}@talentvision.vn`,
        `DTSTAMP:${fmt(new Date())}`,
        `DTSTART:${fmt(start)}`,
        `DTEND:${fmt(end)}`,
        `SUMMARY:Phỏng vấn ${it.roundName} - ${it.candidateName ?? it.candidate?.fullName ?? 'Ứng viên'}`,
        `LOCATION:${it.meetingLink ?? it.location ?? 'Online'}`,
        'END:VEVENT',
        'END:VCALENDAR',
      ].join('\r\n');
      const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `interview-${it.id}.ics`;
      a.click();
      URL.revokeObjectURL(a.href);
    }
  };

  return (
    <div>
      <PageHeader
        title="Lịch phỏng vấn & Đánh giá"
        subtitle="Kiểm tra xung đột lịch tự động, gợi ý câu hỏi phỏng vấn và khóa phiếu đánh giá sau khi nộp"
        actions={
          <>
            <input
              className="input w-48"
              placeholder="Tìm ứng viên / vị trí…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="input w-40"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Lọc trạng thái lịch"
            >
              <option value="">Tất cả trạng thái</option>
              <option value="SCHEDULED">Đã đặt lịch</option>
              <option value="RESCHEDULED">Đã đổi lịch</option>
              <option value="COMPLETED">Đã hoàn thành</option>
              <option value="CANCELLED">Đã hủy</option>
            </select>
            {can.scheduleInterview(user?.role) && (
              <button className="btn-primary" onClick={() => setScheduleOpen(true)}>
                <Plus className="h-4 w-4" /> Đặt lịch phỏng vấn
              </button>
            )}
          </>
        }
      />

      <div className="card overflow-hidden">
        <Async q={q} isEmpty={() => filtered.length === 0} empty={<EmptyState title="Không có lịch phỏng vấn phù hợp" />}>
          {() => (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-line">
                    <th className="th">Ứng viên / Vị trí</th>
                    <th className="th">Vòng</th>
                    <th className="th">Thời gian</th>
                    <th className="th">Hình thức / Địa điểm</th>
                    <th className="th">Hội đồng</th>
                    <th className="th">Trạng thái</th>
                    <th className="th text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filtered.map((it) => (
                    <tr key={it.id} className="hover:bg-hover">
                      <td className="td">
                        <p className="font-medium">{it.candidateName ?? it.candidate?.fullName ?? 'Ứng viên'}</p>
                        <p className="text-xs text-mute">{it.jobTitle ?? it.job?.title ?? '—'}</p>
                      </td>
                      <td className="td">{it.roundName}</td>
                      <td className="td num text-xs">
                        {fmtDateTime(it.scheduledAt)} ({it.durationMinutes}p)
                      </td>
                      <td className="td text-xs text-mute">
                        {it.format === 'ONLINE' ? (
                          <span className="inline-flex items-center gap-1 text-accent">
                            <Video className="h-3.5 w-3.5" /> {it.meetingLink || 'Google Meet'}
                          </span>
                        ) : (
                          it.location || 'Tại văn phòng'
                        )}
                      </td>
                      <td className="td text-xs text-mute">
                        {(it.participants ?? []).map((p) => p.name).join(', ') || 'Hội đồng phỏng vấn'}
                      </td>
                      <td className="td">
                        <Badge
                          className={
                            it.status === 'COMPLETED'
                              ? 'bg-lime/15 text-lime'
                              : it.status === 'CANCELLED'
                                ? 'bg-danger-bg text-danger'
                                : 'bg-accent/15 text-accent'
                          }
                        >
                          {it.status}
                        </Badge>
                      </td>
                      <td className="td text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <button className="btn-primary btn-sm" onClick={() => setActive(it)}>
                            <ClipboardCheck className="h-3.5 w-3.5" /> Đánh giá & Câu hỏi
                          </button>
                          <button className="btn-ghost btn-sm" onClick={() => void downloadIcs(it)} title="Tải tệp lịch .ics">
                            <Download className="h-3.5 w-3.5" /> .ics
                          </button>
                          {it.status !== 'CANCELLED' && can.scheduleInterview(user?.role) && (
                            <button className="btn-ghost btn-sm text-danger" onClick={() => setCancelTarget(it)}>
                              Hủy
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Async>
      </div>

      <ScheduleModal
        open={scheduleOpen}
        prefillAppId={prefillAppId}
        existing={q.data ?? []}
        onClose={() => {
          setScheduleOpen(false);
          if (prefillAppId) {
            params.delete('applicationId');
            setParams(params);
          }
        }}
        onSaved={() => {
          setScheduleOpen(false);
          refresh();
        }}
      />

      {active && <ScorecardModal interview={active} onClose={() => setActive(null)} />}

      <ReasonModal
        open={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        title="Hủy lịch phỏng vấn"
        label="Lý do hủy lịch"
        confirmLabel="Xác nhận hủy"
        danger
        busy={cancelMut.isPending}
        onConfirm={(reason) => cancelTarget && cancelMut.mutate({ id: cancelTarget.id, reason })}
      />
    </div>
  );
}

function ScheduleModal({
  open,
  prefillAppId,
  existing,
  onClose,
  onSaved,
}: {
  open: boolean;
  prefillAppId: string;
  existing: Interview[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const nav = useNavigate();
  const toast = useToast();
  const apps = useQuery({
    queryKey: ['applications', 'stage=INTERVIEW_1,INTERVIEW_2,SCREENING'],
    queryFn: () => api.list<Application>('/applications', { stage: 'INTERVIEW_1,INTERVIEW_2,SCREENING' }),
    enabled: open,
  });
  const users = useUsers();
  const interviewers = (users.data ?? []).filter((u) => ['INTERVIEWER', 'HIRING_MANAGER', 'ADMIN'].includes(u.role));

  const sortedApps = useMemo(() => {
    const rank: Record<string, number> = { INTERVIEW_1: 0, INTERVIEW_2: 1, SCREENING: 2 };
    return [...(apps.data ?? [])].sort((a, b) => (rank[a.stage] ?? 9) - (rank[b.stage] ?? 9));
  }, [apps.data]);

  const [applicationId, setApplicationId] = useState(prefillAppId);
  const [roundName, setRoundName] = useState('Phỏng vấn Vòng 1');
  const [format, setFormat] = useState<'ONLINE' | 'OFFLINE'>('ONLINE');
  const [scheduledAt, setScheduledAt] = useState(() => toLocalInput(new Date(Date.now() + 86_400_000)));
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [location, setLocation] = useState('Phòng họp tầng 5');
  const [picked, setPicked] = useState<string[]>([]);
  const [conflicts, setConflicts] = useState<{ interviewerName: string; start: string; end: string }[]>([]);

  useEffect(() => {
    if (!open) return;
    if (prefillAppId && sortedApps.some((a) => a.id === prefillAppId)) {
      setApplicationId(prefillAppId);
    } else if (!applicationId || !sortedApps.some((a) => a.id === applicationId)) {
      setApplicationId(sortedApps[0]?.id ?? '');
    }
  }, [open, prefillAppId, sortedApps, applicationId]);

  useEffect(() => {
    const selected = sortedApps.find((a) => a.id === applicationId);
    if (selected?.stage === 'INTERVIEW_2') setRoundName('Phỏng vấn Vòng 2');
    else if (selected) setRoundName('Phỏng vấn Vòng 1');
  }, [applicationId, sortedApps]);

  const appOptions = useMemo(
    () =>
      sortedApps.map((a) => ({
        value: a.id,
        label: `${a.candidate.fullName} — ${a.job.title}`,
        sublabel: a.candidate.email,
        badge: STAGE_LABEL[a.stage],
      })),
    [sortedApps],
  );

  // Check interviewer schedule conflict via API or client fallback against existing interviews
  useEffect(() => {
    if (!open || !scheduledAt) return;
    const start = new Date(scheduledAt).getTime();
    const end = start + durationMinutes * 60_000;
    let cancelled = false;
    void (async () => {
      try {
        const r = await api.post<{ conflicts?: { interviewerName: string; start: string; end: string }[] }>('/interviews/check-conflict', {
          interviewerIds: picked,
          scheduledAt: new Date(scheduledAt).toISOString(),
          durationMinutes,
        });
        if (!cancelled && r?.conflicts) {
          setConflicts(r.conflicts);
          return;
        }
      } catch {
        // Fallback local overlap detection
      }
      if (cancelled) return;
      const found: { interviewerName: string; start: string; end: string }[] = [];
      for (const it of existing) {
        if (it.status === 'CANCELLED') continue;
        const s = new Date(it.scheduledAt).getTime();
        const e = s + (it.durationMinutes || 60) * 60_000;
        if (start < e && end > s) {
          const names = (it.participants ?? []).map((p) => p.name);
          const overlapUser = interviewers.find((u) => picked.includes(u.id) && (names.includes(u.name) || names.length === 0));
          if (overlapUser || picked.length === 0) {
            found.push({
              interviewerName: overlapUser?.name ?? names[0] ?? 'Người phỏng vấn',
              start: fmtTime(it.scheduledAt),
              end: fmtTime(new Date(e).toISOString()),
            });
          }
        }
      }
      setConflicts(found);
    })();
    return () => {
      cancelled = true;
    };
  }, [open, scheduledAt, durationMinutes, picked, existing, interviewers]);

  const mut = useMutation({
    mutationFn: (force: boolean) =>
      api.post('/interviews', {
        applicationId: applicationId || apps.data?.[0]?.id,
        roundName,
        format,
        scheduledAt: new Date(scheduledAt).toISOString(),
        durationMinutes,
        location: format === 'OFFLINE' ? location : undefined,
        meetingLink: format === 'ONLINE' ? `https://meet.talentvision.vn/${Math.random().toString(36).slice(2, 9)}` : undefined,
        interviewerIds: picked,
        force,
      }),
    onSuccess: () => {
      toast.success('Đã đặt lịch phỏng vấn & gửi thư mời kèm tệp .ics');
      onSaved();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const toggleUser = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Đặt lịch phỏng vấn"
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>
            Hủy
          </button>
          <button className="btn-primary" disabled={mut.isPending || !applicationId} onClick={() => mut.mutate(true)}>
            {mut.isPending && <Spinner />} {conflicts.length > 0 ? 'Xác nhận tiếp tục & gửi lời mời' : 'Gửi lời mời lịch phỏng vấn'}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        {!apps.isLoading && sortedApps.length === 0 ? (
          <EmptyState
            title="Chưa có ứng viên ở giai đoạn Sàng lọc / Phỏng vấn"
            hint="Hãy chuyển ứng viên sang Sàng lọc hoặc Phỏng vấn V1/V2 trên bảng Kanban trước khi đặt lịch."
            action={
              <button
                type="button"
                className="btn-primary btn-sm mt-2"
                onClick={() => {
                  onClose();
                  nav('/candidates');
                }}
              >
                Mở bảng Kanban <ArrowRight className="h-3.5 w-3.5" />
              </button>
            }
          />
        ) : (
          <>
            {conflicts.length > 0 && (
              <div className="warn-box flex items-start gap-2" role="alert">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
                <div className="text-xs">
                  <p className="font-semibold">Cảnh báo xung đột lịch phỏng vấn</p>
                  {conflicts.map((c, i) => (
                    <p key={i}>
                      Người phỏng vấn <b>{c.interviewerName}</b> đã có lịch họp khác vào lúc {c.start} – {c.end}. Bạn có muốn chọn khung giờ khác không?
                    </p>
                  ))}
                </div>
              </div>
            )}
            <Field label="Hồ sơ ứng viên *" hint="Chỉ hiển thị ứng viên đang ở Sàng lọc, Phỏng vấn V1 hoặc V2">
              <SearchableSelect
                options={appOptions}
                value={applicationId}
                onChange={setApplicationId}
                placeholder="Chọn ứng viên cần đặt lịch…"
                searchPlaceholder="Gõ tên, email hoặc vị trí…"
              />
            </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Vòng phỏng vấn">
            <select className="input" value={roundName} onChange={(e) => setRoundName(e.target.value)}>
              <option value="Phỏng vấn Vòng 1">Phỏng vấn Vòng 1</option>
              <option value="Phỏng vấn Vòng 2">Phỏng vấn Vòng 2</option>
            </select>
          </Field>
          <Field label="Hình thức">
            <select className="input" value={format} onChange={(e) => setFormat(e.target.value as 'ONLINE' | 'OFFLINE')}>
              <option value="ONLINE">Online qua Video Call</option>
              <option value="OFFLINE">Offline tại văn phòng</option>
            </select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Thời gian bắt đầu">
            <input className="input num" type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
          </Field>
          <Field label="Thời lượng">
            <select className="input num" value={durationMinutes} onChange={(e) => setDurationMinutes(+e.target.value)}>
              <option value={30}>30 phút</option>
              <option value={45}>45 phút</option>
              <option value={60}>60 phút</option>
            </select>
          </Field>
        </div>
        {format === 'OFFLINE' && (
          <Field label="Địa điểm phòng họp">
            <input className="input" value={location} onChange={(e) => setLocation(e.target.value)} />
          </Field>
        )}
            <Field label="Chọn người phỏng vấn (Hiring Manager / Chuyên viên kỹ thuật)">
              <div className="flex flex-wrap gap-2 pt-1">
                {interviewers.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => toggleUser(u.id)}
                    className={cx('rounded-lg border px-2.5 py-1 text-xs', picked.includes(u.id) ? 'border-accent bg-accent/15 text-accent' : 'border-line hover:bg-hover')}
                  >
                    {u.name} ({u.role})
                  </button>
                ))}
              </div>
            </Field>
          </>
        )}
      </div>
    </Modal>
  );
}

interface QuestionsResp {
  technical?: string[];
  experience?: string[];
  behavioral?: string[];
}

function ScorecardModal({ interview, onClose }: { interview: Interview; onClose: () => void }) {
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();

  const questions = useQuery({
    queryKey: ['interview-questions', interview.id],
    queryFn: () =>
      api.get<QuestionsResp>(`/interviews/${interview.id}/questions`).catch(() => ({
        technical: [
          'Hãy mô tả cách bạn thiết kế transaction và chống race-condition khi nhiều người dùng cùng cập nhật một bản ghi?',
          'Bạn xử lý tối ưu truy vấn chậm trên bảng hàng triệu dòng như thế nào?',
        ],
        experience: ['Dự án gần nhất bạn trực tiếp chịu trách nhiệm kiến trúc từ đầu đến khi go-live là gì?'],
        behavioral: ['Kể về một tình huống bạn bất đồng quan điểm kỹ thuật với Product/Tech Lead và cách giải quyết?'],
      })),
  });

  const evals = useQuery({
    queryKey: ['evaluations', interview.id],
    queryFn: () => api.list<Evaluation>(`/interviews/${interview.id}/evaluations`),
  });

  const [scores, setScores] = useState<Record<string, number>>({ technical: 4, problemSolving: 4, communication: 4, cultureFit: 4 });
  const [strengths, setStrengths] = useState('');
  const [weaknesses, setWeaknesses] = useState('');
  const [recommendation, setRecommendation] = useState<'RECOMMEND_HIRE' | 'HOLD' | 'REJECT'>('RECOMMEND_HIRE');
  const [unlockTarget, setUnlockTarget] = useState<Evaluation | null>(null);

  const submitMut = useMutation({
    mutationFn: () => api.post(`/interviews/${interview.id}/evaluations`, { scores, strengths, weaknesses, recommendation }),
    onSuccess: () => {
      toast.success('Đã nộp & khóa phiếu đánh giá');
      void qc.invalidateQueries({ queryKey: ['evaluations', interview.id] });
      void qc.invalidateQueries({ queryKey: ['interviews'] });
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const unlockMut = useMutation({
    mutationFn: (v: { id: string; reason: string }) =>
      api.post(`/evaluations/${v.id}/unlock`, { reason: v.reason }).catch(() => api.post(`/interviews/${interview.id}/evaluations/${v.id}/unlock`, { reason: v.reason })),
    onSuccess: () => {
      toast.success('Đã mở khóa phiếu đánh giá & ghi nhận nhật ký hệ thống');
      setUnlockTarget(null);
      void qc.invalidateQueries({ queryKey: ['evaluations', interview.id] });
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const myLocked = (evals.data ?? []).find((e) => e.isLocked && (!e.interviewerId || e.interviewerId === user?.id));

  return (
    <Modal open onClose={onClose} title={`Phỏng vấn & Đánh giá · ${interview.candidateName ?? interview.candidate?.fullName ?? ''}`} width="max-w-3xl">
      <div className="space-y-5">
        <div className="rounded-xl border border-line bg-bg p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              <Sparkles className="h-4 w-4 text-accent" /> Câu hỏi phỏng vấn gợi ý
            </span>
            <Badge className="bg-accent/15 text-accent">Tóm tắt AI</Badge>
          </div>
          <div className="grid gap-3 text-xs sm:grid-cols-3">
            <div>
              <p className="font-semibold text-accent">Kỹ thuật</p>
              <ul className="mt-1 list-inside list-disc space-y-1 text-mute">
                {(questions.data?.technical ?? []).map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-semibold text-accent">Kinh nghiệm</p>
              <ul className="mt-1 list-inside list-disc space-y-1 text-mute">
                {(questions.data?.experience ?? []).map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-semibold text-accent">Hành vi</p>
              <ul className="mt-1 list-inside list-disc space-y-1 text-mute">
                {(questions.data?.behavioral ?? []).map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {(evals.data ?? []).length > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-semibold">Phiếu đánh giá đã nộp ({evals.data?.length})</h4>
            {evals.data?.map((ev) => (
              <div key={ev.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-xs">
                <div>
                  <p className="font-medium">
                    {ev.interviewerName ?? 'Giám khảo'} · Điểm TB:{' '}
                    <span className="num text-accent">
                      {ev.totalScore ?? (Object.values(ev.scores ?? {}).reduce((a, b) => a + b, 0) / Math.max(1, Object.values(ev.scores ?? {}).length)).toFixed(1)}
                    </span>{' '}
                    / 5 · <Badge className="bg-hover text-ink">{ev.recommendation}</Badge>
                  </p>
                  {ev.strengths && <p className="mt-0.5 text-mute">Ưu: {ev.strengths}</p>}
                  {ev.weaknesses && <p className="text-mute">Nhược: {ev.weaknesses}</p>}
                </div>
                <div className="flex items-center gap-2">
                  {ev.isLocked ? (
                    <>
                      <Badge className="bg-hover text-mute">
                        <Lock className="h-3 w-3" /> Đã khóa (SUBMITTED)
                      </Badge>
                      {can.unlockScorecard(user?.role) && (
                        <button className="btn-ghost btn-sm" onClick={() => setUnlockTarget(ev)}>
                          <Unlock className="h-3.5 w-3.5" /> Mở khóa Scorecard
                        </button>
                      )}
                    </>
                  ) : (
                    <Badge className="bg-warn-bg text-warn">Đã mở khóa</Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {myLocked ? (
          <div className="warn-box text-xs">
            Phiếu đánh giá của bạn đã được khóa sau khi nộp. Nếu cần chỉnh sửa điểm, vui lòng liên hệ Recruiter hoặc Admin để mở khóa.
          </div>
        ) : (
          can.submitScorecard(user?.role) && (
            <div className="space-y-3 border-t border-line pt-4">
              <h4 className="text-sm font-semibold">Nhập phiếu đánh giá Scorecard (Thang điểm 1 – 5)</h4>
              <div className="grid gap-3 sm:grid-cols-2">
                {CRITERIA.map((c) => (
                  <div key={c.key} className="flex items-center justify-between rounded-lg border border-line px-3 py-2">
                    <span className="text-xs font-medium">{c.label}</span>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setScores({ ...scores, [c.key]: n })}
                          className={cx(
                            'num h-7 w-7 rounded text-xs font-semibold',
                            scores[c.key] === n ? 'bg-accent text-accent-ink' : 'bg-hover text-mute hover:text-ink',
                          )}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Nhận xét điểm mạnh">
                  <textarea className="input" rows={2} value={strengths} onChange={(e) => setStrengths(e.target.value)} />
                </Field>
                <Field label="Nhận xét điểm cần cải thiện">
                  <textarea className="input" rows={2} value={weaknesses} onChange={(e) => setWeaknesses(e.target.value)} />
                </Field>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Field label="Kết luận chung">
                  <select className="input w-56" value={recommendation} onChange={(e) => setRecommendation(e.target.value as 'RECOMMEND_HIRE' | 'HOLD' | 'REJECT')}>
                    <option value="RECOMMEND_HIRE">RECOMMEND_HIRE — Đề xuất tuyển</option>
                    <option value="HOLD">HOLD — Cân nhắc thêm</option>
                    <option value="REJECT">REJECT — Không đạt</option>
                  </select>
                </Field>
                <button className="btn-primary" disabled={submitMut.isPending} onClick={() => submitMut.mutate()}>
                  {submitMut.isPending && <Spinner />} Nộp phiếu đánh giá (Khóa điểm)
                </button>
              </div>
            </div>
          )
        )}
      </div>

      <ReasonModal
        open={!!unlockTarget}
        onClose={() => setUnlockTarget(null)}
        title="Mở khóa phiếu đánh giá đã nộp"
        label="Lý do mở khóa (ghi vào nhật ký hệ thống)"
        confirmLabel="Mở khóa"
        busy={unlockMut.isPending}
        onConfirm={(reason) => unlockTarget && unlockMut.mutate({ id: unlockTarget.id, reason })}
      />
    </Modal>
  );
}
export { Calendar };
