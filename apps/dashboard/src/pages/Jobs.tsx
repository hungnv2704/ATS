import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Pause, Play, Plus, Sparkles, Square, Trash2 } from 'lucide-react';
import { api, errMsg } from '@/lib/api';
import { useMaster } from '@/lib/hooks';
import { useAuth, useToast } from '@/lib/providers';
import type { JdCriteria, JobItem, JobStatus, Requisition } from '@/lib/types';
import { can, fmtDate, nameOf } from '@/lib/format';
import { Async, Badge, ConfirmDeleteModal, EmptyState, Field, Modal, PageHeader, Spinner } from '@/components/ui';

const statusLabel: Record<JobStatus, string> = {
  APPROVED: 'Đã duyệt',
  DRAFT: 'Nháp',
  OPEN: 'Đang mở',
  PAUSED: 'Tạm dừng',
  CLOSED: 'Đã đóng',
};
const statusTone: Record<JobStatus, string> = {
  APPROVED: 'bg-accent/15 text-accent',
  DRAFT: 'bg-hover text-mute',
  OPEN: 'bg-lime/15 text-lime',
  PAUSED: 'bg-warn-bg text-warn',
  CLOSED: 'bg-hover text-mute',
};

export default function Jobs() {
  const { user } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const prefillReqId = params.get('requisitionId') ?? '';
  const [filter, setFilter] = useState<string>('');
  const [deleteTarget, setDeleteTarget] = useState<JobItem | null>(null);
  const [editing, setEditing] = useState<Partial<JobItem> | null>(() =>
    prefillReqId ? { requisitionId: prefillReqId, employmentType: 'HYBRID', status: 'OPEN' } : null,
  );

  useEffect(() => {
    if (prefillReqId) {
      setEditing({ requisitionId: prefillReqId, employmentType: 'HYBRID', status: 'OPEN' });
    }
  }, [prefillReqId]);

  const closeEditor = () => {
    setEditing(null);
    if (prefillReqId) {
      params.delete('requisitionId');
      setParams(params);
    }
  };

  const q = useQuery({
    queryKey: ['jobs', filter],
    queryFn: () => api.list<JobItem>('/jobs', { status: filter || undefined }),
  });

  const refresh = () => void qc.invalidateQueries({ queryKey: ['jobs'] });

  const statusMut = useMutation({
    mutationFn: (v: { id: string; status: JobStatus }) =>
      api.post(`/jobs/${v.id}/status`, { status: v.status }).catch(() => api.patch(`/jobs/${v.id}`, { status: v.status })),
    onSuccess: () => {
      toast.success('Đã cập nhật trạng thái tin tuyển dụng');
      refresh();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const cloneMut = useMutation({
    mutationFn: (id: string) => api.post(`/jobs/${id}/clone`),
    onSuccess: () => {
      toast.success('Đã nhân bản tin tuyển dụng');
      refresh();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => api.del(`/jobs/${id}`),
    onSuccess: () => {
      toast.success('Đã xóa tin tuyển dụng');
      setDeleteTarget(null);
      refresh();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  return (
    <div>
      <PageHeader
        title="Tin tuyển dụng & Mô tả công việc"
        subtitle="Tạo tin từ đề xuất đã duyệt, soạn mô tả công việc và phân tích trọng số tiêu chí bằng AI"
        actions={
          <>
            <select className="input w-40" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Lọc trạng thái">
              <option value="">Tất cả trạng thái</option>
              <option value="OPEN">Đang mở</option>
              <option value="DRAFT">Nháp</option>
              <option value="PAUSED">Tạm dừng</option>
              <option value="CLOSED">Đã đóng</option>
            </select>
            {can.manageJobs(user?.role) && (
              <button className="btn-primary" onClick={() => setEditing({ employmentType: 'HYBRID', status: 'OPEN' })}>
                <Plus className="h-4 w-4" /> Tạo tin tuyển dụng
              </button>
            )}
          </>
        }
      />

      <div className="card overflow-hidden">
        <Async q={q} isEmpty={(l) => l.length === 0} empty={<EmptyState title="Chưa có tin tuyển dụng" />}>
          {(list) => (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-line">
                    <th className="th">Vị trí</th>
                    <th className="th">Phòng ban</th>
                    <th className="th">Địa điểm / Hình thức</th>
                    <th className="th">Phiên bản JD</th>
                    <th className="th">Hết hạn</th>
                    <th className="th">Trạng thái</th>
                    <th className="th text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {list.map((j) => (
                    <tr key={j.id} className="hover:bg-hover">
                      <td className="td">
                        <button className="text-left font-medium hover:text-accent" onClick={() => setEditing(j)}>
                          {j.title}
                        </button>
                        <p className="text-xs text-mute">
                          <button className="hover:underline" onClick={() => nav(`/candidates?jobId=${j.id}`)}>
                            Xem Kanban →
                          </button>
                        </p>
                      </td>
                      <td className="td text-mute">{nameOf(j.department)}</td>
                      <td className="td text-mute">
                        {nameOf(j.location)} · {j.employmentType ?? 'ONSITE'}
                      </td>
                      <td className="td num text-xs">v{j.jdVersion ?? 1}</td>
                      <td className="td num text-xs text-mute">{fmtDate(j.expiredDate)}</td>
                      <td className="td">
                        <Badge className={statusTone[j.status] ?? 'bg-hover text-mute'}>{statusLabel[j.status] ?? j.status}</Badge>
                      </td>
                      <td className="td text-right">
                        {can.manageJobs(user?.role) && (
                          <div className="inline-flex flex-wrap justify-end gap-1">
                            {j.status !== 'OPEN' && (
                              <button className="btn-ghost btn-sm" onClick={() => statusMut.mutate({ id: j.id, status: 'OPEN' })} title="Mở tuyển">
                                <Play className="h-3.5 w-3.5" /> Mở
                              </button>
                            )}
                            {j.status === 'OPEN' && (
                              <button className="btn-ghost btn-sm" onClick={() => statusMut.mutate({ id: j.id, status: 'PAUSED' })} title="Tạm dừng">
                                <Pause className="h-3.5 w-3.5" /> Tạm dừng
                              </button>
                            )}
                            {j.status !== 'CLOSED' && (
                              <button className="btn-ghost btn-sm" onClick={() => statusMut.mutate({ id: j.id, status: 'CLOSED' })} title="Đóng tin">
                                <Square className="h-3.5 w-3.5" /> Đóng
                              </button>
                            )}
                            <button className="btn-ghost btn-sm" onClick={() => cloneMut.mutate(j.id)} title="Nhân bản">
                              <Copy className="h-3.5 w-3.5" /> Clone
                            </button>
                            {(j.status === 'DRAFT' || j.status === 'CLOSED') && (j.applicationCount ?? 0) === 0 && (
                              <button
                                className="btn-ghost btn-sm text-danger hover:bg-danger-bg"
                                onClick={() => setDeleteTarget(j)}
                                title="Xóa tin tuyển dụng chưa có hồ sơ"
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Xóa
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Async>
      </div>

      <ConfirmDeleteModal
        open={!!deleteTarget}
        title="Xóa tin tuyển dụng"
        description={
          <>
            Bạn có chắc chắn muốn xóa tin tuyển dụng <b>{deleteTarget?.title}</b> không?
          </>
        }
        confirmLabel="Xóa tin tuyển dụng"
        busy={deleteMut.isPending}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
      />

      {editing && (
        <JobEditorModal
          initial={editing}
          onClose={closeEditor}
          onSaved={() => {
            closeEditor();
            refresh();
          }}
        />
      )}
    </div>
  );
}

function JobEditorModal({ initial, onClose, onSaved }: { initial: Partial<JobItem>; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const isEdit = !!initial.id;
  const reqs = useQuery({ queryKey: ['requisitions'], queryFn: () => api.list<Requisition>('/requisitions') });
  const approvedReqs = (reqs.data ?? []).filter((r) => r.status === 'APPROVED');
  const locations = useMaster('locations');
  const levels = useMaster('levels');
  const depts = useMaster('departments');

  const [requisitionId, setRequisitionId] = useState(initial.requisitionId ?? '');
  const [title, setTitle] = useState(initial.title ?? '');
  const [departmentId, setDepartmentId] = useState(typeof initial.department === 'object' && initial.department ? initial.department.id : '');
  const [locationId, setLocationId] = useState(typeof initial.location === 'object' && initial.location ? initial.location.id : '');
  const [levelId, setLevelId] = useState(typeof initial.level === 'object' && initial.level ? initial.level.id : '');
  const [employmentType, setEmploymentType] = useState<'ONSITE' | 'HYBRID' | 'REMOTE'>(initial.employmentType ?? 'HYBRID');
  const [headcount, setHeadcount] = useState(1);
  const [salaryMin, setSalaryMin] = useState<number | undefined>(initial.minSalary ?? undefined);
  const [salaryMax, setSalaryMax] = useState<number | undefined>(initial.maxSalary ?? undefined);
  const [expiredDate, setExpiredDate] = useState(initial.expiredDate?.slice(0, 10) ?? '');

  const applyRequisition = (r: Requisition) => {
    setTitle(r.title);
    const deptId = r.departmentId ?? (typeof r.department === 'object' && r.department ? r.department.id : '');
    if (deptId) setDepartmentId(deptId);
    if (r.locationId) setLocationId(r.locationId);
    if (r.levelId) setLevelId(r.levelId);
    if (r.employmentType) setEmploymentType(r.employmentType);
    if (r.headcount) setHeadcount(r.headcount);
    if (r.minSalary != null) setSalaryMin(r.minSalary);
    if (r.maxSalary != null) setSalaryMax(r.maxSalary);
  };

  useEffect(() => {
    if (!isEdit && requisitionId && !title && approvedReqs.length > 0) {
      const r = approvedReqs.find((x) => x.id === requisitionId);
      if (r) applyRequisition(r);
    }
  }, [isEdit, requisitionId, title, approvedReqs]);
  const [description, setDescription] = useState(
    initial.description ?? '• Thiết kế và phát triển dịch vụ backend hiệu năng cao\n• Phối hợp cùng Product & Design xây dựng tính năng mới',
  );
  const [requirements, setRequirements] = useState(
    initial.requirements ?? '• 3+ năm kinh nghiệm TypeScript, Node.js, PostgreSQL\n• Hiểu biết về kiến trúc hệ thống, REST API, Docker\n• Ưu tiên có kinh nghiệm Redis, AWS',
  );
  const [benefits, setBenefits] = useState(initial.benefits ?? '• Lương tháng 13 + thưởng hiệu quả\n• Bảo hiểm sức khỏe toàn diện, MacBook cấp riêng');
  const [criteria, setCriteria] = useState<JdCriteria>(
    initial.criteria ?? {
      mustHave: [
        { skill: 'TypeScript / Node.js', weight: 40 },
        { skill: 'SQL & Thiết kế CSDL', weight: 30 },
      ],
      niceToHave: [{ skill: 'Docker / Cloud', weight: 30 }],
    },
  );

  const aiMut = useMutation({
    mutationFn: async (): Promise<JdCriteria> => {
      try {
        return await api.post<JdCriteria>('/jobs/analyze-jd', { title, description, requirements });
      } catch {
        // Fallback local heuristic if AI endpoint is unavailable
        const tokens = `${description}\n${requirements}`
          .split(/[,•\n;/]+/)
          .map((s) => s.trim())
          .filter((s) => s.length >= 3 && s.length <= 45);
        const must = tokens.slice(0, 3).map((skill, i) => ({ skill, weight: i === 0 ? 35 : 25 }));
        const nice = tokens.slice(3, 5).map((skill) => ({ skill, weight: 10 }));
        return { mustHave: must.length ? must : criteria.mustHave, niceToHave: nice };
      }
    },
    onSuccess: (res) => {
      setCriteria({ mustHave: res.mustHave ?? [], niceToHave: res.niceToHave ?? [] });
      toast.success('Đã trích xuất tiêu chí Must-have & Nice-to-have từ JD');
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const saveMut = useMutation({
    mutationFn: () => {
      const payload = {
        requisitionId: requisitionId || approvedReqs[0]?.id || undefined,
        title: title.trim(),
        departmentId: departmentId || depts.data?.[0]?.id,
        locationId: locationId || locations.data?.[0]?.id,
        levelId: levelId || levels.data?.[0]?.id,
        employmentType,
        headcount,
        salaryMin,
        salaryMax,
        expiredDate: expiredDate || undefined,
        description,
        requirements,
        benefits,
        criteria,
        status: initial.status ?? 'OPEN',
      };
      return isEdit ? api.patch(`/jobs/${initial.id}`, payload) : api.post('/jobs', payload);
    },
    onSuccess: () => {
      toast.success(isEdit ? 'Đã lưu thay đổi JD (tăng phiên bản)' : 'Đã tạo tin tuyển dụng');
      onSaved();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const insertBullet = (setter: (fn: (s: string) => string) => void) => setter((s) => `${s}${s.endsWith('\n') || !s ? '' : '\n'}• `);

  return (
    <Modal
      open
      onClose={onClose}
      title={isEdit ? `Chỉnh sửa JD · ${initial.title}` : 'Tạo tin tuyển dụng từ đề xuất đã duyệt'}
      width="max-w-3xl"
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>
            Hủy
          </button>
          <button className="btn-primary" disabled={!title.trim() || saveMut.isPending} onClick={() => saveMut.mutate()}>
            {saveMut.isPending && <Spinner />} Lưu tin tuyển dụng
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {!isEdit && (
          <Field label="Đề xuất tuyển dụng đã duyệt" hint="Chọn đề xuất đã phê duyệt để tự động điền chức danh & phòng ban">
            <select
              className="input"
              value={requisitionId}
              onChange={(e) => {
                const id = e.target.value;
                setRequisitionId(id);
                const r = approvedReqs.find((x) => x.id === id);
                if (r) applyRequisition(r);
              }}
            >
              <option value="">-- Chọn đề xuất đã duyệt --</option>
              {approvedReqs.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title} ({nameOf(r.department)} · {r.headcount} người)
                </option>
              ))}
            </select>
          </Field>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tiêu đề vị trí *">
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="VD: Backend Developer" />
          </Field>
          <Field label="Hình thức làm việc">
            <select className="input" value={employmentType} onChange={(e) => setEmploymentType(e.target.value as 'ONSITE' | 'HYBRID' | 'REMOTE')}>
              <option value="ONSITE">Onsite tại văn phòng</option>
              <option value="HYBRID">Hybrid linh hoạt</option>
              <option value="REMOTE">Remote từ xa</option>
            </select>
          </Field>
          <Field label="Phòng ban">
            <select className="input" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
              {(depts.data ?? []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Địa điểm">
            <select className="input" value={locationId} onChange={(e) => setLocationId(e.target.value)}>
              {(locations.data ?? []).map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Cấp bậc">
            <select className="input" value={levelId} onChange={(e) => setLevelId(e.target.value)}>
              {(levels.data ?? []).map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Ngày hết hạn nhận hồ sơ">
            <input className="input" type="date" value={expiredDate} onChange={(e) => setExpiredDate(e.target.value)} />
          </Field>
        </div>

        <Field label="Mô tả công việc (Job Description)">
          <div className="mb-1 flex gap-1">
            <button type="button" className="btn-ghost btn-sm" onClick={() => insertBullet(setDescription)}>
              + Dòng gạch đầu dòng
            </button>
          </div>
          <textarea className="input" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>

        <Field label="Yêu cầu ứng viên (Requirements)">
          <div className="mb-1 flex items-center justify-between">
            <button type="button" className="btn-ghost btn-sm" onClick={() => insertBullet(setRequirements)}>
              + Dòng gạch đầu dòng
            </button>
            <button type="button" className="btn-primary btn-sm" onClick={() => aiMut.mutate()} disabled={aiMut.isPending}>
              {aiMut.isPending ? <Spinner /> : <Sparkles className="h-3.5 w-3.5" />} Phân tích JD bằng AI
            </button>
          </div>
          <textarea className="input" rows={4} value={requirements} onChange={(e) => setRequirements(e.target.value)} />
        </Field>

        <Field label="Quyền lợi (Benefits)">
          <textarea className="input" rows={3} value={benefits} onChange={(e) => setBenefits(e.target.value)} />
        </Field>

        <div className="rounded-xl border border-line bg-bg p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold">Tiêu chí chấm điểm phù hợp</p>
              <p className="text-xs text-mute">Có thể chỉnh sửa kỹ năng và trọng số trước khi lưu</p>
            </div>
            <Badge className="bg-accent/15 text-accent">Tóm tắt AI</Badge>
          </div>
          <CriteriaGroup
            title="Bắt buộc (Must-have)"
            items={criteria.mustHave}
            onChange={(mustHave) => setCriteria({ ...criteria, mustHave })}
          />
          <div className="mt-3">
            <CriteriaGroup
              title="Ưu tiên (Nice-to-have)"
              items={criteria.niceToHave}
              onChange={(niceToHave) => setCriteria({ ...criteria, niceToHave })}
            />
          </div>
        </div>
      </div>
    </Modal>
  );
}

function CriteriaGroup({
  title,
  items,
  onChange,
}: {
  title: string;
  items: { skill: string; weight: number }[];
  onChange: (next: { skill: string; weight: number }[]) => void;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-xs font-medium text-mute">{title}</span>
        <button type="button" className="text-xs text-accent hover:underline" onClick={() => onChange([...items, { skill: '', weight: 15 }])}>
          + Thêm tiêu chí
        </button>
      </div>
      <div className="space-y-1.5">
        {items.map((it, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <input
              className="input flex-1"
              value={it.skill}
              placeholder="Tên kỹ năng / tiêu chí"
              onChange={(e) => onChange(items.map((x, i) => (i === idx ? { ...x, skill: e.target.value } : x)))}
            />
            <input
              className="input num w-24"
              type="number"
              min={1}
              max={100}
              value={it.weight}
              aria-label="Trọng số"
              onChange={(e) => onChange(items.map((x, i) => (i === idx ? { ...x, weight: +e.target.value } : x)))}
            />
            <span className="text-xs text-mute">%</span>
            <button
              type="button"
              className="rounded p-1.5 text-mute hover:bg-hover hover:text-danger"
              onClick={() => onChange(items.filter((_, i) => i !== idx))}
              aria-label="Xóa tiêu chí"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
