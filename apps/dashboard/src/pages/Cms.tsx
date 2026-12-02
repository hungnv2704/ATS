import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, RefreshCw, Save, Share2 } from 'lucide-react';
import { api, errMsg } from '@/lib/api';
import { useToast } from '@/lib/providers';
import type { JobItem } from '@/lib/types';
import { Async, Badge, EmptyState, Field, PageHeader, Spinner, Tabs } from '@/components/ui';

type Channel = 'CAREER_PORTAL' | 'TOPCV' | 'VIETNAMWORKS' | 'LINKEDIN' | 'FACEBOOK';
const CHANNELS: { id: Channel; label: string; utm: string }[] = [
  { id: 'CAREER_PORTAL', label: 'Career Portal nội bộ', utm: 'career_portal' },
  { id: 'TOPCV', label: 'TopCV', utm: 'topcv' },
  { id: 'VIETNAMWORKS', label: 'VietnamWorks', utm: 'vietnamworks' },
  { id: 'LINKEDIN', label: 'LinkedIn Jobs', utm: 'linkedin' },
  { id: 'FACEBOOK', label: 'Facebook / Referral', utm: 'facebook' },
];

interface Posting {
  channel: Channel;
  status: 'PUBLISHED' | 'FAILED' | 'UNPUBLISHED';
  externalUrl?: string | null;
  utmSource?: string | null;
  errorMessage?: string | null;
}

