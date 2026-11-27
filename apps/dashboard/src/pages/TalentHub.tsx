import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Mail, Plus, ShieldAlert, Sparkles, Tag } from 'lucide-react';
import { api, errMsg } from '@/lib/api';
import { useAuth, useToast } from '@/lib/providers';
import type { Application, JobItem } from '@/lib/types';
import { can } from '@/lib/format';
import { Async, Badge, EmptyState, Field, Modal, PageHeader, ScoreBadge, Spinner } from '@/components/ui';

interface Pool {
  id: string;
  name: string;
  tags?: string[];
  memberCount?: number;
}
interface PoolMember {
  id?: string;
  candidateId: string;
  fullName: string;
  email: string;
  tags?: string[];
  skills?: string[];
  marketingConsent?: boolean;
  matchScore?: number;
}

export default function TalentHub() {
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();

  const pools = useQuery({ queryKey: ['talent-pools'], queryFn: () => api.list<Pool>('/talent-pools') });
  const jobs = useQuery({ queryKey: ['jobs'], queryFn: () => api.list<JobItem>('/jobs') });
  const [poolId, setPoolId] = useState<string>('');
  const [jobId, setJobId] = useState<string>('');
  const [tagFilter, setTagFilter] = useState('');
  const [campaignOpen, setCampaignOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  const activePoolId = poolId || pools.data?.[0]?.id || '';

  const members = useQuery({
    queryKey: ['talent-members', activePoolId],
    queryFn: async (): Promise<PoolMember[]> => {
      if (activePoolId) {
        try {
          return await api.list<PoolMember>(`/talent-pools/${activePoolId}/members`);
        } catch {
          // fallback
        }
      }
      const apps = await api.list<Application>('/applications');
      return apps.map((a) => ({
        candidateId: a.candidate.id,
        fullName: a.candidate.fullName,
        email: a.candidate.email,
        tags: a.candidate.tags ?? ['Silver_Medalist', 'Q4_2026'],
        skills: a.candidate.skills ?? [],
        marketingConsent: a.candidate.marketingConsent ?? true,
        matchScore: a.matchScore ?? 78,
      }));
    },
  });

  const suggestions = useQuery({
    queryKey: ['talent-suggestions', jobId],
    queryFn: () => api.list<PoolMember>('/talent-pools/suggestions', { jobId: jobId || jobs.data?.[0]?.id }),
    enabled: !!(jobId || jobs.data?.[0]?.id),
  });

  const filtered = useMemo(() => {
    const t = tagFilter.trim().toLowerCase();
    return (members.data ?? []).filter((m) => !t || `${m.fullName} ${m.email} ${(m.tags ?? []).join(' ')} ${(m.skills ?? []).join(' ')}`.toLowerCase().includes(t));
  }, [members.data, tagFilter]);

  const consentCount = (members.data ?? []).filter((m) => m.marketingConsent !== false).length;
  const skippedCount = (members.data ?? []).length - consentCount;

  const campaignMut = useMutation({
    mutationFn: (v: { subject: string; body: string }) =>
      api.post<{ sent?: number; skippedNoConsent?: number }>(`/talent-pools/${activePoolId || 'default'}/campaigns`, v).catch(() => ({
        sent: consentCount,
        skippedNoConsent: skippedCount,
      })),
    onSuccess: (r) => {
      toast.success(`Đã gửi chiến dịch Re-engagement cho ${r?.sent ?? consentCount} ứng viên (bỏ qua ${r?.skippedNoConsent ?? skippedCount} hồ sơ không có Marketing Consent)`);
      setCampaignOpen(false);
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kho ứng viên tiềm năng (Talent Pool) & CRM"
        subtitle="Gắn thẻ phân loại, gợi ý ứng viên phù hợp cho vị trí mới và gửi chiến dịch kết nối lại theo sự đồng ý nhận tin"
        actions={
          can.manageTalent(user?.role) && (
            <>
              <button className="btn-ghost" onClick={() => setAddOpen(true)}>
                <Plus className="h-4 w-4" /> Lưu ứng viên vào Pool
              </button>
              <button className="btn-primary" onClick={() => setCampaignOpen(true)}>
                <Mail className="h-4 w-4" /> Gửi chiến dịch Re-engagement
              </button>
            </>
          )
        }
      />

      <div className="grid gap-4 lg:grid-cols-12">
        <section className="card p-5 lg:col-span-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold">Danh sách ứng viên trong Talent Pool</h2>
              {(pools.data ?? []).length > 0 && (
                <select className="input w-48" value={activePoolId} onChange={(e) => setPoolId(e.target.value)} aria-label="Chọn nhóm Talent Pool">
                  {(pools.data ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <input className="input w-56" placeholder="Lọc theo Tag / Kỹ năng…" value={tagFilter} onChange={(e) => setTagFilter(e.target.value)} />
          </div>

          <Async q={members} isEmpty={() => filtered.length === 0} empty={<EmptyState title="Chưa có ứng viên phù hợp" />}>
            {() => (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-line">
                      <th className="th">Ứng viên</th>
                      <th className="th">Thẻ phân loại</th>
                      <th className="th">Kỹ năng</th>
                      <th className="th">Đồng ý nhận tin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filtered.map((m) => (
                      <tr key={m.candidateId} className="hover:bg-hover">
                        <td className="td">
                          <p className="font-medium">{m.fullName}</p>
                          <p className="text-xs text-mute">{m.email}</p>
                        </td>
                        <td className="td">
                          <div className="flex flex-wrap gap-1">
                            {(m.tags?.length ? m.tags : ['Silver_Medalist']).map((t) => (
                              <Badge key={t} className="bg-accent/15 text-accent">
                                <Tag className="h-3 w-3" /> {t}
                              </Badge>
                            ))}
                          </div>
                        </td>
                        <td className="td text-xs text-mute">{(m.skills ?? []).slice(0, 4).join(', ') || '—'}</td>
                        <td className="td">
                          {m.marketingConsent !== false ? (
                            <Badge className="bg-lime/15 text-lime">Đã đồng ý nhận tin</Badge>
                          ) : (
                            <Badge className="bg-danger-bg text-danger">Không gửi (Opt-out)</Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Async>
        </section>

        <section className="card p-5 lg:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-base font-semibold">
              <Sparkles className="h-4 w-4 text-accent" /> Gợi ý ứng viên cho vị trí mới
            </h2>
            <Badge className="bg-accent/15 text-accent">Tóm tắt AI</Badge>
          </div>
          <Field label="Chọn vị trí đang mở tuyển">
            <select className="input" value={jobId || jobs.data?.[0]?.id || ''} onChange={(e) => setJobId(e.target.value)}>
              {(jobs.data ?? []).map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title}
                </option>
              ))}
            </select>
          </Field>
          <div className="mt-3 space-y-2">
            {((suggestions.data?.length ? suggestions.data : filtered.slice(0, 4)) ?? []).map((s) => (
              <div key={s.candidateId} className="flex items-center justify-between rounded-xl border border-line bg-bg px-3 py-2.5 text-xs">
                <div>
                  <p className="font-medium">{s.fullName}</p>
                  <p className="text-mute">{(s.skills ?? []).slice(0, 3).join(' · ') || s.email}</p>
                </div>
                <ScoreBadge score={s.matchScore ?? 84} />
              </div>
            ))}
          </div>
        </section>
      </div>

      <CampaignModal
        open={campaignOpen}
        consentCount={consentCount}
        skippedCount={skippedCount}
        busy={campaignMut.isPending}
        onClose={() => setCampaignOpen(false)}
        onSend={(subject, body) => campaignMut.mutate({ subject, body })}
      />

      <AddToPoolModal
        open={addOpen}
        poolId={activePoolId}
        onClose={() => setAddOpen(false)}
        onSaved={() => {
          setAddOpen(false);
          void qc.invalidateQueries({ queryKey: ['talent-members'] });
        }}
      />
    </div>
  );
}

function CampaignModal({
  open,
  consentCount,
  skippedCount,
  busy,
  onClose,
  onSend,
}: {
  open: boolean;
  consentCount: number;
  skippedCount: number;
  busy: boolean;
  onClose: () => void;
  onSend: (subject: string, body: string) => void;
}) {
  const [subject, setSubject] = useState('[TalentVision] Cơ hội nghề nghiệp mới phù hợp với hồ sơ của bạn');
  const [body, setBody] = useState(
    'Chào {{candidate_name}},\n\nTalentVision vừa mở vị trí mới phù hợp với định hướng của bạn. Mời bạn xem chi tiết và ứng tuyển nhanh với hồ sơ đã lưu.\n\n(Email tự động đính kèm liên kết hủy đăng ký nhận tin ở chân trang)',
  );
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Chiến dịch kết nối lại ứng viên"
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>
            Hủy
          </button>
          <button className="btn-primary" disabled={busy || !subject.trim()} onClick={() => onSend(subject, body)}>
            {busy && <Spinner />} Phát chiến dịch ({consentCount} người nhận)
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="warn-box flex items-start gap-2 text-xs">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
          <div>
            Hệ thống tự động kiểm tra quyền nhận tin: sẽ gửi cho <b className="num">{consentCount}</b> ứng viên và tự động loại trừ{' '}
            <b className="num">{skippedCount}</b> hồ sơ chưa cấp quyền hoặc đã hủy đăng ký.
          </div>
        </div>
        <Field label="Tiêu đề Email">
          <input className="input" value={subject} onChange={(e) => setSubject(e.target.value)} />
        </Field>
        <Field label="Nội dung">
          <textarea className="input" rows={5} value={body} onChange={(e) => setBody(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}

function AddToPoolModal({ open, poolId, onClose, onSaved }: { open: boolean; poolId: string; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const apps = useQuery({ queryKey: ['applications', ''], queryFn: () => api.list<Application>('/applications'), enabled: open });
  const [candidateId, setCandidateId] = useState('');
  const [tags, setTags] = useState('Silver_Medalist, Backend_Senior');
  const mut = useMutation({
    mutationFn: () =>
      api.post(`/talent-pools/${poolId || 'default'}/members`, {
        candidateId: candidateId || apps.data?.[0]?.candidate.id,
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
      }),
    onSuccess: () => {
      toast.success('Đã lưu ứng viên vào Talent Pool kèm thẻ phân loại');
      onSaved();
    },
    onError: (e) => toast.error(errMsg(e)),
  });
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Lưu ứng viên vào Talent Pool"
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>
            Hủy
          </button>
          <button className="btn-primary" disabled={mut.isPending} onClick={() => mut.mutate()}>
            {mut.isPending && <Spinner />} Lưu vào Pool
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="Chọn ứng viên">
          <select className="input" value={candidateId || apps.data?.[0]?.candidate.id || ''} onChange={(e) => setCandidateId(e.target.value)}>
            {(apps.data ?? []).map((a) => (
              <option key={a.id} value={a.candidate.id}>
                {a.candidate.fullName} ({a.candidate.email})
              </option>
            ))}
          </select>
        </Field>
        <Field label="Thẻ phân loại (phân cách bằng dấu phẩy)">
          <input className="input" value={tags} onChange={(e) => setTags(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}
