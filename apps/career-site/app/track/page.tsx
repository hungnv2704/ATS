'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ApiError, api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { formatDate, validEmail } from '@/lib/format';
import type { Stage, TrackResult } from '@/lib/types';
import { JourneySteps, stageToStep } from '@/components/JourneySteps';

const STAGE_LABEL: Record<Stage, { vi: string; en: string }> = {
  NEW: { vi: 'Đã tiếp nhận hồ sơ', en: 'Application received' },
  SCREENING: { vi: 'Đang sàng lọc hồ sơ', en: 'Screening in progress' },
  INTERVIEW_1: { vi: 'Phỏng vấn sơ bộ', en: 'Screening interview' },
  INTERVIEW_2: { vi: 'Bài đánh giá chuyên môn', en: 'Technical assessment' },
  OFFER: { vi: 'Đang trao đổi đề nghị nhận việc (Offer)', en: 'Offer stage' },
  HIRED: { vi: 'Đã trúng tuyển', en: 'Hired' },
  REJECTED: { vi: 'Chưa phù hợp ở thời điểm này', en: 'Not selected at this time' },
};

function TrackInner() {
  const { t, lang } = useApp();
  const params = useSearchParams();
  const initCode = params.get('code') ?? '';
  const initEmail = params.get('email') ?? '';

  const [code, setCode] = useState(initCode);
  const [email, setEmail] = useState(initEmail);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrackResult | null>(null);

  const lookup = useCallback(
    async (c: string, e: string) => {
      const tc = c.trim();
      const te = e.trim();
      if (!tc) return setError(t('Hãy nhập mã hồ sơ (ví dụ: APP-...).', 'Enter your tracking code (e.g. APP-...).'));
      if (!validEmail(te)) return setError(t('Email chưa đúng định dạng.', 'Invalid email format.'));
      setBusy(true);
      setError(null);
      try {
        const data = await api<TrackResult>(
          `/public/track?code=${encodeURIComponent(tc)}&email=${encodeURIComponent(te)}`,
        );
        setResult(data);
      } catch (err) {
        setResult(null);
        setError(
          err instanceof ApiError
            ? err.message
            : t('Không tìm thấy hồ sơ khớp mã và email này.', 'No application found for this code and email.'),
        );
      } finally {
        setBusy(false);
      }
    },
    [t],
  );

  useEffect(() => {
    if (initCode && initEmail) {
      void lookup(initCode, initEmail);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void lookup(code, email);
  };

  return (
    <div className="wrap py-12 sm:py-16">
      <div className="max-w-[760px]">
        <h1 className="h-section">{t('Theo dõi trạng thái hồ sơ', 'Track your application')}</h1>
        <p className="mt-3 text-muted">
          {t(
            'Nhập mã hồ sơ và email bạn đã dùng khi nộp CV để xem bước hiện tại và ngày dự kiến có phản hồi.',
            'Enter the tracking code and email you used when applying to see your current step and expected feedback date.',
          )}
        </p>

        <form onSubmit={onSubmit} noValidate className="mt-8 rounded-float border border-line bg-white p-6 sm:p-8">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="track-code" className="label">
                {t('Mã hồ sơ', 'Tracking code')}
              </label>
              <input
                id="track-code"
                className="field"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="APP-2026-0001"
                aria-invalid={!!error && !code.trim()}
              />
            </div>
            <div>
              <label htmlFor="track-email" className="label">
                Email
              </label>
              <input
                id="track-email"
                type="email"
                autoComplete="email"
                className="field"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={!!error && !validEmail(email)}
              />
            </div>
          </div>
          {error && (
            <p role="alert" className="err mt-3">
              {error}
            </p>
          )}
          <button type="submit" className="btn-primary mt-5" disabled={busy}>
            {busy ? t('Đang tra cứu…', 'Checking…') : t('Theo dõi trạng thái', 'Check status')}
          </button>
        </form>
      </div>

      {result && (
        <section aria-live="polite" className="mt-10 rounded-float border border-line bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-line pb-6">
            <div>
              <p className="text-sm font-semibold text-muted tabular-nums">{result.trackingCode}</p>
              <h2 className="mt-1 text-[24px] font-bold leading-snug">{result.jobTitle || t('Hồ sơ mở', 'Open application')}</h2>
              <p className="mt-1 font-semibold text-indigo">
                {STAGE_LABEL[result.stage]?.[lang] ?? result.stage}
              </p>
            </div>
            <dl className="flex flex-wrap gap-6 text-sm">
              {result.appliedAt && (
                <div>
                  <dt className="text-muted">{t('Ngày nộp', 'Applied on')}</dt>
                  <dd className="font-semibold tabular-nums">{formatDate(result.appliedAt, lang)}</dd>
                </div>
              )}
              <div>
                <dt className="text-muted">{t('Dự kiến phản hồi', 'Expected feedback')}</dt>
                <dd className="font-semibold tabular-nums">
                  {result.expectedFeedbackDate ? formatDate(result.expectedFeedbackDate, lang) : t('Đang cập nhật', 'Pending update')}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-8">
            <JourneySteps current={stageToStep(result.stage)} />
          </div>

          {result.stage === 'REJECTED' && (
            <div className="mt-8 rounded-card bg-lavender p-5">
              <p className="font-medium">
                {t(
                  'Cảm ơn bạn đã dành thời gian ứng tuyển. Hiện tại vị trí này chưa phù hợp, nhưng bạn luôn có thể xem thêm các vị trí khác.',
                  'Thank you for taking the time to apply. This role is not a match right now, and you are welcome to explore other openings.',
                )}
              </p>
              <Link href="/#jobs" className="btn-outline mt-4">
                {t('Xem vị trí đang mở', 'View open roles')}
              </Link>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default function TrackPage() {
  return (
    <Suspense fallback={<div className="wrap py-16 text-muted">Đang tải…</div>}>
      <TrackInner />
    </Suspense>
  );
}
