'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { JobSummary } from './types';

export type Lang = 'vi' | 'en';

export interface ApplyOptions {
  job?: JobSummary | null;
  file?: File | null;
}

interface AppCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  /** Pick the string for the active language. */
  t: (vi: string, en: string) => string;
  apply: ApplyOptions | null;
  openApply: (opts?: ApplyOptions) => void;
  closeApply: () => void;
}

const Ctx = createContext<AppCtx | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>('vi');
  const [apply, setApply] = useState<ApplyOptions | null>(null);

  useEffect(() => {
    const stored = window.localStorage.getItem('tv-lang');
    if (stored === 'en' || stored === 'vi') setLangState(stored);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    window.localStorage.setItem('tv-lang', l);
  }, []);

  const value = useMemo<AppCtx>(
    () => ({
      lang,
      setLang,
      t: (vi, en) => (lang === 'vi' ? vi : en),
      apply,
      openApply: (opts) => setApply(opts ?? {}),
      closeApply: () => setApply(null),
    }),
    [lang, setLang, apply],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp must be used inside AppProvider');
  return v;
}
