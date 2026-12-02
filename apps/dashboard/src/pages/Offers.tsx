import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ExternalLink,
  FilePlus2,
  GitBranch,
  Link2,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { api, CAREER_SITE_URL, errMsg, resolveAssetUrl } from '@/lib/api';
import { useAuth, useToast } from '@/lib/providers';
import { OFFER_STATUS_LABEL, type Application, type Offer, type OfferStatus, type Preboarding } from '@/lib/types';
import { can, fmtDate, fmtVnd } from '@/lib/format';
import {
  Async,
  Badge,
  ConfirmDeleteModal,
  CopyButton,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  ReasonModal,
  SearchableSelect,
  Spinner,
  Tabs,
} from '@/components/ui';

const statusTone: Record<OfferStatus, string> = {
  DRAFT: 'bg-hover text-mute',
  PENDING_APPROVAL: 'bg-warn-bg text-warn',
  PENDING_SPECIAL_APPROVAL: 'bg-danger-bg text-danger',
  APPROVED: 'bg-accent/15 text-accent',
  SENT: 'bg-accent/15 text-accent',
  ACCEPTED: 'bg-lime/15 text-lime',
  DECLINED: 'bg-danger-bg text-danger',
  EXPIRED: 'bg-hover text-mute',
};

const ACTIVE_OFFER_STATUSES: OfferStatus[] = [
  'DRAFT',
  'PENDING_APPROVAL',
  'PENDING_SPECIAL_APPROVAL',
  'APPROVED',
  'SENT',
  'ACCEPTED',
];

