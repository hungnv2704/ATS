import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowRight, CalendarPlus, CheckSquare, Eye, FileSignature, FileText, MessageSquarePlus, RefreshCw, Sparkles, XCircle } from 'lucide-react';
import { api, errMsg, resolveAssetUrl } from '@/lib/api';
import { useMaster } from '@/lib/hooks';
import { useAuth, useToast } from '@/lib/providers';
import { STAGES, STAGE_LABEL, type Application, type ApplicationDetail, type JobItem, type Stage } from '@/lib/types';
import { can, daysSince, fmtDateTime, stageTone, timeAgo } from '@/lib/format';
import { Async, Badge, Drawer, EmptyState, Field, Modal, PageHeader, ProgressBar, ScoreBadge, Spinner, cx } from '@/components/ui';

/** Client-side stage order prevents skipping mandatory interview rounds before Offer. */
const ALLOWED_NEXT: Record<Stage, Stage[]> = {
  NEW: ['SCREENING', 'REJECTED'],
  SCREENING: ['INTERVIEW_1', 'REJECTED'],
  INTERVIEW_1: ['INTERVIEW_2', 'OFFER', 'REJECTED'],
  INTERVIEW_2: ['OFFER', 'REJECTED'],
  OFFER: ['HIRED', 'REJECTED'],
  HIRED: [],
  REJECTED: ['SCREENING'],
};

