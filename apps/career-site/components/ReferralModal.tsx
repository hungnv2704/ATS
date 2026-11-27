'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  blur,
  shift,
  transition as motionTransition,
  useShouldReduceMotion,
  useTempoTransition,
} from '@animate-ui/react/utils/motion';
import { ApiError, SHOW_DEMO_HINT, post } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { validEmail } from '@/lib/format';
import type { JobSummary } from '@/lib/types';
import { Modal } from './Modal';

interface VerifyResult {
  referralCode: string;
  link?: string;
  bonusText?: string;
}

const STEP_ORDER = { email: 0, otp: 1, done: 2 } as const;

export function ReferralModal({ open, job, onClose }: { open: boolean; job: JobSummary; onClose: () => void }) {
  const { t } = useApp();
  const reduce = useShouldReduceMotion();
  const panelIn = useTempoTransition(motionTransition.panelIn);
  const panelOut = useTempoTransition(motionTransition.panelOut);

  const [step, setStep] = useState<'email' | 'otp' | 'done'>('email');
  const [direction, setDirection] = useState<1 | -1>(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [demoOtp, setDemoOtp] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [copied, setCopied] = useState(false);

  const goStep = (next: 'email' | 'otp' | 'done') => {
    setDirection(STEP_ORDER[next] >= STEP_ORDER[step] ? 1 : -1);
    setStep(next);
  };

  useEffect(() => {
    if (!open) return;
    setStep('email');
    setDirection(1);
    setEmail('');
    setOtp('');
    setDemoOtp(null);
    setBusy(false);
    setError(null);
    setResult(null);
    setCopied(false);
  }, [open, job.slug]);

  const requestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validEmail(email)) return setError(t('Email chưa đúng định dạng.', 'Invalid email format.'));
    setBusy(true);
    setError(null);
    try {
      const r = await post<{ demoOtp?: string }>('/public/referrals/request-otp', { email: email.trim() });
      setDemoOtp(r?.demoOtp ?? null);
      goStep('otp');
    } catch (err) {
      setError(
        err instanceof ApiError && err.status !== 0
          ? err.message
          : t('Địa chỉ email không đủ điều kiện hoặc không kết nối được máy chủ.', 'Email is not eligible or the server is unreachable.'),
      );
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp)) return setError(t('Mã OTP gồm 6 chữ số.', 'The OTP has 6 digits.'));
    setBusy(true);
    setError(null);
    try {
      const r = await post<VerifyResult>('/public/referrals/verify', { email: email.trim(), otp, jobSlug: job.slug });
      setResult(r);
      goStep('done');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('Xác thực thất bại.', 'Verification failed.'));
    } finally {
      setBusy(false);
    }
  };

  const link =
    result &&
    (result.link ?? `${window.location.origin}/jobs/${job.slug}?ref=${encodeURIComponent(result.referralCode)}`);

  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      window.prompt(t('Sao chép link:', 'Copy link:'), link);
    }
  };

  const share = (base: string) => (link ? `${base}${encodeURIComponent(link)}` : undefined);

  const stepInitial = {
    opacity: 0,
    filter: blur.panel,
    transform: reduce ? 'translateX(0px)' : `translateX(${direction * shift.step}px)`,
  };
  const stepAnimate = {
    opacity: 1,
    filter: 'blur(0px)',
    transform: 'translateX(0px)',
    transition: panelIn,
    transitionEnd: { filter: 'none' },
  };
  const stepExit = {
    opacity: 0,
    filter: blur.panel,
    transform: reduce ? 'translateX(0px)' : `translateX(${-direction * shift.step}px)`,
    transition: panelOut,
  };

  return (
    <Modal open={open} onClose={onClose} title={t('Lấy link giới thiệu', 'Get referral link')}>
      <div className="p-6 pt-14 sm:p-8 sm:pt-14">
        <h2 className="text-[26px] font-bold leading-[1.15]">{t('Lấy link giới thiệu', 'Get your referral link')}</h2>
        <p className="mt-1 text-muted">{job.title}</p>

        <AnimatePresence mode="wait" initial={false}>
          {step === 'email' && (
            <motion.form
              key="ref-email"
              initial={stepInitial}
              animate={stepAnimate}
              exit={stepExit}
              onSubmit={requestOtp}
              className="mt-6"
              noValidate
            >
              <label className="label" htmlFor="ref-email">{t('Email công ty của bạn', 'Your company email')}</label>
              <input id="ref-email" data-autofocus type="email" autoComplete="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!error} />
              <p className="hint">{t('Chúng tôi gửi mã OTP 6 số tới email này để xác thực bạn là nhân viên.', 'We send a 6-digit OTP to confirm you are an employee.')}</p>
              {error && <p role="alert" className="err">{error}</p>}
              <button type="submit" className="btn-primary mt-5" disabled={busy}>{busy ? t('Đang gửi…', 'Sending…') : t('Gửi mã OTP', 'Send OTP')}</button>
            </motion.form>
          )}

          {step === 'otp' && (
            <motion.form
              key="ref-otp"
              initial={stepInitial}
              animate={stepAnimate}
              exit={stepExit}
              onSubmit={verify}
              className="mt-6"
              noValidate
            >
              <label className="label" htmlFor="ref-otp">{t('Mã OTP', 'OTP')}</label>
              <input id="ref-otp" data-autofocus inputMode="numeric" maxLength={6} autoComplete="one-time-code" className="field tracking-[0.4em] tabular-nums" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} aria-invalid={!!error} />
              <p className="hint">{t('Nhập sai quá 3 lần, tính năng sẽ khóa 15 phút.', 'After 3 wrong attempts this is locked for 15 minutes.')}</p>
              {SHOW_DEMO_HINT && demoOtp && (
                <p className="mt-2 rounded-field border border-electric bg-lavender px-3 py-2 text-sm">
                  {t('Mã xác thực nhanh (môi trường thử nghiệm):', 'Quick verification code (test environment):')}{' '}
                  <strong className="tabular-nums">{demoOtp}</strong>
                </p>
              )}
              {error && <p role="alert" className="err">{error}</p>}
              <div className="mt-5 flex gap-3">
                <button type="submit" className="btn-primary" disabled={busy}>{busy ? t('Đang xác nhận…', 'Verifying…') : t('Xác nhận', 'Confirm')}</button>
                <button type="button" className="btn-ghost" onClick={() => { goStep('email'); setOtp(''); setError(null); }}>{t('Đổi email', 'Change email')}</button>
              </div>
            </motion.form>
          )}

          {step === 'done' && link && (
            <motion.div
              key="ref-done"
              initial={stepInitial}
              animate={stepAnimate}
              exit={stepExit}
              className="mt-6"
            >
              <label className="label" htmlFor="ref-link">{t('Link giới thiệu của bạn', 'Your referral link')}</label>
              <input id="ref-link" readOnly className="field" value={link} onFocus={(e) => e.currentTarget.select()} />
              {result?.bonusText && <p className="mt-3 rounded-field bg-lavender p-3 text-sm">{result.bonusText}</p>}
              <div className="mt-5 flex flex-wrap gap-3">
                <button type="button" data-autofocus className="btn-primary" onClick={copy}>{copied ? t('Đã sao chép link', 'Link copied') : t('Sao chép link', 'Copy link')}</button>
                <a className="btn-outline" target="_blank" rel="noopener noreferrer" href={share('https://www.facebook.com/sharer/sharer.php?u=')}>Facebook</a>
                <a className="btn-outline" target="_blank" rel="noopener noreferrer" href={share('https://www.linkedin.com/sharing/share-offsite/?url=')}>LinkedIn</a>
                <a className="btn-outline" target="_blank" rel="noopener noreferrer" href={share('https://zalo.me/share?url=')}>Zalo</a>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Modal>
  );
}