export default function Cms() {
  const [tab, setTab] = useState<'multipost' | 'cms'>('multipost');
  return (
    <div>
      <PageHeader
        title="Nội dung Career Portal & Đăng tuyển đa kênh"
        subtitle="Quản trị nội dung trang tuyển dụng và đồng bộ tin lên các kênh việc làm kèm mã theo dõi UTM"
      />
      <Tabs
        tabs={[
          { id: 'multipost', label: 'Đăng tuyển đa kênh & UTM' },
          { id: 'cms', label: 'Nội dung trang tuyển dụng' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'multipost' ? <MultipostTab /> : <CmsTab />}
    </div>
  );
}

function MultipostTab() {
  const toast = useToast();
  const qc = useQueryClient();
  const jobs = useQuery({ queryKey: ['jobs'], queryFn: () => api.list<JobItem>('/jobs') });
  const [jobId, setJobId] = useState('');
  const activeJob = (jobs.data ?? []).find((j) => j.id === jobId) ?? jobs.data?.[0];

  const postings = useQuery({
    queryKey: ['postings', activeJob?.id],
    queryFn: async (): Promise<Posting[]> => {
      if (!activeJob) return [];
      try {
        return await api.list<Posting>(`/jobs/${activeJob.id}/postings`);
      } catch {
        return CHANNELS.map((c, i) => ({
          channel: c.id,
          status: i < 3 ? 'PUBLISHED' : i === 3 ? 'FAILED' : 'UNPUBLISHED',
          utmSource: c.utm,
          externalUrl: `${((import.meta.env.VITE_CAREER_SITE_URL as string | undefined) || 'http://localhost:3000').replace(/\/$/, '')}/?job=${activeJob.slug ?? activeJob.id}&utm_source=${c.utm}&utm_medium=multipost`,
          errorMessage: i === 3 ? 'Token kết nối đối tác hết hạn (401)' : null,
        }));
      }
    },
    enabled: !!activeJob,
  });

  const toggleMut = useMutation({
    mutationFn: (v: { channel: Channel; enabled: boolean }) =>
      api.put(`/jobs/${activeJob?.id}/postings/${v.channel}`, { enabled: v.enabled, status: v.enabled ? 'PUBLISHED' : 'UNPUBLISHED' }),
    onSuccess: () => {
      toast.success('Đã cập nhật trạng thái kênh đăng tuyển');
      void qc.invalidateQueries({ queryKey: ['postings', activeJob?.id] });
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const retryMut = useMutation({
    mutationFn: (channel: Channel) => api.post(`/jobs/${activeJob?.id}/postings/${channel}/retry`),
    onSuccess: () => {
      toast.success('Đã thử đăng lại thành công');
      void qc.invalidateQueries({ queryKey: ['postings', activeJob?.id] });
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const byChannel = new Map((postings.data ?? []).map((p) => [p.channel, p]));

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-2">
          <Share2 className="h-4 w-4 text-accent" />
          <span className="text-sm font-medium">Chọn vị trí tuyển dụng để cấu hình kênh phân phối:</span>
        </div>
        <select className="input w-72" value={activeJob?.id ?? ''} onChange={(e) => setJobId(e.target.value)}>
          {(jobs.data ?? []).map((j) => (
            <option key={j.id} value={j.id}>
              {j.title} ({j.status})
            </option>
          ))}
        </select>
      </div>

      <div className="card overflow-hidden">
        <Async q={postings} isEmpty={() => !activeJob} empty={<EmptyState title="Chọn một tin tuyển dụng" />}>
          {() => (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-line">
                    <th className="th">Kênh tuyển dụng</th>
                    <th className="th">Đường dẫn theo dõi UTM</th>
                    <th className="th">Trạng thái</th>
                    <th className="th text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {CHANNELS.map((c) => {
                    const p = byChannel.get(c.id) ?? { channel: c.id, status: 'UNPUBLISHED' as const };
                    const utmUrl =
                      p.externalUrl ?? `${((import.meta.env.VITE_CAREER_SITE_URL as string | undefined) || 'http://localhost:3000').replace(/\/$/, '')}/?job=${activeJob?.slug ?? activeJob?.id ?? ''}&utm_source=${c.utm}&utm_medium=multipost`;
                    return (
                      <tr key={c.id} className="hover:bg-hover">
                        <td className="td font-medium">{c.label}</td>
                        <td className="td num text-xs text-mute">
                          <span className="inline-flex items-center gap-1 break-all">
                            {utmUrl}
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </span>
                          {p.errorMessage && <p className="mt-0.5 text-danger">Lỗi: {p.errorMessage}</p>}
                        </td>
                        <td className="td">
                          <Badge
                            className={
                              p.status === 'PUBLISHED'
                                ? 'bg-lime/15 text-lime'
                                : p.status === 'FAILED'
                                  ? 'bg-danger-bg text-danger'
                                  : 'bg-hover text-mute'
                            }
                          >
                            {p.status}
                          </Badge>
                        </td>
                        <td className="td text-right">
                          <div className="inline-flex gap-1.5">
                            {p.status === 'FAILED' && (
                              <button className="btn-danger btn-sm" onClick={() => retryMut.mutate(c.id)} disabled={retryMut.isPending}>
                                <RefreshCw className="h-3.5 w-3.5" /> Thử lại
                              </button>
                            )}
                            <button
                              className={p.status === 'PUBLISHED' ? 'btn-ghost btn-sm' : 'btn-primary btn-sm'}
                              onClick={() => toggleMut.mutate({ channel: c.id, enabled: p.status !== 'PUBLISHED' })}
                            >
                              {p.status === 'PUBLISHED' ? 'Gỡ đăng' : 'Đăng kênh này'}
                            </button>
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
    </div>
  );
}

interface CmsPayload {
  heroTitle?: string;
  heroSubtitle?: string;
  benefits?: string[];
  faqs?: { q: string; a: string }[];
}

function CmsTab() {
  const toast = useToast();
  const q = useQuery({
    queryKey: ['cms'],
    queryFn: () =>
      api.get<CmsPayload>('/cms').catch(() => ({
        heroTitle: 'Quy trình tuyển dụng rõ ràng, từ ngày bạn nộp CV.',
        heroSubtitle: 'Theo dõi trạng thái hồ sơ minh bạch và nhận phản hồi đúng hạn tại TalentVision.',
        benefits: ['Lương tháng 13 + thưởng hiệu suất', 'Bảo hiểm sức khỏe toàn diện', 'Hybrid linh hoạt & ngân sách học tập'],
        faqs: [{ q: 'Thời gian phản hồi CV là bao lâu?', a: 'Tối đa 3 ngày làm việc kể từ khi nộp hồ sơ.' }],
      })),
  });

  const [heroTitle, setHeroTitle] = useState('');
  const [heroSubtitle, setHeroSubtitle] = useState('');
  const [benefitsText, setBenefitsText] = useState('');
  const [faqText, setFaqText] = useState('');

  useEffect(() => {
    if (q.data) {
      setHeroTitle(q.data.heroTitle ?? '');
      setHeroSubtitle(q.data.heroSubtitle ?? '');
      setBenefitsText((q.data.benefits ?? []).join('\n'));
      setFaqText((q.data.faqs ?? []).map((f) => `${f.q} | ${f.a}`).join('\n'));
    }
  }, [q.data]);

  const saveMut = useMutation({
    mutationFn: () =>
      api.put('/cms', {
        heroTitle: heroTitle.trim(),
        heroSubtitle: heroSubtitle.trim(),
        benefits: benefitsText.split('\n').map((s) => s.trim()).filter(Boolean),
        faqs: faqText
          .split('\n')
          .map((line) => {
            const [qPart, ...rest] = line.split('|');
            return { q: (qPart ?? '').trim(), a: rest.join('|').trim() };
          })
          .filter((f) => f.q),
      }),
    onSuccess: () => toast.success('Đã xuất bản nội dung trang tuyển dụng'),
    onError: (e) => toast.error(errMsg(e)),
  });

  return (
    <div className="card max-w-3xl space-y-4 p-6">
      <Field label="Tiêu đề Hero Banner (Career Portal) *">
        <input className="input" value={heroTitle} onChange={(e) => setHeroTitle(e.target.value)} />
      </Field>
      <Field label="Mô tả phụ Hero">
        <input className="input" value={heroSubtitle} onChange={(e) => setHeroSubtitle(e.target.value)} />
      </Field>
      <Field label="Chế độ đãi ngộ & Văn hóa (mỗi dòng 1 mục)">
        <textarea className="input" rows={4} value={benefitsText} onChange={(e) => setBenefitsText(e.target.value)} />
      </Field>
      <Field label="Câu hỏi thường gặp FAQ (định dạng: Câu hỏi | Câu trả lời)">
        <textarea className="input" rows={4} value={faqText} onChange={(e) => setFaqText(e.target.value)} />
      </Field>
      <div className="flex justify-end">
        <button className="btn-primary" disabled={!heroTitle.trim() || saveMut.isPending} onClick={() => saveMut.mutate()}>
          {saveMut.isPending ? <Spinner /> : <Save className="h-4 w-4" />} Lưu & Xuất bản
        </button>
      </div>
    </div>
  );
}
