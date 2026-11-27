'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { EMPLOYMENT_LABEL, type JobDetail, type JobSummary } from '@/lib/types';
import { formatDate, lines } from '@/lib/format';
import { ReferrerBadge, useReferrer, useRefCode } from '@/lib/referral';
import { Modal } from './Modal';
import { ReferralModal } from './ReferralModal';

function Bullets({ title, text }: { title: string; text?: string }) {
  const items = lines(text);
  if (items.length === 0) return null;
  return (
    <section className="mt-6">
      <h3 className="text-lg font-semibold">{title}</h3>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-muted marker:text-electric">
        {items.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
    </section>
  );
}

export function JobDrawer({ job, onClose }: { job: JobSummary | null; onClose: () => void }) {
  const { t, lang, openApply } = useApp();
  const ref = useRefCode();
  const { info } = useReferrer(ref);
  const [cachedJob, setCachedJob] = useState<JobSummary | null>(job);
  const [detail, setDetail] = useState<JobDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [copied, setCopied] = useState(false);
  const [referral, setReferral] = useState(false);

  useEffect(() => {
    if (job) setCachedJob(job);
  }, [job]);

  useEffect(() => {
    setDetail(null);
    setError(false);
    setCopied(false);
    setReferral(false);
    if (!job) return;
    let cancelled = false;
    setLoading(true);
    api<JobDetail>(`/public/jobs/${encodeURIComponent(job.slug)}`)
      .then((d) => !cancelled && setDetail(d))
      .catch(() => !cancelled && setError(true))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [job]);

  const activeJob = job ?? cachedJob;
  const view: JobSummary | null = detail ?? activeJob;

  const copy = async () => {
    if (!activeJob) return;
    const url = new URL(`/jobs/${activeJob.slug}`, window.location.origin);
    if (ref) url.searchParams.set('ref', ref);
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt(t('Sao chép link:', 'Copy link:'), url.toString());
    }
  };

  return (
    <>
      <Modal open={!!job} onClose={onClose} variant="drawer" title={activeJob?.title ?? t('Chi tiết vị trí', 'Job details')}>
        {view && (
          <div className="p-6 pt-16 sm:p-8 sm:pt-16">
            <ReferrerBadge info={info} t={t} />
            <h2 className="mt-3 text-[26px] font-bold leading-[1.15]">{view.title}</h2>
            <p className="mt-2 text-muted">
              {[view.department?.name, view.location?.name, EMPLOYMENT_LABEL[view.employmentType]?.[lang]].filter(Boolean).join(' · ')}
            </p>
            {view.expiredDate && (
              <p className="mt-1 text-sm text-muted tabular-nums">
                {t('Hạn nộp hồ sơ', 'Apply by')}: {formatDate(view.expiredDate, lang)}
              </p>
            )}

            <div className="mt-6 flex flex-wrap gap-3">
              <button type="button" data-autofocus className="btn-primary" onClick={() => openApply({ job: view })}>
                {t('Ứng tuyển vị trí này', 'Apply for this role')}
              </button>
              <button type="button" className="btn-outline" onClick={copy}>
                {copied ? t('Đã sao chép', 'Copied') : t('Sao chép link', 'Copy link')}
              </button>
              <button type="button" className="btn-ghost" onClick={() => setReferral(true)}>
                {t('Lấy link giới thiệu', 'Get referral link')}
              </button>
            </div>
            <p role="status" className="sr-only">
              {copied ? t('Đã sao chép link thành công', 'Link copied') : ''}
            </p>

            {loading && (
              <div className="mt-8 space-y-3" aria-busy="true" aria-label={t('Đang tải chi tiết', 'Loading details')}>
                {[90, 70, 80, 60].map((w) => (
                  <div key={w} className="h-4 animate-pulse rounded-full bg-lavender" style={{ width: `${w}%` }} />
                ))}
              </div>
            )}
            {error && (
              <p role="alert" className="mt-8 rounded-field border border-danger p-4 text-danger">
                {t('Không tải được chi tiết vị trí. Bạn vẫn có thể ứng tuyển, hoặc đóng và thử lại.', 'Could not load job details. You can still apply, or close and retry.')}
              </p>
            )}
            {detail && (
              <>
                {detail.description && <p className="mt-8 whitespace-pre-line text-muted">{detail.description}</p>}
                <Bullets title={t('Yêu cầu', 'Requirements')} text={detail.requirements} />
                <Bullets title={t('Quyền lợi', 'Benefits')} text={detail.benefits} />
              </>
            )}
          </div>
        )}
      </Modal>
      {view && <ReferralModal open={referral} job={view} onClose={() => setReferral(false)} />}
    </>
  );
}
