'use client';

import { useEffect, useState } from 'react';
import { ApiError, api, list, post } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import { validEmail } from '@/lib/format';

export function FinalCta() {
  const { t, openApply } = useApp();
  const [email, setEmail] = useState('');
  const [dept, setDept] = useState('');
  const [depts, setDepts] = useState<{ id: string; name: string }[]>([]);
  const [state, setState] = useState<'idle' | 'busy' | 'ok'>('idle');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<unknown>('/public/jobs')
      .then((d) => {
        const m = new Map<string, string>();
        list<{ department?: { id: string; name: string } | null }>(d).forEach((j) => j.department && m.set(j.department.id, j.department.name));
        setDepts(Array.from(m, ([id, name]) => ({ id, name })));
      })
      .catch(() => undefined);
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validEmail(email)) return setError(t('Email chưa đúng định dạng.', 'Invalid email format.'));
    setState('busy');
    setError(null);
    try {
      await post('/public/job-alerts', { email: email.trim(), departmentId: dept || undefined });
      setState('ok');
    } catch (err) {
      setState('idle');
      setError(err instanceof ApiError ? err.message : t('Không đăng ký được. Hãy thử lại.', 'Could not subscribe. Please retry.'));
    }
  };

  return (
    <section className="bg-ink py-16 text-center text-white sm:py-20" aria-labelledby="cta-title">
      <div className="wrap">
        <h2 id="cta-title" className="mx-auto max-w-[22ch] text-[26px] font-bold leading-[1.15] sm:text-[34px]">
          {t('Chưa thấy vị trí hợp với bạn?', "Don't see a role that fits?")}
        </h2>
        <p className="mx-auto mt-3 max-w-[56ch] text-softpurple">
          {t('Gửi CV mở, chúng tôi sẽ liên hệ khi có vị trí phù hợp.', 'Send an open CV and we will contact you when a role fits.')}
        </p>
        <button type="button" className="btn-white on-indigo mt-6" onClick={() => openApply()}>{t('Nộp CV mở', 'Send open CV')}</button>

        <form onSubmit={submit} noValidate className="mx-auto mt-12 max-w-[560px] text-left">
          <h3 className="text-lg font-semibold">{t('Nhận thông báo việc mới', 'Get new job alerts')}</h3>
          {state === 'ok' ? (
            <p role="status" className="mt-3 rounded-field border border-electric p-4">{t('Đã đăng ký. Chúng tôi sẽ gửi email khi có vị trí mới.', 'Subscribed. We will email you when new roles open.')}</p>
          ) : (
            <>
              <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto]">
                <div>
                  <label htmlFor="alert-email" className="mb-1 block text-sm font-semibold">{t('Email của bạn', 'Your email')}</label>
                  <input id="alert-email" type="email" autoComplete="email" className="field text-ink" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!error} aria-describedby={error ? 'alert-err' : undefined} />
                </div>
                <div>
                  <label htmlFor="alert-dept" className="mb-1 block text-sm font-semibold">{t('Phòng ban', 'Department')}</label>
                  <select id="alert-dept" className="field text-ink" value={dept} onChange={(e) => setDept(e.target.value)}>
                    <option value="">{t('Tất cả', 'All')}</option>
                    {depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
              </div>
              {error && <p id="alert-err" role="alert" className="mt-2 text-sm font-medium text-white underline decoration-danger decoration-2">{error}</p>}
              <button type="submit" className="btn-white on-indigo mt-4" disabled={state === 'busy'}>{state === 'busy' ? t('Đang đăng ký…', 'Subscribing…') : t('Đăng ký', 'Subscribe')}</button>
            </>
          )}
        </form>
      </div>
    </section>
  );
}
