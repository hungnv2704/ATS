import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Briefcase, Check, Plus, RotateCcw, Send, Trash2, XCircle } from 'lucide-react';
import { api, errMsg } from '@/lib/api';
import { useMaster } from '@/lib/hooks';
import { useAuth, useToast } from '@/lib/providers';
import { REQ_STATUS_LABEL, type ReqStatus, type Requisition } from '@/lib/types';
import { can, fmtDate, fmtVnd, nameOf } from '@/lib/format';
import { Async, Badge, ConfirmDeleteModal, EmptyState, Field, Modal, PageHeader, ReasonModal, Spinner } from '@/components/ui';

const statusTone: Record<ReqStatus, string> = {
  DRAFT: 'bg-hover text-mute',
  PENDING_L1: 'bg-warn-bg text-warn',
  PENDING_L2: 'bg-warn-bg text-warn',
  APPROVED: 'bg-lime/15 text-lime',
  NEED_REVISION: 'bg-accent/15 text-accent',
  REJECTED: 'bg-danger-bg text-danger',
};

export default function Requisitions() {
  const { user } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const depts = useMaster('departments');
  const q = useQuery({ queryKey: ['requisitions'], queryFn: () => api.list<Requisition>('/requisitions') });

  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<Requisition | null>(null);
  const [decisionModal, setDecisionModal] = useState<{ req: Requisition; action: 'REQUEST_REVISION' | 'REJECT' } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Requisition | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const filtered = useMemo(() => {
    const raw = q.data ?? [];
    const s = search.trim().toLowerCase();
    return raw.filter((r) => {
      if (statusFilter && r.status !== statusFilter) return false;
      if (s && !`${r.title} ${nameOf(r.department)} ${r.reason ?? ''}`.toLowerCase().includes(s)) return false;
      return true;
    });
  }, [q.data, search, statusFilter]);

  const refresh = () => void qc.invalidateQueries({ queryKey: ['requisitions'] });

  const submitMut = useMutation({
    mutationFn: (id: string) => api.post(`/requisitions/${id}/submit`),
    onSuccess: () => {
      toast.success('Đã gửi đề xuất phê duyệt');
      refresh();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const decisionMut = useMutation({
    mutationFn: (v: { id: string; action: 'APPROVE' | 'REQUEST_REVISION' | 'REJECT'; reason?: string }) =>
      api.post(`/requisitions/${v.id}/decision`, { action: v.action, reason: v.reason }),
    onSuccess: (_, v) => {
      toast.success(v.action === 'APPROVE' ? 'Đã phê duyệt đề xuất' : v.action === 'REQUEST_REVISION' ? 'Đã yêu cầu bổ sung' : 'Đã từ chối đề xuất');
      setDecisionModal(null);
      refresh();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => api.del(`/requisitions/${id}`),
    onSuccess: () => {
      toast.success('Đã xóa đề xuất tuyển dụng');
      setDeleteTarget(null);
      refresh();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  return (
    <div>
      <PageHeader
        title="Đề xuất tuyển dụng"
        subtitle="Quy trình phê duyệt hai cấp và kiểm soát định biên ngân sách"
        actions={
          <>
            <input
              className="input w-48"
              placeholder="Tìm vị trí / phòng ban…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="input w-44"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Lọc trạng thái đề xuất"
            >
              <option value="">Tất cả trạng thái</option>
              {(Object.keys(REQ_STATUS_LABEL) as ReqStatus[]).map((st) => (
                <option key={st} value={st}>
                  {REQ_STATUS_LABEL[st]}
                </option>
              ))}
            </select>
            {can.manageRequisitions(user?.role) && (
              <button className="btn-primary" onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" /> Tạo đề xuất
              </button>
            )}
          </>
        }
      />

      <div className="card overflow-hidden">
        <Async q={q} isEmpty={() => filtered.length === 0} empty={<EmptyState title="Không có đề xuất tuyển dụng phù hợp" />}>
          {() => (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-line">
                    <th className="th">Vị trí đề xuất</th>
                    <th className="th">Phòng ban</th>
                    <th className="th">Số lượng</th>
                    <th className="th">Khung lương</th>
                    <th className="th">Ngày cần người</th>
                    <th className="th">Trạng thái</th>
                    <th className="th text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filtered.map((r) => {
                    const awaitingApproval = r.status === 'PENDING_L1' || r.status === 'PENDING_L2';
                    return (
                      <tr key={r.id} className="hover:bg-hover">
                        <td className="td">
                          <button className="text-left font-medium hover:text-accent" onClick={() => setSelected(r)}>
                            {r.title}
                          </button>
                          {r.reason && <p className="truncate text-xs text-mute max-w-xs">{r.reason}</p>}
                        </td>
                        <td className="td text-mute">{nameOf(r.department)}</td>
                        <td className="td num">{r.headcount}</td>
                        <td className="td num text-xs">
                          {fmtVnd(r.minSalary)} – {fmtVnd(r.maxSalary)}
                        </td>
                        <td className="td num text-xs text-mute">{fmtDate(r.targetDate)}</td>
                        <td className="td">
                          <Badge className={statusTone[r.status]}>{REQ_STATUS_LABEL[r.status] ?? r.status}</Badge>
                        </td>
                        <td className="td text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            {r.status === 'APPROVED' && can.manageJobs(user?.role) && (
                              <button className="btn-primary btn-sm" onClick={() => nav(`/jobs?requisitionId=${r.id}`)}>
                                <Briefcase className="h-3.5 w-3.5" /> Tạo tin tuyển dụng
                              </button>
                            )}
                            {(r.status === 'DRAFT' || r.status === 'NEED_REVISION') && can.manageRequisitions(user?.role) && (
                              <button className="btn-ghost btn-sm" onClick={() => submitMut.mutate(r.id)} disabled={submitMut.isPending}>
                                <Send className="h-3.5 w-3.5" /> Gửi duyệt
                              </button>
                            )}
                            {awaitingApproval && can.approveRequisition(user?.role) && (
                              <>
                                <button
                                  className="btn-primary btn-sm"
                                  onClick={() => decisionMut.mutate({ id: r.id, action: 'APPROVE' })}
                                  disabled={decisionMut.isPending}
                                >
                                  <Check className="h-3.5 w-3.5" /> Phê duyệt
                                </button>
                                <button className="btn-ghost btn-sm" onClick={() => setDecisionModal({ req: r, action: 'REQUEST_REVISION' })}>
                                  <RotateCcw className="h-3.5 w-3.5" /> Yêu cầu bổ sung
                                </button>
                                <button className="btn-danger btn-sm" onClick={() => setDecisionModal({ req: r, action: 'REJECT' })}>
                                  <XCircle className="h-3.5 w-3.5" /> Từ chối
                                </button>
                              </>
                            )}
                            {['DRAFT', 'NEED_REVISION', 'REJECTED'].includes(r.status) && can.manageRequisitions(user?.role) && (
                              <button
                                className="btn-ghost btn-sm text-danger hover:bg-danger-bg"
                                onClick={() => setDeleteTarget(r)}
                                title="Xóa đề xuất tuyển dụng"
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Xóa
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Async>
      </div>

      <CreateReqModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        departments={depts.data ?? []}
        onCreated={() => {
          setCreateOpen(false);
          refresh();
        }}
      />

      <Modal open={!!selected} onClose={() => setSelected(null)} title={selected?.title ?? 'Chi tiết đề xuất'}>
        {selected && (
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-xs text-mute">Phòng ban</span>
                <p className="font-medium">{nameOf(selected.department)}</p>
              </div>
              <div>
                <span className="text-xs text-mute">Trạng thái</span>
                <p>
                  <Badge className={statusTone[selected.status]}>{REQ_STATUS_LABEL[selected.status]}</Badge>
                </p>
              </div>
              <div>
                <span className="text-xs text-mute">Số lượng cần tuyển</span>
                <p className="num font-medium">{selected.headcount}</p>
              </div>
              <div>
                <span className="text-xs text-mute">Khung lương đề xuất</span>
                <p className="num">
                  {fmtVnd(selected.minSalary)} – {fmtVnd(selected.maxSalary)}
                </p>
              </div>
            </div>
            <div>
              <span className="text-xs text-mute">Lý do tuyển dụng</span>
              <p className="mt-0.5">{selected.reason || '—'}</p>
            </div>
            <div>
              <span className="text-xs text-mute">Lịch sử phê duyệt</span>
              {(selected.approvalHistory ?? []).length === 0 ? (
                <p className="mt-1 text-xs text-mute">Chưa có lịch sử phê duyệt</p>
              ) : (
                <ul className="mt-1.5 space-y-1.5">
                  {selected.approvalHistory?.map((h, i) => (
                    <li key={i} className="rounded-lg border border-line px-3 py-2 text-xs">
                      <span className="font-medium">{h.action}</span> · {h.by ?? 'Người duyệt'} · <span className="num text-mute">{fmtDate(h.at)}</span>
                      {h.reason && <p className="mt-0.5 text-mute">Ghi chú: {h.reason}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ReasonModal
        open={!!decisionModal}
        onClose={() => setDecisionModal(null)}
        title={decisionModal?.action === 'REJECT' ? 'Từ chối đề xuất tuyển dụng' : 'Yêu cầu bổ sung thông tin'}
        label={decisionModal?.action === 'REJECT' ? 'Lý do từ chối' : 'Nội dung cần bổ sung'}
        confirmLabel={decisionModal?.action === 'REJECT' ? 'Xác nhận từ chối' : 'Gửi yêu cầu'}
        danger={decisionModal?.action === 'REJECT'}
        busy={decisionMut.isPending}
        onConfirm={(reason) => decisionModal && decisionMut.mutate({ id: decisionModal.req.id, action: decisionModal.action, reason })}
      />

      <ConfirmDeleteModal
        open={!!deleteTarget}
        title="Xóa đề xuất tuyển dụng"
        description={
          <>
            Bạn có chắc chắn muốn xóa đề xuất <b>{deleteTarget?.title}</b> không?
          </>
        }
        confirmLabel="Xóa đề xuất tuyển dụng"
        busy={deleteMut.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
      />
    </div>
  );
}

function CreateReqModal({
  open,
  onClose,
  departments,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  departments: { id: string; name: string }[];
  onCreated: () => void;
}) {
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [headcount, setHeadcount] = useState(1);
  const [minSalary, setMinSalary] = useState(20_000_000);
  const [maxSalary, setMaxSalary] = useState(35_000_000);
  const [targetDate, setTargetDate] = useState('');
  const [reason, setReason] = useState('');
  const [submitNow, setSubmitNow] = useState(true);

  const mut = useMutation({
    mutationFn: async () => {
      const created = await api.post<Requisition>('/requisitions', {
        title: title.trim(),
        departmentId: departmentId || departments[0]?.id,
        headcount,
        minSalary,
        maxSalary,
        targetDate: targetDate || undefined,
        reason: reason.trim(),
        submit: submitNow,
      });
      if (submitNow && created?.id && created.status === 'DRAFT') {
        await api.post(`/requisitions/${created.id}/submit`).catch(() => undefined);
      }
    },
    onSuccess: () => {
      toast.success('Đã tạo đề xuất tuyển dụng');
      setTitle('');
      setReason('');
      onCreated();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const invalid = !title.trim() || maxSalary < minSalary || headcount < 1;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Tạo đề xuất tuyển dụng mới"
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>
            Hủy
          </button>
          <button className="btn-primary" disabled={invalid || mut.isPending} onClick={() => mut.mutate()}>
            {mut.isPending && <Spinner />} {submitNow ? 'Tạo & gửi duyệt' : 'Lưu nháp'}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Chức danh cần tuyển *">
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="VD: Senior Backend Engineer" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Phòng ban">
            <select className="input" value={departmentId || departments[0]?.id || ''} onChange={(e) => setDepartmentId(e.target.value)}>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Số lượng (headcount)">
            <input className="input num" type="number" min={1} value={headcount} onChange={(e) => setHeadcount(+e.target.value)} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Lương tối thiểu (VNĐ)">
            <input className="input num" type="number" step={1_000_000} value={minSalary} onChange={(e) => setMinSalary(+e.target.value)} />
          </Field>
          <Field label="Lương tối đa (VNĐ)" error={maxSalary < minSalary ? 'Phải ≥ lương tối thiểu' : undefined}>
            <input className="input num" type="number" step={1_000_000} value={maxSalary} onChange={(e) => setMaxSalary(+e.target.value)} />
          </Field>
        </div>
        <Field label="Ngày dự kiến cần nhân sự">
          <input className="input" type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
        </Field>
        <Field label="Lý do tuyển dụng (thay thế / mở rộng)">
          <textarea className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Mở rộng đội ngũ sản phẩm Q4…" />
        </Field>
        <label className="flex items-center gap-2 text-xs text-mute">
          <input type="checkbox" checked={submitNow} onChange={(e) => setSubmitNow(e.target.checked)} /> Gửi phê duyệt cấp 1 ngay sau khi tạo
        </label>
      </div>
    </Modal>
  );
}
