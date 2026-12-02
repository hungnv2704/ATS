'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ApiError, api, post } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { formatDate, validEmail } from '@/lib/format';
import type { Stage, TrackResult } from '@/lib/types';
import { JourneySteps, stageToStep } from '@/components/JourneySteps';

const STAGE_LABEL: Record<Stage, { vi: string; en: string }> = {
  NEW: { vi: 'Đã tiếp nhận hồ sơ', en: 'Application received' },
  SCREENING: { vi: 'Đang sàng lọc hồ sơ', en: 'Screening in progress' },
  INTERVIEW_1: { vi: 'Phỏng vấn sơ bộ', en: 'Screening interview' },
  INTERVIEW_2: { vi: 'Bài đánh giá chuyên môn', en: 'Technical assessment' },
  OFFER: { vi: 'Đang trao đổi đề nghị nhận việc', en: 'Offer stage' },
  HIRED: { vi: 'Đã trúng tuyển', en: 'Hired' },
  REJECTED: { vi: 'Chưa phù hợp ở thời điểm này', en: 'Not selected at this time' },
};

const OFFER_STATUS_TEXT: Record<string, { vi: string; en: string }> = {
  SENT: { vi: 'Đang chờ phản hồi', en: 'Awaiting your response' },
  ACCEPTED: { vi: 'Đã xác nhận nhận việc', en: 'Accepted' },
  DECLINED: { vi: 'Đã từ chối', en: 'Declined' },
  EXPIRED: { vi: 'Đã hết hạn phản hồi', en: 'Expired' },
};

function maskEmail(email: string): string {
  const [name, domain] = email.split('@');
  if (!name || !domain) return email;
  const visible = name.slice(0, Math.min(2, name.length));
  return `${visible}${'*'.repeat(Math.max(2, name.length - visible.length))}@${domain}`;
}

