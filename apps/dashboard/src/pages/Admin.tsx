import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DatabaseBackup, Plus, Save, Shield } from 'lucide-react';
import { api, asList, errMsg } from '@/lib/api';
import { useMaster, useUsers, type MasterKind, type UserLite } from '@/lib/hooks';
import { useAuth, useToast } from '@/lib/providers';
import { ROLE_LABEL, type Role } from '@/lib/types';
import { can, fmtDateTime } from '@/lib/format';
import { Async, Badge, EmptyState, Field, Modal, PageHeader, Spinner, Tabs } from '@/components/ui';

type TabId = 'users' | 'master' | 'sla' | 'emails' | 'audit';

export default function Admin() {
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState<TabId>('users');
  const [confirmReset, setConfirmReset] = useState(false);

  const resetMut = useMutation({
    mutationFn: () => api.post('/admin/reset-sample-data'),
    onSuccess: () => {
      toast.success('Đã khôi phục dữ liệu mặc định');
      setConfirmReset(false);
      void qc.invalidateQueries();
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  return (
    <div>
      <PageHeader
        title="Cấu hình hệ thống, Phân quyền & Nhật ký"
        subtitle="Quản lý người dùng, danh mục chuẩn, ngưỡng SLA, mẫu email song ngữ và nhật ký hệ thống"
        actions={
          <button className="btn-danger" onClick={() => setConfirmReset(true)}>
            <DatabaseBackup className="h-4 w-4" /> Khôi phục dữ liệu mặc định
          </button>
        }
      />

      {!can.admin(user?.role) && (
        <div className="warn-box mb-4 flex items-center gap-2 text-xs">
          <Shield className="h-4 w-4 shrink-0 text-warn" />
          Bạn đang đăng nhập với vai trò <b>{user ? ROLE_LABEL[user.role] : ''}</b>. Các thao tác chỉnh sửa cấu hình yêu cầu quyền <b>Admin</b>.
        </div>
      )}

      <Tabs
        tabs={[
          { id: 'users', label: 'Người dùng & Phân quyền' },
          { id: 'master', label: 'Danh mục chuẩn' },
          { id: 'sla', label: 'Cấu hình SLA & Phê duyệt' },
          { id: 'emails', label: 'Mẫu Email song ngữ' },
          { id: 'audit', label: 'Nhật ký hệ thống' },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'users' && <UsersTab />}
      {tab === 'master' && <MasterTab />}
      {tab === 'sla' && <SlaTab />}
      {tab === 'emails' && <EmailTemplatesTab />}
      {tab === 'audit' && <AuditTab />}

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Khôi phục dữ liệu mặc định"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setConfirmReset(false)}>
              Hủy
            </button>
            <button className="btn-danger" disabled={resetMut.isPending} onClick={() => resetMut.mutate()}>
              {resetMut.isPending && <Spinner />} Xác nhận khôi phục
            </button>
          </>
        }
      >
        <p className="text-sm text-mute">
          Thao tác này sẽ xóa các thay đổi thử nghiệm và nạp lại bộ dữ liệu chuẩn ban đầu (6 tài khoản theo 5 vai trò, 3 đề xuất tuyển dụng, 3 vị trí mở và 20 hồ sơ ứng viên).
        </p>
      </Modal>
    </div>
  );
}

function UsersTab() {
  const toast = useToast();
  const qc = useQueryClient();
  const q = useUsers();
  const [addOpen, setAddOpen] = useState(false);

  const patchMut = useMutation({
    mutationFn: (v: { id: string; role?: Role; isActive?: boolean }) => api.patch(`/users/${v.id}`, v),
    onSuccess: () => {
      toast.success('Đã cập nhật phân quyền người dùng & ghi Audit Log');
      void qc.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button className="btn-primary" onClick={() => setAddOpen(true)}>
          <Plus className="h-4 w-4" /> Thêm người dùng
        </button>
      </div>
      <div className="card overflow-hidden">
        <Async q={q} isEmpty={(l) => l.length === 0} empty={<EmptyState title="Chưa có người dùng" />}>
          {(list) => (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-line">
                    <th className="th">Họ tên</th>
                    <th className="th">Email</th>
                    <th className="th">Vai trò (RBAC)</th>
                    <th className="th">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {list.map((u: UserLite) => (
                    <tr key={u.id} className="hover:bg-hover">
                      <td className="td font-medium">{u.name}</td>
                      <td className="td text-mute">{u.email}</td>
                      <td className="td">
                        <select
                          className="input w-48"
                          value={u.role}
                          onChange={(e) => patchMut.mutate({ id: u.id, role: e.target.value as Role })}
                          aria-label={`Vai trò của ${u.name}`}
                        >
                          {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABEL[r]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="td">
                        <button
                          className="btn-ghost btn-sm"
                          onClick={() => patchMut.mutate({ id: u.id, isActive: u.isActive === false })}
                        >
                          {u.isActive === false ? <Badge className="bg-danger-bg text-danger">Đã khóa</Badge> : <Badge className="bg-lime/15 text-lime">Đang hoạt động</Badge>}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Async>
      </div>

      <CreateUserModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreated={() => {
          setAddOpen(false);
          void qc.invalidateQueries({ queryKey: ['users'] });
        }}
      />
    </div>
  );
}

function CreateUserModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('RECRUITER');
  const mut = useMutation({
    mutationFn: () => api.post('/users', { name: name.trim(), email: email.trim(), role, password: 'Password123!' }),
    onSuccess: () => {
      toast.success('Đã tạo tài khoản người dùng');
      setName('');
      setEmail('');
      onCreated();
    },
    onError: (e) => toast.error(errMsg(e)),
  });
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Thêm tài khoản nội bộ"
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>
            Hủy
          </button>
          <button className="btn-primary" disabled={!name.trim() || !email.trim() || mut.isPending} onClick={() => mut.mutate()}>
            {mut.isPending && <Spinner />} Tạo người dùng
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Họ và tên *">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Email *">
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Vai trò (RBAC)">
          <select className="input" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </Modal>
  );
}

const MASTER_KINDS: { id: MasterKind; label: string }[] = [
  { id: 'departments', label: 'Phòng ban' },
  { id: 'locations', label: 'Địa điểm làm việc' },
  { id: 'levels', label: 'Cấp bậc' },
  { id: 'sources', label: 'Nguồn ứng viên' },
  { id: 'rejection-reasons', label: 'Lý do từ chối' },
];

function MasterTab() {
  const toast = useToast();
  const qc = useQueryClient();
  const [kind, setKind] = useState<MasterKind>('departments');
  const [newName, setNewName] = useState('');
  const q = useMaster(kind);

  const addMut = useMutation({
    mutationFn: () => api.post(`/master/${kind}`, { name: newName.trim(), isActive: true }),
    onSuccess: () => {
      toast.success('Đã thêm danh mục');
      setNewName('');
      void qc.invalidateQueries({ queryKey: ['master', kind] });
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const toggleMut = useMutation({
    mutationFn: (v: { id: string; isActive: boolean }) => api.patch(`/master/${kind}/${v.id}`, { isActive: v.isActive }),
    onSuccess: () => {
      toast.success('Đã cập nhật trạng thái danh mục');
      void qc.invalidateQueries({ queryKey: ['master', kind] });
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {MASTER_KINDS.map((k) => (
            <button
              key={k.id}
              onClick={() => setKind(k.id)}
              className={kind === k.id ? 'btn-primary btn-sm' : 'btn-ghost btn-sm'}
            >
              {k.label}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (newName.trim()) addMut.mutate();
          }}
          className="flex gap-2"
        >
          <input className="input w-56" placeholder="Tên danh mục mới…" value={newName} onChange={(e) => setNewName(e.target.value)} />
          <button className="btn-primary" disabled={!newName.trim() || addMut.isPending}>
            <Plus className="h-4 w-4" /> Thêm
          </button>
        </form>
      </div>

      <div className="card overflow-hidden">
        <Async q={q} isEmpty={(l) => l.length === 0} empty={<EmptyState title="Chưa có mục nào" />}>
          {(list) => (
            <table className="w-full">
              <thead>
                <tr className="border-b border-line">
                  <th className="th">Tên danh mục</th>
                  <th className="th">Trạng thái</th>
                  <th className="th text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {list.map((it) => (
                  <tr key={it.id} className="hover:bg-hover">
                    <td className="td font-medium">{it.name}</td>
                    <td className="td">
                      {it.isActive === false ? <Badge className="bg-hover text-mute">Ngừng sử dụng</Badge> : <Badge className="bg-lime/15 text-lime">Đang dùng</Badge>}
                    </td>
                    <td className="td text-right">
                      <button className="btn-ghost btn-sm" onClick={() => toggleMut.mutate({ id: it.id, isActive: it.isActive === false })}>
                        {it.isActive === false ? 'Kích hoạt lại' : 'Vô hiệu hóa'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Async>
      </div>
    </div>
  );
}

interface ConfigPayload {
  screeningSlaDays?: number;
  feedbackSlaHours?: number;
  offerExpiryDays?: number;
  approvalLevels?: number;
}

function SlaTab() {
  const toast = useToast();
  const q = useQuery({
    queryKey: ['system-config'],
    queryFn: () => api.get<ConfigPayload>('/config').catch(() => ({ screeningSlaDays: 3, feedbackSlaHours: 24, offerExpiryDays: 3, approvalLevels: 2 })),
  });
  const [screeningSlaDays, setScreeningSlaDays] = useState(3);
  const [feedbackSlaHours, setFeedbackSlaHours] = useState(24);
  const [offerExpiryDays, setOfferExpiryDays] = useState(3);
  const [approvalLevels, setApprovalLevels] = useState(2);

  useEffect(() => {
    if (q.data) {
      setScreeningSlaDays(q.data.screeningSlaDays ?? 3);
      setFeedbackSlaHours(q.data.feedbackSlaHours ?? 24);
      setOfferExpiryDays(q.data.offerExpiryDays ?? 3);
      setApprovalLevels(q.data.approvalLevels ?? 2);
    }
  }, [q.data]);

  const mut = useMutation({
    mutationFn: () => api.put('/config', { screeningSlaDays, feedbackSlaHours, offerExpiryDays, approvalLevels }),
    onSuccess: () => toast.success('Đã lưu cấu hình SLA & cấp phê duyệt'),
    onError: (e) => toast.error(errMsg(e)),
  });

  return (
    <div className="card max-w-xl space-y-4 p-6">
      <Field label="Thời hạn SLA sàng lọc CV (ngày làm việc)">
        <input className="input num" type="number" min={1} max={14} value={screeningSlaDays} onChange={(e) => setScreeningSlaDays(+e.target.value)} />
      </Field>
      <Field label="Thời hạn nộp Scorecard sau phỏng vấn (giờ)">
        <input className="input num" type="number" min={4} max={120} value={feedbackSlaHours} onChange={(e) => setFeedbackSlaHours(+e.target.value)} />
      </Field>
      <Field label="Thời hạn hiệu lực Offer mặc định (ngày)">
        <input className="input num" type="number" min={1} max={14} value={offerExpiryDays} onChange={(e) => setOfferExpiryDays(+e.target.value)} />
      </Field>
      <Field label="Số cấp phê duyệt đề xuất tuyển dụng">
        <select className="input num" value={approvalLevels} onChange={(e) => setApprovalLevels(+e.target.value)}>
          <option value={1}>1 cấp (Trưởng bộ phận)</option>
          <option value={2}>2 cấp (Trưởng bộ phận + HR/Lãnh đạo)</option>
        </select>
      </Field>
      <div className="flex justify-end">
        <button className="btn-primary" disabled={mut.isPending} onClick={() => mut.mutate()}>
          {mut.isPending ? <Spinner /> : <Save className="h-4 w-4" />} Lưu cấu hình
        </button>
      </div>
    </div>
  );
}

interface EmailTpl {
  id: string;
  code?: string;
  name?: string;
  subjectVi: string;
  bodyVi: string;
  subjectEn?: string;
  bodyEn?: string;
}

function EmailTemplatesTab() {
  const toast = useToast();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['email-templates'],
    queryFn: () =>
      api.list<EmailTpl>('/email-templates').then((l) =>
        l.length
          ? l
          : [
              {
                id: 'ack',
                name: 'Xác nhận đã nhận hồ sơ',
                subjectVi: '[TalentVision] Xác nhận hồ sơ ứng tuyển vị trí {{job_title}}',
                bodyVi: 'Chào {{candidate_name}},\nTalentVision đã nhận hồ sơ của bạn cho vị trí {{job_title}}.',
                subjectEn: '[TalentVision] Application received for {{job_title}}',
                bodyEn: 'Hi {{candidate_name}},\nWe have received your application for {{job_title}}.',
              },
              {
                id: 'reject',
                name: 'Thư cảm ơn & từ chối ứng viên',
                subjectVi: '[TalentVision] Phản hồi kết quả ứng tuyển {{job_title}}',
                bodyVi: 'Chào {{candidate_name}},\nCảm ơn bạn đã quan tâm tới vị trí {{job_title}}.',
                subjectEn: '[TalentVision] Update on your application for {{job_title}}',
                bodyEn: 'Hi {{candidate_name}},\nThank you for interviewing for {{job_title}}.',
              },
            ],
      ),
  });

  const [selected, setSelected] = useState<EmailTpl | null>(null);
  const active = selected ?? q.data?.[0] ?? null;

  const mut = useMutation({
    mutationFn: (tpl: EmailTpl) => api.put(`/email-templates/${tpl.id}`, tpl),
    onSuccess: () => {
      toast.success('Đã lưu mẫu Email song ngữ');
      void qc.invalidateQueries({ queryKey: ['email-templates'] });
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  if (!active) return null;

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <div className="card p-3 lg:col-span-4">
        <p className="mb-2 px-2 text-xs font-semibold text-mute">Danh sách mẫu Email</p>
        <div className="space-y-1">
          {(q.data ?? []).map((t) => (
            <button
              key={t.id}
              onClick={() => setSelected(t)}
              className={`w-full rounded-lg px-3 py-2 text-left text-sm ${active.id === t.id ? 'bg-hover font-medium text-accent' : 'hover:bg-hover'}`}
            >
              {t.name ?? t.code ?? t.id}
            </button>
          ))}
        </div>
        <p className="mt-4 px-2 text-xs text-mute">Biến động hợp lệ: {'{{candidate_name}}, {{job_title}}, {{interview_time}}'}</p>
      </div>
      <div className="card space-y-3 p-5 lg:col-span-8">
        <Field label="Tiêu đề (Tiếng Việt)">
          <input className="input" value={active.subjectVi} onChange={(e) => setSelected({ ...active, subjectVi: e.target.value })} />
        </Field>
        <Field label="Nội dung (Tiếng Việt)">
          <textarea className="input" rows={4} value={active.bodyVi} onChange={(e) => setSelected({ ...active, bodyVi: e.target.value })} />
        </Field>
        <Field label="Subject (English)">
          <input className="input" value={active.subjectEn ?? ''} onChange={(e) => setSelected({ ...active, subjectEn: e.target.value })} />
        </Field>
        <Field label="Body (English)">
          <textarea className="input" rows={4} value={active.bodyEn ?? ''} onChange={(e) => setSelected({ ...active, bodyEn: e.target.value })} />
        </Field>
        <div className="flex justify-end">
          <button className="btn-primary" disabled={mut.isPending} onClick={() => mut.mutate(active)}>
            {mut.isPending ? <Spinner /> : <Save className="h-4 w-4" />} Lưu mẫu Email
          </button>
        </div>
      </div>
    </div>
  );
}

interface AuditItem {
  id: string;
  actorEmail?: string;
  action: string;
  entityType?: string;
  entityId?: string;
  ipAddress?: string;
  details?: unknown;
  detailsJson?: string;
  createdAt: string;
}

function AuditTab() {
  const [filter, setFilter] = useState('');
  const q = useQuery({
    queryKey: ['audit-logs', filter],
    queryFn: async () => asList<AuditItem>(await api.get<unknown>('/audit-logs', { q: filter || undefined })),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-mute">Nhật ký hệ thống chỉ ghi thêm để đảm bảo tính minh bạch và kiểm toán</p>
        <input className="input w-64" placeholder="Lọc theo hành động / email…" value={filter} onChange={(e) => setFilter(e.target.value)} />
      </div>
      <div className="card overflow-hidden">
        <Async q={q} isEmpty={(l) => l.length === 0} empty={<EmptyState title="Chưa có bản ghi Audit Log" />}>
          {(list) => (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-line">
                    <th className="th">Thời gian</th>
                    <th className="th">Người thực hiện</th>
                    <th className="th">Hành động</th>
                    <th className="th">Đối tượng</th>
                    <th className="th">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {list.map((a) => (
                    <tr key={a.id} className="hover:bg-hover">
                      <td className="td num text-xs text-mute">{fmtDateTime(a.createdAt)}</td>
                      <td className="td text-xs">{a.actorEmail ?? 'system'}</td>
                      <td className="td">
                        <Badge className="bg-accent/15 text-accent">{a.action}</Badge>
                      </td>
                      <td className="td num text-xs text-mute">
                        {a.entityType} {a.entityId ? `#${a.entityId.slice(0, 8)}` : ''}
                      </td>
                      <td className="td num text-xs text-mute">{a.ipAddress ?? '127.0.0.1'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Async>
      </div>
    </div>
  );
}
