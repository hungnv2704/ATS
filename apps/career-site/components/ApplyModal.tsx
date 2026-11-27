'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  blur,
  shift,
  transition as motionTransition,
  useShouldReduceMotion,
  useTempoTransition,
} from '@animate-ui/react/utils/motion';
import { ApiError, SHOW_DEMO_HINT, api, post } from '@/lib/api';
import { useApp, type ApplyOptions } from '@/lib/app-context';
import { formatBytes, formatDate, validEmail, validPhone, validateCv } from '@/lib/format';
import { ReferrerBadge, useRefCode, useReferrer } from '@/lib/referral';
import type { JobDetail, ScreeningQuestion } from '@/lib/types';
import { Modal } from './Modal';

export function ApplyModal() {
  const { apply, closeApply } = useApp();
  const [cachedOpts, setCachedOpts] = useState<ApplyOptions>({});

  useEffect(() => {
    if (apply) setCachedOpts(apply);
  }, [apply]);

  return <ApplyFlow open={!!apply} opts={apply ?? cachedOpts} onClose={closeApply} />;
}

type Errors = Record<string, string>;

function ApplyFlow({ open, opts, onClose }: { open: boolean; opts: ApplyOptions; onClose: () => void }) {
  const { t, lang } = useApp();
  const reduce = useShouldReduceMotion();
  const panelIn = useTempoTransition(motionTransition.panelIn);
  const panelOut = useTempoTransition(motionTransition.panelOut);

  const refCode = useRefCode();
  const { info: referrer, invalid: refInvalid } = useReferrer(refCode);
  const job = opts.job ?? null;

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [file, setFile] = useState<File | null>(opts.file ?? null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [linkedin, setLinkedin] = useState('');
  const [referral, setReferral] = useState('');
  const [questions, setQuestions] = useState<ScreeningQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Errors>({});

  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtp, setDemoOtp] = useState<string | null>(null);
  const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
  const [verificationToken, setVerificationToken] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);

  const [consent, setConsent] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<{ message: string; network: boolean; duplicate?: string } | null>(null);
  const [updateExisting, setUpdateExisting] = useState(false);
  const [trackingCode, setTrackingCode] = useState<string | null>(null);

  const goStep = (target: 1 | 2 | 3) => {
    setDirection(target >= step ? 1 : -1);
    setStep(target);
  };

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setDirection(1);
    setFile(opts.file ?? null);
    setFileError(null);
    setDrag(false);
    setFullName('');
    setEmail('');
    setPhone('');
    setLinkedin('');
    setReferral(refCode || '');
    setQuestions([]);
    setAnswers({});
    setErrors({});
    setOtp('');
    setOtpSent(false);
    setDemoOtp(null);
    setVerifiedEmail(null);
    setVerificationToken('');
    setOtpBusy(false);
    setOtpError(null);
    setConsent(false);
    setMarketing(false);
    setSubmitting(false);
    setSubmitError(null);
    setUpdateExisting(false);
    setTrackingCode(null);
  }, [open, opts.file, opts.job?.slug, refCode]);

  const referralLocked = !!refCode;
  useEffect(() => {
    if (refCode) setReferral(refCode);
  }, [refCode]);

  useEffect(() => {
    if (!open || !job?.slug) return;
    let cancelled = false;
    api<JobDetail>(`/public/jobs/${encodeURIComponent(job.slug)}`)
      .then((d) => !cancelled && setQuestions(d.screeningQuestions ?? []))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [open, job?.slug]);

  const emailVerified = verifiedEmail !== null && verifiedEmail === email.trim().toLowerCase();

  const pick = (f: File | undefined) => {
    if (!f) return;
    const err = validateCv(f);
    setFileError(err);
    setFile(err ? null : f);
  };

  const next1 = () => {
    if (!file) return setFileError(t('Hãy chọn file CV (PDF, DOC hoặc DOCX, tối đa 5 MB) để tiếp tục.', 'Choose a CV file (PDF, DOC or DOCX, max 5 MB) to continue.'));
    goStep(2);
  };

  const sendOtp = async () => {
    if (!validEmail(email)) return setErrors((e) => ({ ...e, email: t('Email chưa đúng định dạng.', 'Invalid email format.') }));
    setOtpBusy(true);
    setOtpError(null);
    try {
      const r = await post<{ demoOtp?: string }>('/public/otp/request', { email: email.trim(), purpose: 'APPLY' });
      setDemoOtp(r?.demoOtp ?? null);
      setOtpSent(true);
    } catch (err) {
      setOtpError(err instanceof ApiError ? err.message : t('Không gửi được mã OTP.', 'Could not send OTP.'));
    } finally {
      setOtpBusy(false);
    }
  };

  const verifyOtp = async () => {
    if (!/^\d{6}$/.test(otp)) return setOtpError(t('Mã OTP gồm 6 chữ số.', 'The OTP has 6 digits.'));
    setOtpBusy(true);
    setOtpError(null);
    try {
      const r = await post<{ verificationToken: string }>('/public/otp/verify', { email: email.trim(), otp });
      setVerificationToken(r.verificationToken);
      setVerifiedEmail(email.trim().toLowerCase());
      setErrors((e) => ({ ...e, otp: '' }));
    } catch (err) {
      setOtpError(err instanceof ApiError ? err.message : t('Xác minh thất bại.', 'Verification failed.'));
    } finally {
      setOtpBusy(false);
    }
  };

  const next2 = () => {
    const e: Errors = {};
    if (fullName.trim().length < 2) e.fullName = t('Hãy nhập họ và tên.', 'Enter your full name.');
    if (!validEmail(email)) e.email = t('Email chưa đúng định dạng.', 'Invalid email format.');
    if (!validPhone(phone)) e.phone = t('Số điện thoại chưa đúng. Ví dụ: 0901234567 hoặc +84901234567.', 'Invalid phone number, e.g. 0901234567 or +84901234567.');
    if (linkedin.trim() && !/^https?:\/\/.+\..+/.test(linkedin.trim())) e.linkedin = t('Link cần bắt đầu bằng https://', 'The link must start with https://');
    for (const q of questions) {
      if (q.required && !answers[q.id]?.trim()) e[`q-${q.id}`] = t('Câu hỏi này bắt buộc.', 'This question is required.');
    }
    if (!e.email && !emailVerified) e.otp = t('Hãy xác minh email bằng mã OTP.', 'Verify your email with the OTP.');
    setErrors(e);
    if (Object.keys(e).length === 0) goStep(3);
    else {
      window.setTimeout(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0);
    }
  };

  const submit = async (update = false) => {
    if (!consent) {
      setErrors({ consent: t('Bạn bắt buộc phải đồng ý với chính sách xử lý dữ liệu cá nhân để nộp hồ sơ.', 'You must agree to the personal data policy to apply.') });
      return;
    }
    if (!file) return;
    setErrors({});
    setSubmitting(true);
    setSubmitError(null);
    const fd = new FormData();
    fd.append('cv', file);
    if (job?.slug) fd.append('jobSlug', job.slug);
    fd.append('fullName', fullName.trim());
    fd.append('email', email.trim());
    fd.append('phone', phone.trim());
    if (linkedin.trim()) fd.append('linkedinUrl', linkedin.trim());
    fd.append('screeningAnswers', JSON.stringify(answers));
    if (referral.trim()) fd.append('referralCode', referral.trim());
    fd.append('consentAgreed', 'true');
    fd.append('marketingConsent', String(marketing));
    fd.append('verificationToken', verificationToken);
    if (update || updateExisting) fd.append('updateExisting', 'true');
    try {
      const r = await api<{ trackingCode: string }>('/public/applications', { method: 'POST', body: fd });
      setTrackingCode(r.trackingCode);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        const at = typeof err.body.appliedAt === 'string' ? formatDate(err.body.appliedAt, lang) : '';
        setSubmitError({
          message: t(`Bạn đã nộp vị trí này${at ? ` ngày ${at}` : ''}. Bạn có muốn cập nhật CV?`, `You already applied for this role${at ? ` on ${at}` : ''}. Do you want to update your CV?`),
          network: false,
          duplicate: at || 'yes',
        });
      } else if (err instanceof ApiError) {
        setSubmitError({ message: err.message, network: err.isNetwork });
      } else {
        setSubmitError({ message: t('Có lỗi không xác định.', 'Unknown error.'), network: true });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const title = job ? job.title : t('Hồ sơ mở', 'Open application');
  const stepNames = [t('CV', 'CV'), t('Thông tin', 'Details'), t('Xác nhận', 'Confirm')];
  const trackHref = trackingCode
    ? `/track?code=${encodeURIComponent(trackingCode)}&email=${encodeURIComponent(email.trim())}`
    : '/track';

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
    <Modal
      open={open}
      onClose={onClose}
      title={trackingCode ? t('Đã nhận hồ sơ', 'Application received') : t('Nộp CV', 'Apply')}
      dismissible={!submitting}
    >
      <div className="p-6 pt-14 sm:p-8 sm:pt-14">
        <AnimatePresence mode="wait" initial={false}>
          {trackingCode ? (
            <motion.div key="done" initial={stepInitial} animate={stepAnimate} exit={stepExit}>
              <h2 className="text-[26px] font-bold leading-[1.15]">{t('Đã nhận hồ sơ', 'Application received')}</h2>
              <p className="mt-2 text-muted">
                {t('Nộp hồ sơ thành công. Đội ngũ tuyển dụng đã tiếp nhận hồ sơ và sẽ liên hệ với bạn trong thời gian sớm nhất.', 'Application submitted. Our recruiting team has received it and will contact you soon.')}
              </p>
              <div className="mt-6 rounded-drop bg-lavender p-5">
                <p className="text-sm text-muted">{t('Mã hồ sơ của bạn', 'Your tracking code')}</p>
                <p className="mt-1 break-all text-2xl font-extrabold tracking-wide text-indigo tabular-nums" data-autofocus tabIndex={-1}>{trackingCode}</p>
              </div>
              <h3 className="mt-6 text-lg font-semibold">{t('Các bước tiếp theo', 'Next steps')}</h3>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted marker:text-electric">
                <li>{t(`Chúng tôi đã gửi email xác nhận tới ${email.trim()}, kèm mã hồ sơ.`, `A confirmation email with your code was sent to ${email.trim()}.`)}</li>
                <li>{t('Nhà tuyển dụng xem hồ sơ và phản hồi trong khoảng 5 ngày làm việc.', 'A recruiter reviews your application and replies within about 5 working days.')}</li>
                <li>{t('Bạn có thể xem bước hiện tại bất cứ lúc nào bằng mã hồ sơ.', 'You can check your current step any time with your code.')}</li>
              </ol>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href={trackHref} className="btn-primary" onClick={onClose}>{t('Theo dõi trạng thái', 'Track application')}</Link>
                <button type="button" className="btn-outline" onClick={onClose}>{t('Đóng', 'Close')}</button>
              </div>
            </motion.div>
          ) : (
            <motion.div key="form" initial={false}>
              <p className="text-sm font-semibold text-muted">{t('Đang nộp vào', 'Applying to')}: <span className="text-ink">{title}</span></p>
              <h2 className="mt-1 text-[26px] font-bold leading-[1.15]">{t('Nộp CV', 'Apply with CV')}</h2>

              <ol className="mt-5 flex gap-2" aria-label={t('Tiến độ', 'Progress')}>
                {stepNames.map((n, i) => (
                  <li key={n} aria-current={step === i + 1 ? 'step' : undefined} className="flex-1">
                    <div className={`h-1 rounded-full transition-colors ${i + 1 <= step ? 'bg-electric' : 'bg-line'}`} aria-hidden="true" />
                    <p className={`mt-1 text-sm tabular-nums ${step === i + 1 ? 'font-semibold text-ink' : 'text-muted'}`}>{i + 1}. {n}</p>
                  </li>
                ))}
              </ol>

              <AnimatePresence mode="wait" initial={false}>
                {step === 1 && (
                  <motion.div key="step-1" initial={stepInitial} animate={stepAnimate} exit={stepExit} className="mt-6">
                    <input ref={picker} type="file" className="sr-only" tabIndex={-1} aria-label={t('Chọn file CV', 'Choose CV file')} accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(e) => pick(e.target.files?.[0])} />
                    <button
                      type="button"
                      data-autofocus
                      onClick={() => picker.current?.click()}
                      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
                      onDragLeave={() => setDrag(false)}
                      onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
                      className={`flex min-h-[160px] w-full flex-col items-center justify-center rounded-drop border-2 border-dashed px-4 text-center transition-colors ${drag ? 'border-indigo bg-softpurple' : 'border-electric bg-lavender'}`}
                    >
                      {file ? (
                        <>
                          <span className="break-all font-semibold">{file.name}</span>
                          <span className="text-sm text-muted tabular-nums">{formatBytes(file.size)} · {t('Bấm để đổi file', 'Click to change file')}</span>
                        </>
                      ) : (
                        <>
                          <span className="font-semibold">{t('Thả CV vào đây hoặc bấm để chọn', 'Drop your CV here or click to choose')}</span>
                          <span className="text-sm text-muted tabular-nums">PDF, DOC, DOCX · {t('tối đa', 'max')} 5 MB</span>
                        </>
                      )}
                    </button>
                    {fileError && <p role="alert" className="err">{fileError}</p>}
                    <div className="mt-6 flex justify-end">
                      <button type="button" className="btn-primary" onClick={next1}>{t('Tiếp tục', 'Continue')}</button>
                    </div>
                  </motion.div>
                )}

                {step === 2 && (
                  <motion.form
                    key="step-2"
                    initial={stepInitial}
                    animate={stepAnimate}
                    exit={stepExit}
                    className="mt-6 space-y-4"
                    noValidate
                    onSubmit={(e) => { e.preventDefault(); next2(); }}
                  >
                    <Field id="a-name" label={t('Họ và tên', 'Full name')} error={errors.fullName} required>
                      <input id="a-name" data-autofocus className="field" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} aria-invalid={!!errors.fullName} />
                    </Field>
                    <Field id="a-email" label="Email" error={errors.email} required>
                      <input id="a-email" type="email" className="field" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errors.email} />
                    </Field>

                    <div className="rounded-drop border border-line p-4">
                      <p className="text-sm font-semibold">{t('Xác minh email', 'Verify email')}</p>
                      {emailVerified ? (
                        <p role="status" className="mt-2 font-semibold text-ok">✓ {t('Đã xác minh', 'Verified')} {email.trim()}</p>
                      ) : (
                        <>
                          <p className="hint">{t('Chúng tôi gửi mã OTP 6 số tới email của bạn để chống hồ sơ rác.', 'We email you a 6-digit OTP to prevent spam applications.')}</p>
                          <div className="mt-3 flex flex-wrap items-end gap-3">
                            <button type="button" className="btn-outline" onClick={sendOtp} disabled={otpBusy}>{otpSent ? t('Gửi lại mã', 'Resend code') : t('Gửi mã OTP', 'Send OTP')}</button>
                            {otpSent && (
                              <>
                                <div>
                                  <label htmlFor="a-otp" className="label">{t('Mã OTP', 'OTP')}</label>
                                  <input id="a-otp" inputMode="numeric" maxLength={6} autoComplete="one-time-code" className="field w-40 tracking-[0.4em] tabular-nums" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} aria-invalid={!!otpError} />
                                </div>
                                <button type="button" className="btn-primary" onClick={verifyOtp} disabled={otpBusy}>{t('Xác minh', 'Verify')}</button>
                              </>
                            )}
                          </div>
                          {SHOW_DEMO_HINT && otpSent && demoOtp && (
                            <p className="mt-3 rounded-field border border-electric bg-lavender px-3 py-2 text-sm">
                              {t('Mã xác thực nhanh (môi trường thử nghiệm):', 'Quick verification code (test environment):')}{' '}
                              <strong className="tabular-nums">{demoOtp}</strong>
                            </p>
                          )}
                          {otpError && <p role="alert" className="err">{otpError}</p>}
                          {errors.otp && !otpError && <p role="alert" className="err">{errors.otp}</p>}
                        </>
                      )}
                    </div>

                    <Field id="a-phone" label={t('Số điện thoại', 'Phone')} error={errors.phone} required>
                      <input id="a-phone" type="tel" className="field tabular-nums" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} aria-invalid={!!errors.phone} />
                    </Field>
                    <Field id="a-linkedin" label={t('LinkedIn hoặc Portfolio (không bắt buộc)', 'LinkedIn or portfolio (optional)')} error={errors.linkedin}>
                      <input id="a-linkedin" type="url" className="field" autoComplete="url" value={linkedin} onChange={(e) => setLinkedin(e.target.value)} aria-invalid={!!errors.linkedin} />
                    </Field>

                    {questions.length > 0 && (
                      <fieldset className="space-y-4 rounded-drop border border-line p-4">
                        <legend className="px-1 text-sm font-semibold">{t('Câu hỏi của vị trí này', 'Questions for this role')}</legend>
                        {questions.map((q) => (
                          <Field key={q.id} id={`a-q-${q.id}`} label={q.question} error={errors[`q-${q.id}`]} required={q.required}>
                            <input id={`a-q-${q.id}`} type={q.type === 'number' ? 'number' : 'text'} className="field" value={answers[q.id] ?? ''} onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))} aria-invalid={!!errors[`q-${q.id}`]} />
                          </Field>
                        ))}
                      </fieldset>
                    )}

                    <div>
                      <label htmlFor="a-ref" className="label">{t('Mã giới thiệu (nếu có)', 'Referral code (optional)')}</label>
                      <input id="a-ref" className="field read-only:bg-lavender" value={referral} onChange={(e) => setReferral(e.target.value)} readOnly={referralLocked} aria-describedby="a-ref-hint" />
                      <div id="a-ref-hint" className="mt-2">
                        <ReferrerBadge info={referrer} t={t} />
                        {referralLocked && refInvalid && <p className="hint">{t('Mã giới thiệu không hợp lệ. Đơn của bạn vẫn được tiếp nhận theo kênh thông thường (Career Portal).', 'Invalid referral code. Your application is still accepted through the regular Career Portal channel.')}</p>}
                      </div>
                    </div>

                    <div className="flex justify-between pt-2">
                      <button type="button" className="btn-ghost" onClick={() => goStep(1)}>{t('Quay lại', 'Back')}</button>
                      <button type="submit" className="btn-primary">{t('Tiếp tục', 'Continue')}</button>
                    </div>
                  </motion.form>
                )}

                {step === 3 && (
                  <motion.div key="step-3" initial={stepInitial} animate={stepAnimate} exit={stepExit} className="mt-6">
                    <dl className="divide-y divide-line rounded-drop border border-line">
                      {[
                        [t('Vị trí', 'Role'), title],
                        [t('CV', 'CV'), file ? `${file.name} (${formatBytes(file.size)})` : ''],
                        [t('Họ và tên', 'Full name'), fullName],
                        ['Email', `${email} ✓`],
                        [t('Điện thoại', 'Phone'), phone],
                        ...(linkedin ? [['LinkedIn', linkedin]] : []),
                        ...(referral ? [[t('Mã giới thiệu', 'Referral'), referral]] : []),
                      ].map(([k, v]) => (
                        <div key={k} className="grid gap-1 px-4 py-3 sm:grid-cols-[140px_1fr]">
                          <dt className="text-sm text-muted">{k}</dt>
                          <dd className="break-all font-medium">{v}</dd>
                        </div>
                      ))}
                    </dl>

                    <div className={`mt-5 rounded-drop border p-4 ${errors.consent ? 'border-danger' : 'border-line'}`}>
                      <label className="flex cursor-pointer items-start gap-3">
                        <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-indigo" checked={consent} onChange={(e) => { setConsent(e.target.checked); setErrors({}); }} aria-invalid={!!errors.consent} aria-describedby={errors.consent ? 'consent-err' : undefined} />
                        <span className="text-sm">
                          {t('Tôi xác nhận đã đọc, hiểu rõ và đồng ý cho phép Doanh nghiệp thu thập và xử lý dữ liệu cá nhân của tôi phục vụ mục đích tuyển dụng theo Nghị định 13/2023/NĐ-CP và Quy chế bảo mật dữ liệu.', 'I confirm I have read, understood and agree that the Company collects and processes my personal data for recruitment under Decree 13/2023/ND-CP and the data privacy policy.')} <strong className="text-danger" aria-hidden="true">*</strong>
                        </span>
                      </label>
                      {errors.consent && <p id="consent-err" role="alert" className="err">{errors.consent}</p>}
                    </div>
                    <label className="mt-3 flex cursor-pointer items-start gap-3 px-1">
                      <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-indigo" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} />
                      <span className="text-sm">{t('Tôi đồng ý cho phép Công ty lưu trữ hồ sơ và liên hệ với tôi khi có các cơ hội nghề nghiệp phù hợp trong tương lai. (không bắt buộc)', 'I agree that the Company keeps my profile and contacts me about suitable future opportunities. (optional)')}</span>
                    </label>

                    {submitError && (
                      <div role="alert" className="mt-5 rounded-drop border border-danger p-4">
                        <p className="font-medium text-danger">{submitError.message}</p>
                        <div className="mt-3 flex flex-wrap gap-3">
                          {submitError.duplicate ? (
                            <button type="button" className="btn-primary" onClick={() => { setUpdateExisting(true); void submit(true); }}>{t('Cập nhật CV', 'Update CV')}</button>
                          ) : (
                            <button type="button" className="btn-primary" onClick={() => void submit()}>{submitError.network ? t('Thử gửi lại', 'Retry sending') : t('Gửi lại', 'Send again')}</button>
                          )}
                          {submitError.network && <span className="self-center text-sm text-muted">{t('Dữ liệu bạn đã nhập vẫn được giữ nguyên.', 'Your entered data is kept.')}</span>}
                        </div>
                      </div>
                    )}

                    <div className="mt-6 flex justify-between">
                      <button type="button" className="btn-ghost" onClick={() => goStep(2)} disabled={submitting}>{t('Quay lại', 'Back')}</button>
                      <button type="button" className="btn-primary" onClick={() => void submit()} disabled={submitting}>{submitting ? t('Đang gửi…', 'Sending…') : t('Gửi hồ sơ', 'Submit application')}</button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Modal>
  );
}

function Field({ id, label, error, required, children }: { id: string; label: string; error?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
        {required && <span className="text-danger" aria-hidden="true"> *</span>}
      </label>
      {children}
      {error && <p role="alert" className="err">{error}</p>}
    </div>
  );
}
