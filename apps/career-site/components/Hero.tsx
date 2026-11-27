'use client';

import { useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ReducedMotionConfig,
  transition as motionTransition,
  useShouldReduceMotion,
  useTempoTransition,
} from '@animate-ui/react/utils/motion';
import { useApp } from '@/lib/app-context';
import { formatBytes, validateCv } from '@/lib/format';
import { JourneySteps } from './JourneySteps';

export function Hero() {
  const { t } = useApp();
  return (
    <section className="on-indigo bg-indigo pb-[148px] pt-12 text-white sm:pt-16">
      <div className="wrap">
        <h1 className="max-w-[16ch] text-[36px] font-extrabold leading-[1.06] sm:max-w-[20ch] sm:text-[60px]">
          {t('Quy trình tuyển dụng rõ ràng, từ ngày bạn nộp CV', 'A clear hiring process, from the day you send your CV')}
        </h1>
        <p className="mt-5 max-w-[60ch] text-lg text-softpurple">
          {t('Bạn biết mình đang ở bước nào và bao lâu nữa sẽ có phản hồi.', 'You know which step you are at and how long until you hear back.')}
        </p>
        <div className="mt-10">
          <JourneySteps onIndigo />
        </div>
      </div>
    </section>
  );
}

export function CvCard() {
  return (
    <ReducedMotionConfig remount>
      <CvCardInner />
    </ReducedMotionConfig>
  );
}

function CvCardInner() {
  const { t, openApply } = useApp();
  const reduce = useShouldReduceMotion();
  const reveal = useTempoTransition(motionTransition.reveal);
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);

  const pick = (f: File | undefined) => {
    if (!f) return;
    const err = validateCv(f);
    setError(err);
    setFile(err ? null : f);
  };

  return (
    <div className="wrap relative z-10 -mt-[100px]">
      <motion.div
        initial={{ opacity: 0, transform: reduce ? 'translateY(0px)' : 'translateY(12px)' }}
        animate={{ opacity: 1, transform: 'translateY(0px)' }}
        transition={reveal}
        className="grid gap-6 rounded-float border border-line bg-white p-6 sm:p-8 md:grid-cols-2 md:gap-10"
      >
        <div>
          <h2 className="text-[26px] font-bold leading-[1.15] sm:text-[34px]">{t('Bắt đầu bằng CV của bạn', 'Start with your CV')}</h2>
          <p className="mt-3 max-w-[48ch] text-muted">
            {t(
              'Bạn chỉ cần thả CV, điền vài dòng thông tin và xác nhận. CV chỉ được dùng cho mục đích tuyển dụng và được bảo vệ theo Nghị định 13/2023/NĐ-CP.',
              'Drop your CV, add a few details and confirm. Your CV is only used for hiring and protected under Decree 13/2023/ND-CP.',
            )}
          </p>
        </div>
        <div className="flex flex-col gap-4">
          <input
            ref={input}
            type="file"
            className="sr-only"
            tabIndex={-1}
            accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={(e) => pick(e.target.files?.[0])}
            aria-label={t('Chọn file CV', 'Choose CV file')}
          />
          <button
            type="button"
            onClick={() => input.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              pick(e.dataTransfer.files?.[0]);
            }}
            className={`flex min-h-[120px] flex-col items-center justify-center rounded-drop border-2 border-dashed px-4 py-5 text-center transition-colors ${
              drag ? 'border-indigo bg-softpurple' : 'border-electric bg-lavender'
            }`}
          >
            {file ? (
              <>
                <span className="font-semibold text-ink">{file.name}</span>
                <span className="text-sm text-muted tabular-nums">{formatBytes(file.size)} · {t('Bấm để đổi file', 'Click to change file')}</span>
              </>
            ) : (
              <>
                <span className="font-semibold text-ink">
                  <span className="hidden sm:inline">{t('Thả CV vào đây hoặc bấm để chọn', 'Drop your CV here or click to choose')}</span>
                  <span className="sm:hidden">{t('Chọn CV', 'Choose CV')}</span>
                </span>
                <span className="text-sm text-muted tabular-nums">PDF, DOC, DOCX · {t('tối đa', 'max')} 5 MB</span>
              </>
            )}
          </button>
          {error && (
            <p role="alert" className="text-sm font-medium text-danger">
              {error}
            </p>
          )}
          <button type="button" className="btn-primary self-start" onClick={() => openApply({ file })}>
            {t('Nộp CV', 'Apply with CV')}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
