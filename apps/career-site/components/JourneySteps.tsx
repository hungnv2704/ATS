'use client';

import { useApp } from '@/lib/app-context';
import type { Stage } from '@/lib/types';

const STEPS = [
  { vi: 'Nộp hồ sơ', en: 'Submit application', timeVi: '3 phút', timeEn: '3 minutes' },
  { vi: 'Phỏng vấn sơ bộ', en: 'Screening interview', timeVi: '5 ngày', timeEn: '5 days' },
  { vi: 'Bài đánh giá', en: 'Assessment', timeVi: 'chuyên môn', timeEn: 'role-specific' },
  { vi: 'Kết quả', en: 'Result', timeVi: '3 ngày', timeEn: '3 days' },
];

/** Maps backend pipeline stage to the 4 candidate-facing steps (1-based). */
export function stageToStep(stage: Stage): number {
  switch (stage) {
    case 'NEW':
      return 1;
    case 'SCREENING':
    case 'INTERVIEW_1':
      return 2;
    case 'INTERVIEW_2':
      return 3;
    default:
      return 4;
  }
}

interface Props {
  /** 1-based current step. When omitted the bar is purely informational (hero). */
  current?: number;
  onIndigo?: boolean;
}

export function JourneySteps({ current, onIndigo = false }: Props) {
  const { t } = useApp();
  return (
    <ol className="grid gap-6 sm:grid-cols-4 sm:gap-6">
      {STEPS.map((s, i) => {
        const n = i + 1;
        const done = current !== undefined && n < current;
        const active = current === n;
        const upcoming = current !== undefined && n > current;
        const lineColor = upcoming ? (onIndigo ? 'bg-white/25' : 'bg-line') : 'bg-electric';
        return (
          <li key={s.vi} aria-current={active ? 'step' : undefined} className="relative">
            <div className={`mb-3 rounded-full ${lineColor} ${active ? 'h-[6px]' : 'h-1'}`} aria-hidden="true" />
            <p className={`text-sm font-semibold tabular-nums ${onIndigo ? 'text-softpurple' : 'text-muted'}`}>
              {t('Bước', 'Step')} {n}
              {done && <span className="sr-only"> ({t('đã xong', 'done')})</span>}
              {active && <span className="ml-2 rounded-full bg-electric px-2 py-0.5 text-xs text-white">{t('Bạn ở đây', 'You are here')}</span>}
            </p>
            <p className={`text-lg font-semibold leading-snug ${onIndigo ? 'text-white' : 'text-ink'}`}>{t(s.vi, s.en)}</p>
            <p className={`text-sm tabular-nums ${onIndigo ? 'text-softpurple' : 'text-muted'}`}>({t(s.timeVi, s.timeEn)})</p>
          </li>
        );
      })}
    </ol>
  );
}
