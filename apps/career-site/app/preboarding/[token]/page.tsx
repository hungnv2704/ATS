'use client';

import { use, useCallback, useEffect, useState } from 'react';
import { ApiError, api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { formatBytes, formatDate } from '@/lib/format';
import type { Person, PreboardingView } from '@/lib/types';

const MAX_DOC_BYTES = 10 * 1024 * 1024;
const DOC_EXT = ['.pdf', '.jpg', '.jpeg', '.png'];

function validateDoc(file: File | null, requiredLabel: string): string | null {
  if (!file) return `Hãy tải lên ${requiredLabel}.`;
  const name = file.name.toLowerCase();
  if (!DOC_EXT.some((e) => name.endsWith(e))) return 'Chỉ hỗ trợ file PDF, JPG hoặc PNG.';
  if (file.size > MAX_DOC_BYTES) return `File nặng ${formatBytes(file.size)}, vượt giới hạn 10 MB.`;
  return null;
}

export default function PreboardingPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const { t, lang } = useApp();

  const [data, setData] = useState<PreboardingView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [cccdNumber, setCccdNumber] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [taxCode, setTaxCode] = useState('');
  const [cccdFile, setCccdFile] = useState<File | null>(null);
  const [bankFile, setBankFile] = useState<File | null>(null);
  const [taxFile, setTaxFile] = useState<File | null>(null);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [submitErr, setSubmitErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<PreboardingView>(`/public/preboarding/${encodeURIComponent(token)}`);
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('Không tải được trang chuẩn bị nhận việc.', 'Could not load pre-boarding portal.'));
    } finally {
      setLoading(false);
    }
  }, [token, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!/^\d{9,12}$/.test(cccdNumber.trim())) errs.cccdNumber = t('Số CCCD/CMND gồm 9 đến 12 chữ số.', 'ID number must be 9–12 digits.');
    if (bankName.trim().length < 2) errs.bankName = t('Hãy nhập tên ngân hàng.', 'Enter your bank name.');
    if (!/^\d{6,20}$/.test(bankAccount.replace(/\s/g, ''))) errs.bankAccount = t('Số tài khoản ngân hàng chưa hợp lệ.', 'Invalid bank account number.');
    if (taxCode.trim() && !/^\d{10}(\d{3})?$/.test(taxCode.trim())) errs.taxCode = t('Mã số thuế gồm 10 hoặc 13 chữ số.', 'Tax code must be 10 or 13 digits.');

    const cErr = validateDoc(cccdFile, t('ảnh/file CCCD', 'ID document'));
    if (cErr) errs.cccdFile = cErr;
    const bErr = validateDoc(bankFile, t('xác nhận tài khoản ngân hàng', 'bank confirmation'));
    if (bErr) errs.bankFile = bErr;
    if (taxFile) {
      const tErr = validateDoc(taxFile, t('tài liệu mã số thuế', 'tax document'));
      if (tErr) errs.taxFile = tErr;
    }

    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setBusy(true);
    setSubmitErr(null);
    const fd = new FormData();
    fd.append('cccdNumber', cccdNumber.trim());
    fd.append('bankName', bankName.trim());
    fd.append('bankAccount', bankAccount.replace(/\s/g, ''));
    fd.append('taxCode', taxCode.trim());
    if (cccdFile) fd.append('cccd', cccdFile);
    if (bankFile) fd.append('bank', bankFile);
    if (taxFile) fd.append('tax', taxFile);

    try {
      const res = await api<{ status: string }>(`/public/preboarding/${encodeURIComponent(token)}/submit`, {
        method: 'POST',
        body: fd,
      });
      setData((cur) => (cur ? { ...cur, status: res?.status || 'DOCS_SUBMITTED' } : cur));
    } catch (err) {
      setSubmitErr(err instanceof ApiError ? err.message : t('Gửi hồ sơ thất bại. Hãy thử lại.', 'Upload failed. Please retry.'));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="wrap py-16">
        <div className="max-w-[880px] space-y-4" aria-busy="true">
          <div className="h-9 w-1/2 animate-pulse rounded-full bg-lavender" />
          <div className="h-44 animate-pulse rounded-float bg-lavender" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="wrap py-16">
        <div role="alert" className="max-w-[640px] rounded-float border border-danger p-6 sm:p-8">
          <h1 className="text-2xl font-bold text-danger">{t('Không mở được cổng nhận việc', 'Cannot open pre-boarding portal')}</h1>
          <p className="mt-2 text-muted">{error}</p>
          <button type="button" className="btn-outline mt-5" onClick={() => void load()}>
            {t('Thử lại', 'Retry')}
          </button>
        </div>
      </div>
    );
  }

  const submitted = ['DOCS_SUBMITTED', 'VERIFIED', 'SYNCED_HRMS'].includes(data.status);

  return (
    <div className="wrap py-12 sm:py-16">
      <div className="max-w-[880px]">
        <p className="text-sm font-semibold text-indigo">{t('Chào mừng bạn gia nhập TalentVision', 'Welcome to TalentVision')}</p>
        <h1 className="h-section mt-1">
          {t('Chuẩn bị cho ngày đầu tiên', 'Prepare for your first day')}
          {data.candidateName ? `, ${data.candidateName}` : ''}
        </h1>
        <p className="mt-2 text-muted tabular-nums">
          {[data.jobTitle, data.startDate ? `${t('Ngày nhận việc', 'Start date')}: ${formatDate(data.startDate, lang)}` : null].filter(Boolean).join(' · ')}
        </p>

        <section className="mt-8 grid gap-5 md:grid-cols-3" aria-label="Welcome Kit">
          <div className="rounded-card bg-lavender p-6">
            <h2 className="text-lg font-bold">{t('Thông tin ngày đầu', 'Day 1 info')}</h2>
            <p className="mt-2 text-sm text-muted tabular-nums">
              <strong className="text-ink">{t('Giờ có mặt', 'Arrival')}:</strong> {data.dayOneInfo?.time || '09:00'}
            </p>
            <p className="mt-1 text-sm text-muted">
              <strong className="text-ink">{t('Địa điểm', 'Location')}:</strong> {data.dayOneInfo?.location || t('Văn phòng chính', 'Main office')}
            </p>
            {data.dayOneInfo?.bring && data.dayOneInfo.bring.length > 0 && (
              <ul className="mt-3 list-disc space-y-1 pl-4 text-sm text-muted marker:text-electric">
                {data.dayOneInfo.bring.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            )}
          </div>
          <PersonCard heading={t('Quản lý trực tiếp', 'Line manager')} person={data.manager} />
          <PersonCard heading={t('Người đồng hành (Buddy)', 'Onboarding buddy')} person={data.buddy} />
        </section>

        <section className="mt-10 rounded-float border border-line bg-white p-6 sm:p-8" aria-labelledby="docs-title">
          <h2 id="docs-title" className="text-2xl font-bold">
            {t('Hoàn tất hồ sơ nhận việc', 'Complete your onboarding documents')}
          </h2>
          <p className="mt-2 text-sm text-muted">
            {t(
              'Thông tin định danh và tài khoản ngân hàng được mã hóa khi lưu trữ và chỉ dùng cho việc lập hợp đồng, trả lương và đóng bảo hiểm.',
              'Your identity and bank details are encrypted at rest and used strictly for contracts, payroll and statutory benefits.',
            )}
          </p>

          {submitted ? (
            <div role="status" className="mt-6 rounded-card border border-ok bg-lavender p-5">
              <p className="font-bold text-ok">
                {data.status === 'VERIFIED' || data.status === 'SYNCED_HRMS'
                  ? t('Hồ sơ nhận việc của bạn đã được xác minh.', 'Your onboarding documents are verified.')
                  : t('Đã tiếp nhận hồ sơ nhận việc.', 'Onboarding documents received.')}
              </p>
              <p className="mt-1 text-sm text-muted">
                {t('Phòng Nhân sự sẽ kiểm tra và liên hệ nếu cần bổ sung trước ngày nhận việc.', 'HR will review and reach out if anything else is needed before your start date.')}
              </p>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="mt-6 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="pb-cccd" className="label">{t('Số CCCD / CMND', 'National ID (CCCD)')} <span className="text-danger">*</span></label>
                  <input id="pb-cccd" inputMode="numeric" className="field" value={cccdNumber} onChange={(e) => setCccdNumber(e.target.value)} aria-invalid={!!errors.cccdNumber} />
                  {errors.cccdNumber && <p role="alert" className="err">{errors.cccdNumber}</p>}
                </div>
                <div>
                  <label htmlFor="pb-tax" className="label">{t('Mã số thuế cá nhân (nếu có)', 'Personal tax code (optional)')}</label>
                  <input id="pb-tax" inputMode="numeric" className="field" value={taxCode} onChange={(e) => setTaxCode(e.target.value)} aria-invalid={!!errors.taxCode} />
                  {errors.taxCode && <p role="alert" className="err">{errors.taxCode}</p>}
                </div>
                <div>
                  <label htmlFor="pb-bank-name" className="label">{t('Ngân hàng', 'Bank name')} <span className="text-danger">*</span></label>
                  <input id="pb-bank-name" className="field" value={bankName} onChange={(e) => setBankName(e.target.value)} aria-invalid={!!errors.bankName} />
                  {errors.bankName && <p role="alert" className="err">{errors.bankName}</p>}
                </div>
                <div>
                  <label htmlFor="pb-bank-acc" className="label">{t('Số tài khoản ngân hàng', 'Bank account number')} <span className="text-danger">*</span></label>
                  <input id="pb-bank-acc" inputMode="numeric" className="field" value={bankAccount} onChange={(e) => setBankAccount(e.target.value)} aria-invalid={!!errors.bankAccount} />
                  {errors.bankAccount && <p role="alert" className="err">{errors.bankAccount}</p>}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <FileField id="pb-f-cccd" label={t('Ảnh / PDF CCCD', 'ID scan (PDF/JPG/PNG)')} required file={cccdFile} error={errors.cccdFile} onChange={setCccdFile} />
                <FileField id="pb-f-bank" label={t('Xác nhận tài khoản ngân hàng', 'Bank account proof')} required file={bankFile} error={errors.bankFile} onChange={setBankFile} />
                <FileField id="pb-f-tax" label={t('Tài liệu mã số thuế (tùy chọn)', 'Tax document (optional)')} file={taxFile} error={errors.taxFile} onChange={setTaxFile} />
              </div>

              {submitErr && (
                <p role="alert" className="err">
                  {submitErr}
                </p>
              )}

              <button type="submit" className="btn-primary" disabled={busy}>
                {busy ? t('Đang tải lên…', 'Uploading…') : t('Gửi hồ sơ nhận việc', 'Submit documents')}
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}

function PersonCard({ heading, person }: { heading: string; person?: Person }) {
  return (
    <div className="rounded-card border border-line p-6">
      <h2 className="text-lg font-bold">{heading}</h2>
      <p className="mt-2 font-semibold">{person?.name || '—'}</p>
      {person?.title && <p className="text-sm text-muted">{person.title}</p>}
      {person?.email && (
        <a href={`mailto:${person.email}`} className="mt-2 inline-block break-all text-sm font-medium text-indigo underline">
          {person.email}
        </a>
      )}
    </div>
  );
}

function FileField({
  id,
  label,
  required,
  file,
  error,
  onChange,
}: {
  id: string;
  label: string;
  required?: boolean;
  file: File | null;
  error?: string;
  onChange: (f: File | null) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
        {required && <span className="text-danger"> *</span>}
      </label>
      <input
        id={id}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png"
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
        aria-invalid={!!error}
        className="block w-full rounded-field border border-line bg-lavender p-2 text-sm file:mr-3 file:rounded-full file:border-0 file:bg-indigo file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
      />
      {file && <p className="hint truncate tabular-nums">{file.name} ({formatBytes(file.size)})</p>}
      {error && <p role="alert" className="err">{error}</p>}
    </div>
  );
}
