'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ApiError, post } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { validEmail } from '@/lib/format';

function UnsubscribeInner() {
  const { t } = useApp();
  const params = useSearchParams();
  const initEmail = params.get('email') ?? '';
  const token = params.get('token') ?? undefined;

  const [email, setEmail] = useState(initEmail);
  const [status, setStatus] = useState<'idle' | 'busy' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    async (eVal: string) => {
      if (!validEmail(eVal)) {
        setError(t('Email chưa đúng định dạng.', 'Invalid email format.'));
        return;
      }
      setStatus('busy');
      setError(null);
      try {
        await post('/public/unsubscribe', { email: eVal.trim(), token });
        setStatus('done');
      } catch (err) {
        setStatus('idle');
        setError(err instanceof ApiError ? err.message : t('Không xử lý được yêu cầu. Hãy thử lại.', 'Could not process request. Please retry.'));
      }
    },
    [token, t],
  );

  // 1-click opt-out when arriving from an email link with ?email=... (and optional ?token=...)
  useEffect(() => {
    if (initEmail && validEmail(initEmail)) {
      void run(initEmail);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="wrap py-12 sm:py-16">
      <div className="max-w-[600px] rounded-float border border-line bg-white p-6 sm:p-8">
        <h1 className="h-section">{t('Hủy nhận tin tuyển dụng', 'Unsubscribe from job emails')}</h1>
        <p className="mt-3 text-muted">
          {t(
            'Sau khi hủy, chúng tôi sẽ ngừng gửi email giới thiệu cơ hội nghề nghiệp mới (Talent Pool). Các email liên quan đến hồ sơ bạn đang ứng tuyển vẫn được gửi bình thường.',
            'Once unsubscribed, we will stop sending Talent Pool opportunity emails. Updates for active applications are unaffected.',
          )}
        </p>

        {status === 'done' ? (
          <div role="status" className="mt-6 rounded-card border border-ok bg-lavender p-5">
            <p className="font-bold text-ok">{t('Đã hủy đăng ký thành công.', 'You have been unsubscribed.')}</p>
            <p className="mt-1 text-sm text-muted">
              {t(`Email ${email.trim()} đã được gỡ khỏi danh sách nhận tin tuyển dụng.`, `${email.trim()} has been removed from Talent Pool emails.`)}
            </p>
            <Link href="/" className="btn-outline mt-4">
              {t('Quay lại trang tuyển dụng', 'Back to careers')}
            </Link>
          </div>
        ) : (
          <form
            className="mt-6"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void run(email);
            }}
          >
            <label htmlFor="unsub-email" className="label">
              {t('Email của bạn', 'Your email')}
            </label>
            <input
              id="unsub-email"
              type="email"
              autoComplete="email"
              className="field"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={!!error}
            />
            {error && (
              <p role="alert" className="err">
                {error}
              </p>
            )}
            <button type="submit" className="btn-primary mt-5" disabled={status === 'busy'}>
              {status === 'busy' ? t('Đang xử lý…', 'Processing…') : t('Xác nhận hủy nhận tin', 'Confirm unsubscribe')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function UnsubscribePage() {
  return (
    <Suspense fallback={<div className="wrap py-16 text-muted">Đang tải…</div>}>
      <UnsubscribeInner />
    </Suspense>
  );
}
