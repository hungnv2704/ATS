'use client';

import { useEffect, useState } from 'react';
import { api } from './api';

/** Reads ?ref= from the URL once and remembers it for the session. */
export function useRefCode(): string {
  const [code, setCode] = useState('');
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('ref')?.trim();
    if (fromUrl) {
      window.sessionStorage.setItem('tv-ref', fromUrl);
      setCode(fromUrl);
    } else {
      setCode(window.sessionStorage.getItem('tv-ref') ?? '');
    }
  }, []);
  return code;
}

export interface ReferrerInfo {
  employeeName?: string;
  department?: string;
}

export function useReferrer(code: string): { info: ReferrerInfo | null; invalid: boolean } {
  const [info, setInfo] = useState<ReferrerInfo | null>(null);
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    setInfo(null);
    setInvalid(false);
    if (!code) return;
    let cancelled = false;
    api<ReferrerInfo>(`/public/referrals/${encodeURIComponent(code)}`)
      .then((r) => !cancelled && setInfo(r))
      .catch(() => !cancelled && setInvalid(true));
    return () => {
      cancelled = true;
    };
  }, [code]);
  return { info, invalid };
}

export function ReferrerBadge({ info, t }: { info: ReferrerInfo | null; t: (vi: string, en: string) => string }) {
  if (!info?.employeeName) return null;
  return (
    <p className="inline-flex items-center gap-2 rounded-full border border-electric bg-lavender px-4 py-2 text-sm font-semibold text-ink">
      <span className="h-2 w-2 rounded-full bg-electric" aria-hidden="true" />
      {t('Bạn đang được giới thiệu bởi', 'You were referred by')} {info.employeeName}
      {info.department ? ` - ${t('Phòng', 'Dept.')} ${info.department}` : ''}
    </p>
  );
}
