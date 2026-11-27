'use client';

import { use, useCallback, useEffect, useState } from 'react';
import { ApiError, api, post } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { formatDate, formatMoney } from '@/lib/format';
import type { OfferView } from '@/lib/types';

type Action = 'ACCEPT' | 'DECLINE' | 'NEGOTIATE';

export default function OfferPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const { t, lang } = useApp();

  const [offer, setOffer] = useState<OfferView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [mode, setMode] = useState<'idle' | 'DECLINE' | 'NEGOTIATE'>('idle');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [submitErr, setSubmitErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api<OfferView>(`/public/offers/${encodeURIComponent(token)}`);
      setOffer(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('Không tải được thư mời nhận việc.', 'Could not load offer details.'));
    } finally {
      setLoading(false);
    }
  }, [token, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const respond = async (action: Action) => {
    if ((action === 'DECLINE' || action === 'NEGOTIATE') && reason.trim().length < 5) {
      setSubmitErr(t('Hãy nhập lý do hoặc đề xuất cụ thể (tối thiểu 5 ký tự).', 'Please enter your reason or proposal (at least 5 characters).'));
      return;
    }
    setBusy(true);
    setSubmitErr(null);
    try {
      const res = await post<{ status: string }>(`/public/offers/${encodeURIComponent(token)}/respond`, {
        action,
        reason: reason.trim() || undefined,
      });
      setOffer((cur) => (cur ? { ...cur, status: res?.status || (action === 'ACCEPT' ? 'ACCEPTED' : action === 'DECLINE' ? 'DECLINED' : 'NEGOTIATING') } : cur));
      setMode('idle');
    } catch (err) {
      setSubmitErr(err instanceof ApiError ? err.message : t('Gửi phản hồi thất bại. Hãy thử lại.', 'Could not submit response. Please retry.'));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="wrap py-16">
        <div className="max-w-[760px] space-y-4" aria-busy="true">
          <div className="h-9 w-2/3 animate-pulse rounded-full bg-lavender" />
          <div className="h-48 animate-pulse rounded-float bg-lavender" />
        </div>
      </div>
    );
  }

  if (error || !offer) {
    return (
      <div className="wrap py-16">
        <div role="alert" className="max-w-[640px] rounded-float border border-danger p-6 sm:p-8">
          <h1 className="text-2xl font-bold text-danger">{t('Liên kết không hợp lệ hoặc đã hết hạn', 'Invalid or expired link')}</h1>
          <p className="mt-2 text-muted">{error}</p>
          <button type="button" className="btn-outline mt-5" onClick={() => void load()}>
            {t('Thử lại', 'Retry')}
          </button>
        </div>
      </div>
    );
  }

  const expired = offer.status === 'EXPIRED' || (offer.expiresAt ? new Date(offer.expiresAt).getTime() < Date.now() : false);
  const responded = ['ACCEPTED', 'DECLINED', 'NEGOTIATING'].includes(offer.status);
  const canAct = !expired && !responded;

  return (
    <div className="wrap py-12 sm:py-16">
      <div className="max-w-[760px]">
        <p className="text-sm font-semibold text-indigo tabular-nums">
          {t('Thư mời nhận việc', 'Offer letter')}
          {offer.version ? ` · v${offer.version}` : ''}
        </p>
        <h1 className="h-section mt-1">{offer.jobTitle || t('Đề nghị nhận việc', 'Job offer')}</h1>
        {offer.candidateName && (
          <p className="mt-2 text-lg text-muted">
            {t('Gửi đến', 'Prepared for')} <strong className="text-ink">{offer.candidateName}</strong>
          </p>
        )}

        {offer.status === 'ACCEPTED' && (
          <div role="status" className="mt-6 rounded-card border border-ok bg-lavender p-5">
            <p className="font-bold text-ok">{t('Bạn đã chấp nhận thư mời nhận việc.', 'You have accepted this offer.')}</p>
            <p className="mt-1 text-sm text-muted">
              {t('Đội ngũ nhân sự sẽ gửi đường dẫn hoàn tất hồ sơ nhận việc (Pre-boarding) tới email của bạn.', 'Our HR team will email you the pre-boarding link shortly.')}
            </p>
          </div>
        )}
        {offer.status === 'DECLINED' && (
          <div role="status" className="mt-6 rounded-card border border-line bg-lavender p-5">
            <p className="font-bold">{t('Bạn đã từ chối thư mời này.', 'You have declined this offer.')}</p>
            <p className="mt-1 text-sm text-muted">{t('Cảm ơn bạn đã dành thời gian đồng hành cùng chúng tôi.', 'Thank you for your time throughout the process.')}</p>
          </div>
        )}
        {offer.status === 'NEGOTIATING' && (
          <div role="status" className="mt-6 rounded-card border border-electric bg-lavender p-5">
            <p className="font-bold text-indigo">{t('Đã gửi yêu cầu thương lượng.', 'Negotiation request sent.')}</p>
            <p className="mt-1 text-sm text-muted">{t('Nhà tuyển dụng sẽ liên hệ lại với bạn sớm.', 'Your recruiter will follow up with you soon.')}</p>
          </div>
        )}
        {expired && !responded && (
          <div role="alert" className="mt-6 rounded-card border border-danger p-5 text-danger">
            {t('Thư mời này đã quá hạn phản hồi. Hãy liên hệ nhà tuyển dụng nếu bạn cần gia hạn.', 'This offer has expired. Contact your recruiter if you need an extension.')}
          </div>
        )}

        <dl className="mt-8 divide-y divide-line rounded-float border border-line bg-white">
          {[
            [t('Mức lương cơ bản (Gross/tháng)', 'Base salary (gross/month)'), formatMoney(offer.baseSalary)],
            [t('Phụ cấp', 'Allowance'), formatMoney(offer.allowance)],
            [t('Thưởng / Đãi ngộ khác', 'Bonus / other'), formatMoney(offer.bonus)],
            [
              t('Thời gian thử việc', 'Probation period'),
              offer.probationMonths
                ? `${offer.probationMonths} ${t('tháng', 'months')}${offer.probationRate ? ` (${offer.probationRate}%)` : ''}`
                : '—',
            ],
            [t('Ngày dự kiến nhận việc', 'Expected start date'), formatDate(offer.startDate, lang)],
            [t('Hạn phản hồi thư mời', 'Respond by'), formatDate(offer.expiresAt, lang)],
          ].map(([k, v]) => (
            <div key={k} className="grid gap-1 px-6 py-4 sm:grid-cols-[240px_1fr]">
              <dt className="text-sm text-muted">{k}</dt>
              <dd className="font-semibold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>

        {canAct && (
          <section className="mt-8 rounded-float border border-line bg-white p-6 sm:p-8" aria-label={t('Phản hồi thư mời', 'Respond to offer')}>
            <h2 className="text-xl font-bold">{t('Phản hồi của bạn', 'Your response')}</h2>
            <p className="mt-1 text-sm text-muted">
              {t('Thời điểm và địa chỉ phản hồi sẽ được ghi nhận để xác thực thỏa thuận.', 'Your response timestamp and IP are recorded to confirm your decision.')}
            </p>

            {mode === 'idle' ? (
              <div className="mt-5 flex flex-wrap gap-3">
                <button type="button" className="btn-primary" disabled={busy} onClick={() => void respond('ACCEPT')}>
                  {busy ? t('Đang xác nhận…', 'Confirming…') : t('Chấp nhận thư mời', 'Accept offer')}
                </button>
                <button type="button" className="btn-outline" disabled={busy} onClick={() => { setMode('NEGOTIATE'); setSubmitErr(null); }}>
                  {t('Yêu cầu thương lượng', 'Request negotiation')}
                </button>
                <button type="button" className="btn-ghost text-danger" disabled={busy} onClick={() => { setMode('DECLINE'); setSubmitErr(null); }}>
                  {t('Từ chối thư mời', 'Decline offer')}
                </button>
              </div>
            ) : (
              <form
                className="mt-5"
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  void respond(mode);
                }}
              >
                <label htmlFor="offer-reason" className="label">
                  {mode === 'NEGOTIATE'
                    ? t('Nội dung bạn muốn trao đổi thêm (mức lương, ngày nhận việc…)', 'What would you like to discuss (salary, start date…)?')
                    : t('Lý do từ chối (giúp chúng tôi cải thiện)', 'Reason for declining')}
                </label>
                <textarea
                  id="offer-reason"
                  rows={4}
                  className="field py-3"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  aria-invalid={!!submitErr}
                />
                <div className="mt-4 flex flex-wrap gap-3">
                  <button type="submit" className="btn-primary" disabled={busy}>
                    {busy
                      ? t('Đang gửi…', 'Sending…')
                      : mode === 'NEGOTIATE'
                        ? t('Gửi yêu cầu thương lượng', 'Send negotiation request')
                        : t('Xác nhận từ chối', 'Confirm decline')}
                  </button>
                  <button type="button" className="btn-ghost" disabled={busy} onClick={() => { setMode('idle'); setReason(''); setSubmitErr(null); }}>
                    {t('Hủy', 'Cancel')}
                  </button>
                </div>
              </form>
            )}

            {submitErr && (
              <p role="alert" className="err mt-4">
                {submitErr}
              </p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