export default function Offers() {
  const [tab, setTab] = useState<'offers' | 'preboarding'>('offers');
  return (
    <div>
      <PageHeader
        title="Quản lý Offer, Hội nhập & Đồng bộ HRMS"
        subtitle="Kiểm tra vượt trần ngân sách tự động, đàm phán phiên bản Offer và đẩy hồ sơ nhân sự mới sang HRMS"
      />
      <Tabs
        tabs={[
          { id: 'offers', label: 'Thư mời nhận việc (Offers)' },
          { id: 'preboarding', label: 'Hội nhập, Checklist & Đồng bộ HRMS' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'offers' ? <OffersTab /> : <PreboardingTab />}
    </div>
  );
}

function OffersTab() {
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const prefillAppId = params.get('applicationId') ?? '';

  const q = useQuery({ queryKey: ['offers'], queryFn: () => api.list<Offer>('/offers') });
  const [createOpen, setCreateOpen] = useState(!!prefillAppId);
  const [reviseTarget, setReviseTarget] = useState<Offer | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Offer | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Offer | null>(null);
  const [preview, setPreview] = useState<Offer | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');

  useEffect(() => {
    if (prefillAppId) setCreateOpen(true);
  }, [prefillAppId]);

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['offers'] });
    void qc.invalidateQueries({ queryKey: ['applications'] });
  };

  const actMut = useMutation({
    mutationFn: (v: { id: string; path: string; body?: unknown }) => api.post(`/offers/${v.id}/${v.path}`, v.body),
    onSuccess: () => {
      toast.success('Đã cập nhật trạng thái Offer');
      setRejectTarget(null);
      refresh();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => api.del(`/offers/${id}`),
    onSuccess: () => {
      toast.success('Đã xóa thư mời nhận việc');
      setDeleteTarget(null);
      refresh();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const filtered = useMemo(() => {
    const raw = q.data ?? [];
    const s = search.trim().toLowerCase();
    return raw.filter((o) => {
      if (statusFilter && o.status !== statusFilter) return false;
      if (s && !`${o.candidateName ?? ''} ${o.jobTitle ?? ''}`.toLowerCase().includes(s)) return false;
      return true;
    });
  }, [q.data, search, statusFilter]);

  const closeCreate = () => {
    setCreateOpen(false);
    if (prefillAppId) {
      params.delete('applicationId');
      setParams(params);
    }
  };

  const previewUrl = preview ? `${CAREER_SITE_URL}/offer/${preview.secretToken ?? preview.id}` : '';

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <input
            className="input w-56"
            placeholder="Tìm ứng viên / vị trí…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="input w-48"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Lọc trạng thái Offer"
          >
            <option value="">Tất cả trạng thái</option>
            {(Object.keys(OFFER_STATUS_LABEL) as OfferStatus[]).map((st) => (
              <option key={st} value={st}>
                {OFFER_STATUS_LABEL[st]}
              </option>
            ))}
          </select>
        </div>
        {can.manageOffers(user?.role) && (
          <button className="btn-primary" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Tạo Offer mới
          </button>
        )}
      </div>

      <div className="card overflow-hidden">
        <Async q={q} isEmpty={() => filtered.length === 0} empty={<EmptyState title="Không có Offer phù hợp" />}>
          {() => (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-line">
                    <th className="th">Ứng viên / Vị trí</th>
                    <th className="th">Phiên bản</th>
                    <th className="th">Lương chính thức</th>
                    <th className="th">Thử việc</th>
                    <th className="th">Ngày đi làm / Hết hạn</th>
                    <th className="th">Trạng thái</th>
                    <th className="th text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filtered.map((o) => (
                    <tr key={o.id} className="hover:bg-hover">
                      <td className="td">
                        <p className="font-medium">{o.candidateName ?? 'Ứng viên'}</p>
                        <p className="text-xs text-mute">{o.jobTitle ?? '—'}</p>
                        {(o.negotiationNote || o.declineReason) && (
                          <p className="mt-1 inline-flex items-center gap-1 rounded bg-warn-bg px-2 py-0.5 text-[11px] text-warn">
                            <MessageSquare className="h-3 w-3 shrink-0" />
                            {o.negotiationNote || o.declineReason}
                          </p>
                        )}
                      </td>
                      <td className="td num text-xs">v{o.version ?? 1}.0</td>
                      <td className="td num">
                        {fmtVnd(o.baseSalary)}
                        {o.budgetExceeded && <Badge className="ml-1.5 bg-danger-bg text-danger">Vượt khung</Badge>}
                      </td>
                      <td className="td num text-xs text-mute">
                        {o.probationMonths ?? 2} tháng · {o.probationRate ?? 85}%
                      </td>
                      <td className="td num text-xs text-mute">
                        {fmtDate(o.startDate)} · hạn {fmtDate(o.expiresAt)}
                      </td>
                      <td className="td">
                        <Badge className={statusTone[o.status]}>{OFFER_STATUS_LABEL[o.status] ?? o.status}</Badge>
                      </td>
                      <td className="td text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <button className="btn-ghost btn-sm" onClick={() => setPreview(o)}>
                            <ExternalLink className="h-3.5 w-3.5" /> Link Offer
                          </button>
                          {o.status === 'DRAFT' && can.manageOffers(user?.role) && (
                            <button className="btn-primary btn-sm" onClick={() => actMut.mutate({ id: o.id, path: 'submit' })}>
                              <Send className="h-3.5 w-3.5" /> Trình duyệt
                            </button>
                          )}
                          {(o.status === 'PENDING_APPROVAL' || o.status === 'PENDING_SPECIAL_APPROVAL') && can.approveOffer(user?.role) && (
                            <>
                              <button
                                className="btn-primary btn-sm"
                                onClick={() => actMut.mutate({ id: o.id, path: 'decision', body: { action: 'APPROVE' } })}
                              >
                                <Check className="h-3.5 w-3.5" /> Duyệt
                              </button>
                              <button className="btn-danger btn-sm" onClick={() => setRejectTarget(o)}>
                                <XCircle className="h-3.5 w-3.5" /> Từ chối
                              </button>
                            </>
                          )}
                          {o.status === 'APPROVED' && can.manageOffers(user?.role) && (
                            <button className="btn-primary btn-sm" onClick={() => actMut.mutate({ id: o.id, path: 'send' })}>
                              <Send className="h-3.5 w-3.5" /> Gửi ứng viên
                            </button>
                          )}
                          {(o.status === 'SENT' || o.status === 'DECLINED') && can.manageOffers(user?.role) && (
                            <button
                              className="btn-ghost btn-sm"
                              onClick={() => setReviseTarget(o)}
                              title="Chỉnh sửa đãi ngộ & tạo phiên bản v+1"
                            >
                              <GitBranch className="h-3.5 w-3.5" /> Tạo v{(o.version ?? 1) + 1}.0
                            </button>
                          )}
                          {['DRAFT', 'PENDING_APPROVAL', 'PENDING_SPECIAL_APPROVAL', 'DECLINED', 'EXPIRED'].includes(o.status) &&
                            can.manageOffers(user?.role) && (
                              <button
                                className="btn-ghost btn-sm text-danger hover:bg-danger-bg"
                                onClick={() => setDeleteTarget(o)}
                                title="Xóa thư mời nhận việc chưa phát hành"
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Xóa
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

      <CreateOfferModal
        open={createOpen}
        prefillAppId={prefillAppId}
        existingOffers={q.data ?? []}
        onClose={closeCreate}
        onCreated={() => {
          closeCreate();
          refresh();
        }}
      />

      {reviseTarget && (
        <ReviseOfferModal
          offer={reviseTarget}
          onClose={() => setReviseTarget(null)}
          onSaved={() => {
            setReviseTarget(null);
            refresh();
          }}
        />
      )}

      <Modal open={!!preview} onClose={() => setPreview(null)} title="Liên kết Offer bảo mật cho ứng viên">
        {preview && (
          <div className="space-y-3 text-sm">
            <p className="text-xs text-mute">
              Ứng viên mở liên kết định danh độc nhất này trên Career Portal để Chấp nhận / Từ chối / Đề xuất thương lượng:
            </p>
            <div className="num rounded-lg border border-line bg-bg p-3 text-xs break-all">{previewUrl}</div>
            <div className="flex flex-wrap gap-2">
              <CopyButton text={previewUrl} label="Sao chép liên kết" className="border border-line" />
              <a href={previewUrl} target="_blank" rel="noreferrer" className="btn-primary btn-sm">
                <ExternalLink className="h-3.5 w-3.5" /> Mở trang ứng viên
              </a>
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-line pt-3 text-xs">
              <div>
                Lương cơ bản: <b className="num">{fmtVnd(preview.baseSalary)}</b>
              </div>
              <div>
                Phụ cấp: <b className="num">{fmtVnd(preview.allowance ?? 0)}</b>
              </div>
              <div>
                Thưởng: <b className="num">{fmtVnd(preview.bonus ?? 0)}</b>
              </div>
              <div>
                Phiên bản: <b className="num">v{preview.version ?? 1}.0</b>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ReasonModal
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        title="Từ chối phê duyệt Offer"
        label="Lý do từ chối"
        danger
        busy={actMut.isPending}
        onConfirm={(reason) => rejectTarget && actMut.mutate({ id: rejectTarget.id, path: 'decision', body: { action: 'REJECT', reason } })}
      />

      <ConfirmDeleteModal
        open={!!deleteTarget}
        title="Xóa thư mời nhận việc"
        description={
          <>
            Bạn có chắc chắn muốn xóa Offer <b>v{deleteTarget?.version ?? 1}.0</b> của ứng viên <b>{deleteTarget?.candidateName}</b> không?
          </>
        }
        confirmLabel="Xóa thư mời nhận việc"
        busy={deleteMut.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
      />
    </div>
  );
}

function CreateOfferModal({
  open,
  prefillAppId,
  existingOffers,
  onClose,
  onCreated,
}: {
  open: boolean;
  prefillAppId: string;
  existingOffers: Offer[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const nav = useNavigate();
  const toast = useToast();
  const apps = useQuery({
    queryKey: ['applications', 'stage=OFFER'],
    queryFn: () => api.list<Application>('/applications', { stage: 'OFFER' }),
    enabled: open,
  });

  const activeOfferAppIds = useMemo(
    () => new Set(existingOffers.filter((o) => ACTIVE_OFFER_STATUSES.includes(o.status) && o.applicationId).map((o) => o.applicationId!)),
    [existingOffers],
  );

  const offerStageApps = apps.data ?? [];
  const eligibleApps = useMemo(
    () => offerStageApps.filter((a) => !activeOfferAppIds.has(a.id)),
    [offerStageApps, activeOfferAppIds],
  );

  const [applicationId, setApplicationId] = useState(prefillAppId);
  const [baseSalary, setBaseSalary] = useState(32_000_000);
  const [allowance, setAllowance] = useState(2_000_000);
  const [bonus, setBonus] = useState(5_000_000);
  const [probationMonths, setProbationMonths] = useState(2);
  const [probationRate, setProbationRate] = useState(85);
  const [startDate, setStartDate] = useState('');
  const [expiresAt, setExpiresAt] = useState('');

  useEffect(() => {
    if (!open) return;
    if (prefillAppId && eligibleApps.some((a) => a.id === prefillAppId)) {
      setApplicationId(prefillAppId);
    } else if (!applicationId || !eligibleApps.some((a) => a.id === applicationId)) {
      setApplicationId(eligibleApps[0]?.id ?? '');
    }
  }, [open, prefillAppId, eligibleApps, applicationId]);

  const selectedApp = offerStageApps.find((a) => a.id === applicationId);
  const budgetCeiling = selectedApp?.job.requisitionMaxSalary ?? selectedApp?.job.salaryMax ?? null;
  const overBudget = budgetCeiling !== null && baseSalary > budgetCeiling;

  const options = useMemo(
    () =>
      offerStageApps.map((a) => {
        const hasActive = activeOfferAppIds.has(a.id);
        return {
          value: a.id,
          label: `${a.candidate.fullName} — ${a.job.title}`,
          sublabel: a.candidate.email,
          badge: hasActive ? 'Đã có Offer (dùng Tạo v2.0)' : 'Chờ soạn Offer',
          disabled: hasActive,
        };
      }),
    [offerStageApps, activeOfferAppIds],
  );

  const mut = useMutation({
    mutationFn: () =>
      api.post('/offers', {
        applicationId,
        baseSalary,
        allowance,
        bonus,
        probationMonths,
        probationRate,
        startDate: startDate || new Date(Date.now() + 14 * 86_400_000).toISOString(),
        expiresAt: expiresAt || new Date(Date.now() + 3 * 86_400_000).toISOString(),
      }),
    onSuccess: () => {
      toast.success(overBudget ? 'Đã tạo Offer (chuyển luồng Phê duyệt đặc biệt do vượt khung lương)' : 'Đã tạo Offer');
      onCreated();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const noEligible = !apps.isLoading && eligibleApps.length === 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Soạn thư mời nhận việc (Offer)"
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>
            Hủy
          </button>
          <button className="btn-primary" disabled={mut.isPending || !applicationId || noEligible} onClick={() => mut.mutate()}>
            {mut.isPending && <Spinner />} Lưu Offer
          </button>
        </>
      }
    >
      <div className="space-y-3">
        {noEligible ? (
          <EmptyState
            title="Chưa có ứng viên mới ở giai đoạn Offer"
            hint="Chỉ ứng viên đã được chuyển sang cột Offer trên bảng Kanban (và chưa có Offer đang hiệu lực) mới xuất hiện tại đây."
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
            {overBudget && budgetCeiling !== null && (
              <div className="alert-box flex items-start gap-2" role="alert">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
                <div className="text-xs">
                  <p className="font-semibold">Cảnh báo vượt trần ngân sách của vị trí {selectedApp?.job.title}</p>
                  <p>
                    Mức lương đề xuất ({fmtVnd(baseSalary)}) vượt khung tối đa đã duyệt ({fmtVnd(budgetCeiling)}). Khi trình duyệt, hệ thống sẽ tự động kích
                    hoạt luồng <b>Phê duyệt đặc biệt</b>.
                  </p>
                </div>
              </div>
            )}
            <Field
              label="Ứng viên ở giai đoạn Offer *"
              hint={budgetCeiling ? `Trần lương duyệt của vị trí này: ${fmtVnd(budgetCeiling)}` : 'Chỉ hiển thị ứng viên đang ở cột Offer trên Kanban'}
            >
              <SearchableSelect
                options={options}
                value={applicationId}
                onChange={setApplicationId}
                placeholder="Chọn ứng viên ở vòng Offer…"
                searchPlaceholder="Gõ tên, email hoặc vị trí…"
              />
            </Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Lương chính thức (VNĐ)">
                <input className="input num" type="number" step={1_000_000} value={baseSalary} onChange={(e) => setBaseSalary(+e.target.value)} />
              </Field>
              <Field label="Phụ cấp (VNĐ)">
                <input className="input num" type="number" step={500_000} value={allowance} onChange={(e) => setAllowance(+e.target.value)} />
              </Field>
              <Field label="Thưởng (VNĐ)">
                <input className="input num" type="number" step={1_000_000} value={bonus} onChange={(e) => setBonus(+e.target.value)} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Số tháng thử việc">
                <input className="input num" type="number" min={1} max={6} value={probationMonths} onChange={(e) => setProbationMonths(+e.target.value)} />
              </Field>
              <Field label="Hưởng lương thử việc (%)">
                <input className="input num" type="number" min={85} max={100} value={probationRate} onChange={(e) => setProbationRate(+e.target.value)} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Ngày bắt đầu đi làm">
                <input className="input" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </Field>
              <Field label="Thời hạn phản hồi Offer">
                <input className="input" type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
              </Field>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

function ReviseOfferModal({ offer, onClose, onSaved }: { offer: Offer; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [baseSalary, setBaseSalary] = useState(offer.baseSalary);
  const [allowance, setAllowance] = useState(offer.allowance ?? 0);
  const [bonus, setBonus] = useState(offer.bonus ?? 0);
  const [probationMonths, setProbationMonths] = useState(offer.probationMonths ?? 2);
  const [probationRate, setProbationRate] = useState(offer.probationRate ?? 85);
  const [startDate, setStartDate] = useState(offer.startDate?.slice(0, 10) ?? '');
  const [expiresAt, setExpiresAt] = useState('');
  const [note, setNote] = useState('');

  const overBudget = offer.budgetMax !== undefined && baseSalary > offer.budgetMax;

  const mut = useMutation({
    mutationFn: () =>
      api.post(`/offers/${offer.id}/revise`, {
        baseSalary,
        allowance,
        bonus,
        probationMonths,
        probationRate,
        startDate: startDate ? new Date(startDate).toISOString() : undefined,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined,
        note: note.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success(`Đã tạo phiên bản Offer v${(offer.version ?? 1) + 1}.0`);
      onSaved();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={`Đàm phán lại · Tạo Offer v${(offer.version ?? 1) + 1}.0 cho ${offer.candidateName ?? ''}`}
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>
            Hủy
          </button>
          <button className="btn-primary" disabled={mut.isPending} onClick={() => mut.mutate()}>
            {mut.isPending && <Spinner />} Lưu Offer v{(offer.version ?? 1) + 1}.0
          </button>
        </>
      }
    >
      <div className="space-y-3">
        {(offer.negotiationNote || offer.declineReason) && (
          <div className="warn-box text-xs">
            <p className="font-semibold">Phản hồi từ ứng viên (v{offer.version}.0)</p>
            <p className="mt-0.5">{offer.negotiationNote || offer.declineReason}</p>
          </div>
        )}
        {overBudget && offer.budgetMax !== undefined && (
          <div className="alert-box flex items-start gap-2 text-xs" role="alert">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
            <div>
              Mức lương mới ({fmtVnd(baseSalary)}) vượt trần ngân sách ({fmtVnd(offer.budgetMax)}). Bản v{(offer.version ?? 1) + 1}.0 sẽ cần{' '}
              <b>Phê duyệt đặc biệt</b>.
            </div>
          </div>
        )}
        <div className="grid grid-cols-3 gap-3">
          <Field label="Lương chính thức mới (VNĐ)">
            <input className="input num" type="number" step={1_000_000} value={baseSalary} onChange={(e) => setBaseSalary(+e.target.value)} />
          </Field>
          <Field label="Phụ cấp (VNĐ)">
            <input className="input num" type="number" step={500_000} value={allowance} onChange={(e) => setAllowance(+e.target.value)} />
          </Field>
          <Field label="Thưởng (VNĐ)">
            <input className="input num" type="number" step={1_000_000} value={bonus} onChange={(e) => setBonus(+e.target.value)} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Số tháng thử việc">
            <input className="input num" type="number" min={1} max={6} value={probationMonths} onChange={(e) => setProbationMonths(+e.target.value)} />
          </Field>
          <Field label="Hưởng lương thử việc (%)">
            <input className="input num" type="number" min={85} max={100} value={probationRate} onChange={(e) => setProbationRate(+e.target.value)} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Ngày bắt đầu đi làm">
            <input className="input" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </Field>
          <Field label="Thời hạn phản hồi mới">
            <input className="input" type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
          </Field>
        </div>
        <Field label="Ghi chú điều chỉnh (tuỳ chọn)">
          <textarea
            className="input"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="VD: Tăng phụ cấp ăn trưa + điều chỉnh lương theo trao đổi với HM…"
          />
        </Field>
      </div>
    </Modal>
  );
}

const DEFAULT_CHECKLIST: NonNullable<Preboarding['checklist']> = [
  { id: 'it-1', group: 'IT', label: 'Cấp tài khoản Email & SSO doanh nghiệp', done: true },
  { id: 'it-2', group: 'IT', label: 'Cấp phát Laptop & quyền truy cập VPN/Git', done: false },
  { id: 'ad-1', group: 'ADMIN', label: 'Làm thẻ ra vào tòa nhà & chỗ ngồi', done: true },
  { id: 'hr-1', group: 'HR', label: 'Chuẩn bị Hợp đồng thử việc & Welcome Kit', done: false },
];

function PreboardingTab() {
  const toast = useToast();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['preboarding'], queryFn: () => api.list<Preboarding>('/preboarding') });
  const [selected, setSelected] = useState<Preboarding | null>(null);

  const refresh = () => void qc.invalidateQueries({ queryKey: ['preboarding'] });

  const actMut = useMutation({
    mutationFn: (v: { id: string; action: 'verify' | 'sync-hrms' | 'retry-sync' }) => api.post(`/preboarding/${v.id}/${v.action}`),
    onSuccess: (_, v) => {
      toast.success(v.action === 'verify' ? 'Đã xác nhận hồ sơ hợp lệ' : 'Đã đồng bộ hồ sơ sang HRMS');
      refresh();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const checkMut = useMutation({
    mutationFn: (v: { id: string; items: NonNullable<Preboarding['checklist']> }) => api.patch(`/preboarding/${v.id}/checklist`, { items: v.items }),
    onSuccess: () => refresh(),
  });

  const preboardingUrl = (p: Preboarding) => `${CAREER_SITE_URL}/preboarding/${p.secretToken ?? p.id}`;

  return (
    <div className="space-y-4">
      <div className="card overflow-hidden">
        <Async q={q} isEmpty={(l) => l.length === 0} empty={<EmptyState title="Chưa có hồ sơ Pre-boarding" />}>
          {(list) => (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-line">
                    <th className="th">Nhân sự mới</th>
                    <th className="th">Vị trí</th>
                    <th className="th">Ngày nhận việc</th>
                    <th className="th">Mã nhân viên HRMS</th>
                    <th className="th">Trạng thái</th>
                    <th className="th text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {list.map((p) => (
                    <tr key={p.id} className="hover:bg-hover">
                      <td className="td font-medium">{p.candidateName ?? 'Ứng viên'}</td>
                      <td className="td text-mute">{p.jobTitle ?? '—'}</td>
                      <td className="td num text-xs">{fmtDate(p.startDate)}</td>
                      <td className="td num text-xs">{p.hrmsEmployeeId ?? '—'}</td>
                      <td className="td">
                        <Badge
                          className={
                            p.status === 'SYNCED_HRMS'
                              ? 'bg-lime/15 text-lime'
                              : p.status === 'SYNC_FAILED'
                                ? 'bg-danger-bg text-danger'
                                : 'bg-accent/15 text-accent'
                          }
                        >
                          {p.status}
                        </Badge>
                      </td>
                      <td className="td text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <CopyButton text={preboardingUrl(p)} label="Link nộp hồ sơ" />
                          <button className="btn-ghost btn-sm" onClick={() => setSelected(p)}>
                            <ShieldCheck className="h-3.5 w-3.5" /> Đối chiếu & Checklist
                          </button>
                          {p.status !== 'VERIFIED' && p.status !== 'SYNCED_HRMS' && (
                            <button className="btn-primary btn-sm" onClick={() => actMut.mutate({ id: p.id, action: 'verify' })}>
                              <CheckCircle2 className="h-3.5 w-3.5" /> Xác nhận hồ sơ
                            </button>
                          )}
                          {(p.status === 'VERIFIED' || p.status === 'DOCS_SUBMITTED') && (
                            <button className="btn-primary btn-sm" onClick={() => actMut.mutate({ id: p.id, action: 'sync-hrms' })}>
                              Đồng bộ sang HRMS
                            </button>
                          )}
                          {p.status === 'SYNC_FAILED' && (
                            <button className="btn-danger btn-sm" onClick={() => actMut.mutate({ id: p.id, action: 'retry-sync' })}>
                              <RefreshCw className="h-3.5 w-3.5" /> Thử lại DLQ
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

      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={`Đối chiếu giấy tờ & Checklist Onboarding · ${selected?.candidateName ?? ''}`}
        width="max-w-2xl"
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-bg px-3.5 py-2.5 text-xs">
              <span className="flex items-center gap-1.5 truncate text-mute">
                <Link2 className="h-3.5 w-3.5 shrink-0 text-accent" />
                <span className="num truncate">{preboardingUrl(selected)}</span>
              </span>
              <div className="flex items-center gap-1.5">
                <CopyButton text={preboardingUrl(selected)} label="Sao chép" />
                <a href={preboardingUrl(selected)} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">
                  <ExternalLink className="h-3.5 w-3.5" /> Mở
                </a>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-line bg-bg p-3.5 text-xs">
                <p className="mb-2 font-semibold text-accent">Thông tin khai báo (Mã hóa AES-256)</p>
                <p>
                  CCCD: <span className="num">{selected.identity?.cccdNumber ?? '001099******'}</span>
                </p>
                <p>
                  Ngân hàng: {selected.identity?.bankName ?? 'Vietcombank'} ·{' '}
                  <span className="num">{selected.identity?.bankAccount ?? '****8899'}</span>
                </p>
                <p>
                  Mã số thuế: <span className="num">{selected.identity?.taxCode ?? '8432******'}</span>
                </p>
              </div>
              <div className="rounded-xl border border-line bg-bg p-3.5 text-xs">
                <p className="mb-2 font-semibold text-accent">Tài liệu đính kèm</p>
                {(
                  selected.docs ?? [
                    { type: 'CCCD mặt trước/sau', fileName: 'cccd_verified.pdf', url: '/uploads/sample/cccd_verified.pdf' },
                    { type: 'Bằng cấp & Chứng chỉ', fileName: 'degree.pdf', url: '/uploads/sample/degree.pdf' },
                  ]
                ).map((d, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 py-1">
                    <span>{d.type}</span>
                    {d.url ? (
                      <a
                        href={resolveAssetUrl(d.url)}
                        target="_blank"
                        rel="noreferrer"
                        className="num text-accent hover:underline"
                      >
                        {d.fileName} ↗
                      </a>
                    ) : (
                      <span className="num text-mute">{d.fileName}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-sm font-semibold">Danh sách công việc chuẩn bị hội nhập (IT / Admin / HR)</h4>
              <div className="space-y-1.5">
                {(selected.checklist?.length ? selected.checklist : DEFAULT_CHECKLIST).map((item, idx, arr) => (
                  <label key={item.id} className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-xs">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={(e) => {
                          const next = arr.map((x, i) => (i === idx ? { ...x, done: e.target.checked } : x));
                          setSelected({ ...selected, checklist: next });
                          checkMut.mutate({ id: selected.id, items: next });
                        }}
                      />
                      <span className={item.done ? 'line-through text-mute' : ''}>{item.label}</span>
                    </span>
                    <Badge className="bg-hover text-mute">{item.group}</Badge>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
export { FilePlus2 };