function formatDateTime(iso: string, lang: 'vi' | 'en'): string {
  try {
    return new Date(iso).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

function TrackInner() {
  const { t, lang } = useApp();
  const router = useRouter();
  const params = useSearchParams();
  const initCode = params.get('code') ?? '';
  const initEmail = params.get('email') ?? '';

  const [code, setCode] = useState(initCode);
  const [email, setEmail] = useState(initEmail);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrackResult | null>(null);

  // Email verification state before opening Offer or Onboarding documents
  const [unlockTarget, setUnlockTarget] = useState<'OFFER' | 'PREBOARDING' | null>(null);
  const [otpInput, setOtpInput] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpSent, setOtpSent] = useState(false);

  const lookup = useCallback(
    async (c: string, e: string) => {
      const tc = c.trim();
      const te = e.trim();
      if (!tc) return setError(t('Hãy nhập mã hồ sơ (ví dụ: APP-...).', 'Enter your tracking code (e.g. APP-...).'));
      if (!validEmail(te)) return setError(t('Email chưa đúng định dạng.', 'Invalid email format.'));
      setBusy(true);
      setError(null);
      setUnlockTarget(null);
      setOtpInput('');
      setOtpError(null);
      setOtpSent(false);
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

  const requestVerification = async (target: 'OFFER' | 'PREBOARDING') => {
    setUnlockTarget(target);
    setOtpInput('');
    setOtpError(null);
    setOtpBusy(true);
    try {
      await post('/public/otp/request', { email: email.trim(), purpose: 'TRACK' });
      setOtpSent(true);
    } catch (err) {
      setOtpError(
        err instanceof ApiError
          ? err.message
          : t('Không thể gửi mã xác thực lúc này. Vui lòng thử lại.', 'Unable to send verification code right now. Please try again.'),
      );
    } finally {
      setOtpBusy(false);
    }
  };

  const verifyAndOpen = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockTarget || !result) return;
    const cleanOtp = otpInput.replace(/\D/g, '').trim();
    if (cleanOtp.length !== 6) {
      setOtpError(t('Vui lòng nhập đủ 6 chữ số xác thực.', 'Please enter the 6-digit verification code.'));
      return;
    }
    setOtpBusy(true);
    setOtpError(null);
    try {
      const res = await post<{ redirectUrl: string }>('/public/track/unlock', {
        code: result.trackingCode,
        email: email.trim(),
        otp: cleanOtp,
        target: unlockTarget,
      });
      if (res?.redirectUrl) {
        router.push(res.redirectUrl);
      }
    } catch (err) {
      setOtpError(
        err instanceof ApiError
          ? err.message
          : t('Mã xác thực không đúng hoặc đã hết hạn.', 'Verification code is invalid or expired.'),
      );
    } finally {
      setOtpBusy(false);
    }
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

          {result.upcomingInterview && (
            <div className="mt-8 rounded-card border border-line bg-lavender/60 p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-indigo">
                    {t('Lịch phỏng vấn sắp tới', 'Upcoming interview')}
                  </p>
                  <h3 className="mt-1 text-base font-bold">
                    {result.upcomingInterview.roundName || t('Buổi phỏng vấn', 'Interview session')}
                  </h3>
                  <p className="mt-1 text-sm text-muted tabular-nums">
                    {formatDateTime(result.upcomingInterview.scheduledAt, lang)} ·{' '}
                    {result.upcomingInterview.format === 'ONLINE'
                      ? t('Phỏng vấn trực tuyến', 'Online interview')
                      : result.upcomingInterview.location || t('Tại văn phòng', 'On-site')}
                  </p>
                </div>
                {result.upcomingInterview.format === 'ONLINE' && result.upcomingInterview.meetingLink && (
                  <a
                    href={result.upcomingInterview.meetingLink}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-outline"
                  >
                    {t('Mở phòng họp trực tuyến', 'Join online meeting')}
                  </a>
                )}
              </div>
            </div>
          )}

          {result.offerSummary ? (
            <div className="mt-8 rounded-card border border-line bg-lavender p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-indigo">
                    {t('Thư mời nhận việc', 'Job offer')} · v{result.offerSummary.version}.0
                  </p>
                  <h3 className="mt-1 text-base font-bold">
                    {OFFER_STATUS_TEXT[result.offerSummary.status]?.[lang] ?? result.offerSummary.status}
                  </h3>
                  <p className="mt-1 text-sm text-muted tabular-nums">
                    {t('Thời hạn phản hồi:', 'Response deadline:')} {formatDate(result.offerSummary.expiresAt, lang)}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={otpBusy && unlockTarget === 'OFFER'}
                  onClick={() => void requestVerification('OFFER')}
                >
                  {t('Xem thư mời nhận việc', 'View offer letter')}
                </button>
              </div>
            </div>
          ) : (
            result.stage === 'OFFER' && (
              <div className="mt-8 rounded-card border border-line bg-lavender/60 p-5 text-sm text-muted">
                {t(
                  'Thư mời nhận việc của bạn đang được hoàn thiện. Chúng tôi sẽ gửi thông báo đến email của bạn ngay khi sẵn sàng.',
                  'Your offer letter is being finalized. We will notify you by email as soon as it is ready.',
                )}
              </div>
            )
          )}

          {result.hasPreboarding && (
            <div className="mt-4 rounded-card border border-line bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-indigo">
                    {t('Chuẩn bị nhận việc', 'Onboarding preparation')}
                  </p>
                  <h3 className="mt-1 text-base font-bold">
                    {t('Hoàn thiện hồ sơ nhân sự mới', 'Complete your onboarding documents')}
                  </h3>
                  <p className="mt-1 text-sm text-muted">
                    {t(
                      'Cập nhật thông tin cá nhân, giấy tờ cần thiết và xem hướng dẫn cho ngày đầu tiên đi làm.',
                      'Submit required personal documents and review your first-day guide.',
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-outline"
                  disabled={otpBusy && unlockTarget === 'PREBOARDING'}
                  onClick={() => void requestVerification('PREBOARDING')}
                >
                  {t('Mở cổng nộp hồ sơ', 'Open onboarding portal')}
                </button>
              </div>
            </div>
          )}

          {unlockTarget && (
            <form
              onSubmit={verifyAndOpen}
              className="mt-6 rounded-card border border-indigo/30 bg-white p-5 sm:p-6"
              aria-live="polite"
            >
              <h3 className="text-base font-bold">
                {t('Xác thực danh tính qua email', 'Verify your email')}
              </h3>
              <p className="mt-1 text-sm text-muted">
                {otpSent
                  ? t(
                      `Để bảo mật thông tin cá nhân và chế độ đãi ngộ, chúng tôi đã gửi mã xác thực 6 chữ số đến ${maskEmail(email.trim())}. Vui lòng nhập mã bên dưới để tiếp tục.`,
                      `To protect your personal and compensation details, we sent a 6-digit verification code to ${maskEmail(email.trim())}. Enter the code below to continue.`,
                    )
                  : t('Đang gửi mã xác thực đến email của bạn…', 'Sending verification code to your email…')}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="one-time-code"
                  className="field w-44 text-center font-semibold tracking-[0.25em] tabular-nums"
                  placeholder="000000"
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  aria-label={t('Mã xác thực 6 chữ số', '6-digit verification code')}
                />
                <button type="submit" className="btn-primary" disabled={otpBusy || otpInput.length !== 6}>
                  {otpBusy ? t('Đang xác thực…', 'Verifying…') : t('Xác nhận & mở', 'Verify & open')}
                </button>
                <button
                  type="button"
                  className="btn-outline"
                  disabled={otpBusy}
                  onClick={() => void requestVerification(unlockTarget)}
                >
                  {t('Gửi lại mã', 'Resend code')}
                </button>
                <button
                  type="button"
                  className="text-sm text-muted hover:text-ink"
                  onClick={() => {
                    setUnlockTarget(null);
                    setOtpError(null);
                    setOtpInput('');
                  }}
                >
                  {t('Đóng', 'Cancel')}
                </button>
              </div>
              {otpError && (
                <p role="alert" className="err mt-3">
                  {otpError}
                </p>
              )}
            </form>
          )}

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
