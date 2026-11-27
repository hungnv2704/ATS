'use client';

import { useApp } from '@/lib/app-context';

export function MobileApplyBar() {
  const { t, openApply, apply } = useApp();
  if (apply) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white p-3 sm:hidden">
      <button type="button" onClick={() => openApply()} className="btn-primary w-full">
        {t('Nộp CV', 'Apply with CV')}
      </button>
    </div>
  );
}