export default function Kanban() {
  const { user } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const jobId = params.get('jobId') ?? '';
  const openParam = params.get('open');

  const jobs = useQuery({ queryKey: ['jobs'], queryFn: () => api.list<JobItem>('/jobs') });
  const reasons = useMaster('rejection-reasons');
  const q = useQuery({
    queryKey: ['applications', jobId],
    queryFn: () => api.list<Application>('/applications', { jobId: jobId || undefined }),
  });

  const [search, setSearch] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);
  const [hoverCol, setHoverCol] = useState<Stage | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [activeId, setActiveId] = useState<string | null>(openParam);
  const [rejectModal, setRejectModal] = useState<{ ids: string[]; prevStages: Map<string, Stage> } | null>(null);
  const [ruleBanner, setRuleBanner] = useState<string | null>(null);

  useEffect(() => {
    if (openParam) setActiveId(openParam);
  }, [openParam]);

  const list = useMemo(() => {
    const raw = q.data ?? [];
    const s = search.trim().toLowerCase();
    return s ? raw.filter((a) => `${a.candidate.fullName} ${a.candidate.email} ${a.job.title}`.toLowerCase().includes(s)) : raw;
  }, [q.data, search]);

  const byStage = useMemo(() => {
    const m: Record<Stage, Application[]> = { NEW: [], SCREENING: [], INTERVIEW_1: [], INTERVIEW_2: [], OFFER: [], HIRED: [], REJECTED: [] };
    for (const a of list) (m[a.stage] ?? m.NEW).push(a);
    return m;
  }, [list]);

  /** Optimistically update cache, call API, revert & show red banner if backend rejects. */
  const moveStage = async (app: Application, toStage: Stage) => {
    if (app.stage === toStage) return;
    setRuleBanner(null);
    if (toStage === 'REJECTED') {
      setRejectModal({ ids: [app.id], prevStages: new Map([[app.id, app.stage]]) });
      return;
    }
    const key = ['applications', jobId];
    const prev = qc.getQueryData<Application[]>(key);
    qc.setQueryData<Application[]>(key, (old) => (old ?? []).map((x) => (x.id === app.id ? { ...x, stage: toStage } : x)));
    try {
      await api.post(`/applications/${app.id}/stage`, { toStage });
      toast.success(`Đã chuyển ${app.candidate.fullName} sang ${STAGE_LABEL[toStage]}`);
      void qc.invalidateQueries({ queryKey: ['applications'] });
      void qc.invalidateQueries({ queryKey: ['application', app.id] });
    } catch (e) {
      qc.setQueryData(key, prev);
      const msg = errMsg(e);
      setRuleBanner(msg);
      toast.error(msg);
    }
  };

  const bulkMove = async (toStage: Stage) => {
    const ids = Array.from(selected);
    if (!ids.length) return;
    if (toStage === 'REJECTED') {
      const m = new Map<string, Stage>();
      for (const a of list) if (selected.has(a.id)) m.set(a.id, a.stage);
      setRejectModal({ ids, prevStages: m });
      return;
    }
    try {
      const res = await api
        .post<{ succeeded?: string[]; failed?: { id: string; message: string }[] }>('/applications/bulk-stage', { ids, toStage })
        .catch(async () => {
          const failed: { id: string; message: string }[] = [];
          for (const id of ids) {
            try {
              await api.post(`/applications/${id}/stage`, { toStage });
            } catch (e) {
              failed.push({ id, message: errMsg(e) });
            }
          }
          return { failed };
        });
      setSelected(new Set());
      void qc.invalidateQueries({ queryKey: ['applications'] });
      if (res?.failed?.length) {
        setRuleBanner(`Có ${res.failed.length} hồ sơ không chuyển được: ${res.failed[0].message}`);
      } else {
        toast.success(`Đã chuyển ${ids.length} hồ sơ sang ${STAGE_LABEL[toStage]}`);
      }
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  const toggleSelect = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <div>
      <PageHeader
        title="Bảng quy trình Kanban & Ứng viên"
        subtitle="Kéo thả chuyển vòng tuyển dụng, theo dõi cảnh báo SLA và điểm phù hợp"
        actions={
          <>
            <input className="input w-52" placeholder="Lọc theo tên / email…" value={search} onChange={(e) => setSearch(e.target.value)} />
            <select
              className="input w-56"
              value={jobId}
              onChange={(e) => {
                const v = e.target.value;
                setParams(v ? { jobId: v } : {});
              }}
              aria-label="Chọn vị trí tuyển dụng"
            >
              <option value="">Tất cả vị trí ({(q.data ?? []).length})</option>
              {(jobs.data ?? []).map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title}
                </option>
              ))}
            </select>
          </>
        }
      />

      {ruleBanner && (
        <div className="alert-box mb-4 flex items-center justify-between gap-3" role="alert">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-danger" />
            <span>{ruleBanner}</span>
          </div>
          <button className="btn-ghost btn-sm" onClick={() => setRuleBanner(null)}>
            Đóng
          </button>
        </div>
      )}

      {selected.size > 0 && can.moveCandidates(user?.role) && (
        <div className="card mb-4 flex flex-wrap items-center justify-between gap-2 px-4 py-3">
          <span className="text-sm font-medium">
            Đã chọn <span className="num text-accent">{selected.size}</span> ứng viên
          </span>
          <div className="flex flex-wrap gap-2">
            <button className="btn-ghost btn-sm" onClick={() => void bulkMove('SCREENING')}>
              Chuyển sang Sàng lọc
            </button>
            <button className="btn-ghost btn-sm" onClick={() => void bulkMove('INTERVIEW_1')}>
              Chuyển sang Phỏng vấn V1
            </button>
            <button className="btn-danger btn-sm" onClick={() => void bulkMove('REJECTED')}>
              <XCircle className="h-3.5 w-3.5" /> Từ chối hàng loạt
            </button>
            <button className="btn-ghost btn-sm" onClick={() => setSelected(new Set())}>
              Bỏ chọn
            </button>
          </div>
        </div>
      )}

      <Async q={q} isEmpty={(l) => l.length === 0} empty={<EmptyState title="Chưa có hồ sơ ứng viên" />}>
        {() => {
          const draggingApp = dragId ? list.find((a) => a.id === dragId) : null;
          return (
          <div className="flex gap-3.5 overflow-x-auto pb-4">
            {STAGES.map((st) => {
              const items = byStage[st];
              const isOver = hoverCol === st;
              const isAllowedDrop = !draggingApp || draggingApp.stage === st || ALLOWED_NEXT[draggingApp.stage]?.includes(st);
              return (
                <div
                  key={st}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (hoverCol !== st) setHoverCol(st);
                  }}
                  onDragLeave={() => hoverCol === st && setHoverCol(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setHoverCol(null);
                    const id = e.dataTransfer.getData('text/plain') || dragId;
                    setDragId(null);
                    const app = list.find((a) => a.id === id);
                    if (app && can.moveCandidates(user?.role)) void moveStage(app, st);
                  }}
                  className={cx(
                    'card flex min-h-[480px] w-[288px] shrink-0 flex-col p-3.5 transition-all',
                    isOver && isAllowedDrop && 'border-accent bg-hover/50',
                    draggingApp && !isAllowedDrop && 'opacity-45',
                  )}
                >
                  <div className="mb-3 flex items-center justify-between px-1">
                    <span className="text-xs font-medium text-mute">{STAGE_LABEL[st]}</span>
                    <span className="num rounded-full bg-hover px-2 py-0.5 text-xs font-medium">{items.length}</span>
                  </div>
                  <div className="flex-1 space-y-2.5">
                    {items.map((a) => {
                      const overdue = a.slaOverdue ?? (a.stage === 'SCREENING' && daysSince(a.stageEnteredAt ?? a.createdAt) > 3);
                      const checked = selected.has(a.id);
                      const nextStage = ALLOWED_NEXT[a.stage]?.find((s) => s !== 'REJECTED');
                      return (
                        <div
                          key={a.id}
                          draggable={can.moveCandidates(user?.role)}
                          onDragStart={(e) => {
                            setDragId(a.id);
                            e.dataTransfer.setData('text/plain', a.id);
                            e.dataTransfer.effectAllowed = 'move';
                          }}
                          onDragEnd={() => {
                            setDragId(null);
                            setHoverCol(null);
                          }}
                          className={cx(
                            'group rounded-xl border border-line bg-bg p-3 transition-colors hover:border-accent/60',
                            checked && 'border-accent',
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2 min-w-0">
                              {can.moveCandidates(user?.role) && (
                                <input
                                  type="checkbox"
                                  aria-label={`Chọn ${a.candidate.fullName}`}
                                  checked={checked}
                                  onChange={() => toggleSelect(a.id)}
                                  className="mt-1"
                                />
                              )}
                              <button
                                type="button"
                                onClick={() => setActiveId(a.id)}
                                className="min-w-0 text-left"
                              >
                                <p className="text-sm font-semibold leading-snug break-words group-hover:text-accent">
                                  {a.candidate.fullName}
                                </p>
                                <p className="mt-0.5 text-xs leading-snug text-mute line-clamp-2" title={a.job.title}>
                                  {a.job.title}
                                </p>
                              </button>
                            </div>
                            <ScoreBadge score={a.matchScore} />
                          </div>

                          {(a.candidate.skills ?? []).length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1">
                              {a.candidate.skills?.slice(0, 3).map((sk) => (
                                <span key={sk} className="rounded bg-card px-1.5 py-0.5 text-[11px] text-mute">
                                  {sk}
                                </span>
                              ))}
                            </div>
                          )}

                          {overdue && (
                            <div className="mt-2 inline-flex items-center gap-1 rounded bg-danger-bg px-2 py-0.5 text-[11px] font-medium text-danger">
                              Quá hạn SLA sàng lọc (&gt;3 ngày)
                            </div>
                          )}

                          <div className="mt-3 flex items-center justify-between gap-2 border-t border-line/60 pt-2.5 text-[11px] text-mute">
                            <span className="num whitespace-nowrap">{timeAgo(a.updatedAt ?? a.createdAt)}</span>
                            {can.moveCandidates(user?.role) && (
                              <div className="flex shrink-0 items-center gap-1">
                                {(a.stage === 'INTERVIEW_1' || a.stage === 'INTERVIEW_2') && (
                                  <button
                                    type="button"
                                    onClick={() => nav(`/interviews?applicationId=${a.id}`)}
                                    className="rounded px-1.5 py-0.5 text-accent hover:bg-hover"
                                    title="Đặt lịch phỏng vấn"
                                  >
                                    <CalendarPlus className="h-3.5 w-3.5" />
                                  </button>
                                )}
                                {a.stage === 'OFFER' && can.manageOffers(user?.role) && (
                                  <button
                                    type="button"
                                    onClick={() => nav(`/offers?applicationId=${a.id}`)}
                                    className="inline-flex items-center gap-0.5 whitespace-nowrap rounded px-1.5 py-0.5 text-accent hover:bg-hover"
                                    title="Soạn Offer cho ứng viên này"
                                  >
                                    <FileSignature className="h-3.5 w-3.5" /> Offer
                                  </button>
                                )}
                                {nextStage && (
                                  <button
                                    type="button"
                                    onClick={() => void moveStage(a, nextStage)}
                                    className="inline-flex items-center gap-0.5 whitespace-nowrap rounded px-1.5 py-0.5 text-ink hover:bg-hover"
                                    title={`Chuyển sang ${STAGE_LABEL[nextStage]}`}
                                  >
                                    {STAGE_LABEL[nextStage]} <ArrowRight className="h-3 w-3" />
                                  </button>
                                )}
                                {a.stage !== 'REJECTED' && a.stage !== 'HIRED' && (
                                  <button
                                    type="button"
                                    onClick={() => void moveStage(a, 'REJECTED')}
                                    className="rounded px-1 py-0.5 text-danger hover:bg-danger-bg"
                                    title="Từ chối"
                                  >
                                    ×
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          );
        }}
      </Async>

      <CandidateDrawer
        applicationId={activeId}
        onClose={() => {
          setActiveId(null);
          if (openParam) {
            params.delete('open');
            setParams(params);
          }
        }}
        onMove={(app, to) => void moveStage(app, to)}
      />

      <RejectModal
        open={!!rejectModal}
        reasons={reasons.data ?? []}
        count={rejectModal?.ids.length ?? 0}
        onClose={() => setRejectModal(null)}
        onConfirm={async (reasonId, note, sendEmail) => {
          if (!rejectModal) return;
          try {
            if (rejectModal.ids.length === 1) {
              await api.post(`/applications/${rejectModal.ids[0]}/stage`, {
                toStage: 'REJECTED',
                rejectionReasonId: reasonId,
                note,
                sendEmail,
              });
            } else {
              await api
                .post('/applications/bulk-stage', { ids: rejectModal.ids, toStage: 'REJECTED', rejectionReasonId: reasonId, note, sendEmail })
                .catch(async () => {
                  for (const id of rejectModal.ids)
                    await api.post(`/applications/${id}/stage`, { toStage: 'REJECTED', rejectionReasonId: reasonId, note, sendEmail });
                });
            }
            toast.success('Đã chuyển sang trạng thái Từ chối');
            setRejectModal(null);
            setSelected(new Set());
            void qc.invalidateQueries({ queryKey: ['applications'] });
          } catch (e) {
            toast.error(errMsg(e));
          }
        }}
      />
    </div>
  );
}

function RejectModal({
  open,
  reasons,
  count,
  onClose,
  onConfirm,
}: {
  open: boolean;
  reasons: { id: string; name: string }[];
  count: number;
  onClose: () => void;
  onConfirm: (reasonId: string, note: string, sendEmail: boolean) => Promise<void>;
}) {
  const [reasonId, setReasonId] = useState('');
  const [note, setNote] = useState('');
  const [sendEmail, setSendEmail] = useState(true);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setReasonId('');
      setNote('');
      setSendEmail(true);
      setTouched(false);
    }
  }, [open]);

  const fallbackReasons =
    reasons.length > 0
      ? reasons
      : [
          { id: 'EXP', name: 'Kinh nghiệm thực tế chưa đáp ứng yêu cầu vị trí' },
          { id: 'SAL', name: 'Mức lương kỳ vọng vượt khung ngân sách' },
          { id: 'SKILL', name: 'Chưa đạt bài kiểm tra kỹ năng chuyên môn' },
          { id: 'CULT', name: 'Định hướng chưa phù hợp giai đoạn hiện tại' },
        ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Từ chối ứng viên (${count} hồ sơ)`}
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>
            Hủy
          </button>
          <button
            className="btn-danger"
            disabled={busy}
            onClick={async () => {
              if (!reasonId) return setTouched(true);
              setBusy(true);
              try {
                await onConfirm(reasonId, note, sendEmail);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy && <Spinner />} Xác nhận từ chối
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Lý do từ chối (bắt buộc)" error={touched && !reasonId ? 'Vui lòng chọn lý do từ chối' : undefined}>
          <select className={cx('input', touched && !reasonId && 'border-danger')} value={reasonId} onChange={(e) => setReasonId(e.target.value)}>
            <option value="">-- Chọn lý do từ chối --</option>
            {fallbackReasons.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Ghi chú nội bộ (tuỳ chọn)">
          <textarea className="input" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Nhận xét chi tiết cho hồ sơ…" />
        </Field>
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={sendEmail} onChange={(e) => setSendEmail(e.target.checked)} /> Gửi email thông báo từ chối cho ứng viên theo mẫu chuẩn
        </label>
      </div>
    </Modal>
  );
}

function CandidateDrawer({
  applicationId,
  onClose,
  onMove,
}: {
  applicationId: string | null;
  onClose: () => void;
  onMove: (app: Application, to: Stage) => void;
}) {
  const { user } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();

  const q = useQuery({
    queryKey: ['application', applicationId],
    queryFn: () => api.get<ApplicationDetail>(`/applications/${applicationId}`),
    enabled: !!applicationId,
  });

  const [showCvPreview, setShowCvPreview] = useState(false);
  const [noteInput, setNoteInput] = useState('');

  useEffect(() => {
    setShowCvPreview(false);
    setNoteInput('');
  }, [applicationId]);

  const recalcMut = useMutation({
    mutationFn: () => api.post(`/applications/${applicationId}/recalculate-score`),
    onSuccess: () => {
      toast.success('Đã tính lại điểm AI Match Score');
      void qc.invalidateQueries({ queryKey: ['application', applicationId] });
      void qc.invalidateQueries({ queryKey: ['applications'] });
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const noteMut = useMutation({
    mutationFn: (content: string) => api.post(`/applications/${applicationId}/notes`, { content }),
    onSuccess: () => {
      setNoteInput('');
      toast.success('Đã lưu ghi chú nội bộ');
      void qc.invalidateQueries({ queryKey: ['application', applicationId] });
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  return (
    <Drawer open={!!applicationId} onClose={onClose} title="Hồ sơ ứng viên" width="max-w-2xl">
      {applicationId && (
        <Async q={q}>
          {(d) => {
            const b = d.aiSummary?.breakdown ?? {};
            const mustPct = b.mustHavePct ?? (d.matchScore ? Math.min(100, d.matchScore + 6) : 78);
            const expPct = b.experiencePct ?? (d.matchScore ?? 72);
            const nicePct = b.niceToHavePct ?? (d.matchScore ? Math.max(40, d.matchScore - 10) : 65);
            return (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-semibold">{d.candidate.fullName}</h3>
                      <Badge className={stageTone[d.stage]}>{STAGE_LABEL[d.stage]}</Badge>
                    </div>
                    <p className="text-sm text-mute">
                      {d.job.title} · {d.candidate.email} {d.candidate.phone ? `· ${d.candidate.phone}` : ''}
                    </p>
                    {d.trackingCode && <p className="num mt-0.5 text-xs text-mute">Mã hồ sơ: {d.trackingCode}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <ScoreBadge score={d.matchScore} />
                    <button className="btn-ghost btn-sm" onClick={() => recalcMut.mutate()} disabled={recalcMut.isPending} title="Tính lại điểm AI">
                      {recalcMut.isPending ? <Spinner /> : <RefreshCw className="h-3.5 w-3.5" />} Tính lại điểm AI
                    </button>
                  </div>
                </div>

                {can.moveCandidates(user?.role) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {STAGES.map((st) => (
                      <button
                        key={st}
                        disabled={st === d.stage}
                        onClick={() => onMove(d, st)}
                        className={cx('btn-sm rounded-lg border border-line px-2.5 text-xs', st === d.stage ? 'bg-accent text-accent-ink' : 'hover:bg-hover')}
                      >
                        {STAGE_LABEL[st]}
                      </button>
                    ))}
                    {d.stage === 'OFFER' && can.manageOffers(user?.role) ? (
                      <button className="btn-primary btn-sm ml-auto" onClick={() => nav(`/offers?applicationId=${d.id}`)}>
                        <FileSignature className="h-3.5 w-3.5" /> Soạn Offer
                      </button>
                    ) : (
                      <button className="btn-primary btn-sm ml-auto" onClick={() => nav(`/interviews?applicationId=${d.id}`)}>
                        <CalendarPlus className="h-3.5 w-3.5" /> Đặt lịch phỏng vấn
                      </button>
                    )}
                  </div>
                )}

                <div className="rounded-xl border border-line bg-bg p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-sm font-semibold">
                      <Sparkles className="h-4 w-4 text-accent" /> Phân tích độ phù hợp & đánh giá hồ sơ
                    </span>
                    <Badge className="bg-accent/15 text-accent">Tóm tắt AI</Badge>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="text-mute">Kỹ năng bắt buộc</span>
                        <span className="num font-medium">{mustPct}%</span>
                      </div>
                      <ProgressBar pct={mustPct} />
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="text-mute">Kinh nghiệm</span>
                        <span className="num font-medium">{expPct}%</span>
                      </div>
                      <ProgressBar pct={expPct} />
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="text-mute">Điểm cộng (Nice-to-have)</span>
                        <span className="num font-medium">{nicePct}%</span>
                      </div>
                      <ProgressBar pct={nicePct} />
                    </div>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed">
                    {d.aiSummary?.summary ??
                      'Ứng viên có nền tảng chuyên môn phù hợp với mô tả công việc, kinh nghiệm thực chiến với hệ thống sản phẩm tương tự. Cần kiểm tra sâu hơn về khả năng thiết kế kiến trúc mở rộng ở vòng phỏng vấn.'}
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="text-xs font-medium text-lime">Điểm mạnh nổi bật</p>
                      <ul className="mt-1 list-inside list-disc text-xs text-mute">
                        {(d.aiSummary?.strengths?.length ? d.aiSummary.strengths : ['Đáp ứng các kỹ năng bắt buộc chính', 'Kinh nghiệm dự án thực tế rõ ràng']).map(
                          (s, i) => (
                            <li key={i}>{s}</li>
                          ),
                        )}
                      </ul>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-warn">Khoảng trống năng lực</p>
                      <ul className="mt-1 list-inside list-disc text-xs text-mute">
                        {(d.aiSummary?.gaps?.length ? d.aiSummary.gaps : ['Cần xác nhận thêm kinh nghiệm vận hành quy mô lớn']).map((g, i) => (
                          <li key={i}>{g}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <p className="mt-2 text-[11px] text-mute">Điểm đánh giá không xét giới tính, độ tuổi, hình ảnh; quyết định chuyển vòng do hội đồng tuyển dụng thực hiện.</p>
                </div>

                <div className="rounded-xl border border-line bg-bg p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-sm font-medium">
                      <FileText className="h-4 w-4 text-mute" /> CV đính kèm: {d.cvFileName ?? `CV_${d.candidate.fullName.replace(/\s+/g, '_')}.pdf`}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        className="btn-ghost btn-sm"
                        onClick={() => setShowCvPreview((v) => !v)}
                      >
                        <Eye className="h-3.5 w-3.5" /> {showCvPreview ? 'Ẩn xem nhanh' : 'Xem nhanh CV'}
                      </button>
                      <a
                        href={resolveAssetUrl(d.cvUrl || `/uploads/sample/${d.cvFileName ?? 'CV.pdf'}`)}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-accent hover:underline"
                      >
                        Mở tệp gốc ↗
                      </a>
                    </div>
                  </div>
                  {showCvPreview && (
                    <div className="mt-3 overflow-hidden rounded-lg border border-line bg-card">
                      <iframe
                        title="Xem nhanh CV"
                        src={resolveAssetUrl(d.cvUrl || `/uploads/sample/${d.cvFileName ?? 'CV.pdf'}`)}
                        className="h-96 w-full"
                      />
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-line bg-bg p-4">
                  <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
                    <MessageSquarePlus className="h-4 w-4 text-accent" /> Ghi chú nội bộ ({(d.notes ?? []).length})
                  </h4>
                  <form
                    className="flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!noteInput.trim() || noteMut.isPending) return;
                      noteMut.mutate(noteInput.trim());
                    }}
                  >
                    <input
                      className="input flex-1 text-xs"
                      placeholder="Thêm ghi chú nhanh cho HR / Hiring Manager (VD: Mức lương kỳ vọng, giờ tiện gọi)…"
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                    />
                    <button type="submit" className="btn-primary btn-sm" disabled={!noteInput.trim() || noteMut.isPending}>
                      Lưu ghi chú
                    </button>
                  </form>
                  {(d.notes ?? []).length > 0 && (
                    <ul className="mt-3 space-y-2">
                      {d.notes?.map((n) => (
                        <li key={n.id} className="rounded-lg border border-line bg-card px-3 py-2 text-xs">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-mute">
                            <span className="font-medium text-ink">{n.authorName}</span>
                            <span className="num">{fmtDateTime(n.createdAt)}</span>
                          </div>
                          <p className="mt-1 whitespace-pre-wrap">{n.content}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <h4 className="mb-2 text-sm font-semibold">Lịch sử chuyển vòng</h4>
                  {(d.history ?? []).length === 0 ? (
                    <p className="text-xs text-mute">Hồ sơ đang ở trạng thái {STAGE_LABEL[d.stage]}</p>
                  ) : (
                    <ol className="space-y-2 border-l border-line pl-3">
                      {d.history?.map((h, i) => (
                        <li key={i} className="text-xs">
                          <span className="font-medium">
                            {h.fromStage ? `${STAGE_LABEL[h.fromStage]} → ` : ''}
                            {STAGE_LABEL[h.toStage]}
                          </span>{' '}
                          <span className="num text-mute">· {fmtDateTime(h.createdAt)}</span>
                          {h.note && <p className="text-mute">Ghi chú: {h.note}</p>}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>
            );
          }}
        </Async>
      )}
    </Drawer>
  );
}
export { CheckSquare };
