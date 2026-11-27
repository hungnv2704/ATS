'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  blur,
  transition as motionTransition,
  useShouldReduceMotion,
  useTempoTransition,
} from '@animate-ui/react/utils/motion';
import { api } from '@/lib/api';
import { useApp } from '@/lib/app-context';
import type { CmsContent } from '@/lib/types';
import { FinalCta } from './FinalCta';

const DEFAULT_QUOTES = [
  { name: 'Nguyễn Minh Anh', role: 'Backend Developer', quote: 'Tôi biết rõ mình được đánh giá theo tiêu chí nào ngay từ vòng đầu.' },
  { name: 'Trần Quốc Bảo', role: 'Business Analyst', quote: 'Quy trình phỏng vấn có lịch cụ thể, tôi chủ động sắp xếp được công việc.' },
  { name: 'Lê Thu Hà', role: 'Product Designer', quote: 'Manager và buddy liên hệ trước ngày đi làm, nên ngày đầu không bỡ ngỡ.' },
];
const DEFAULT_BENEFITS = [
  'Lương tháng 13 và thưởng theo hiệu quả',
  'Bảo hiểm sức khỏe mở rộng cho bản thân',
  'Làm việc hybrid, linh hoạt giờ vào ca',
  'Ngân sách học tập 10 triệu đồng mỗi năm',
  '12 ngày phép năm, nghỉ thêm ngày sinh nhật',
];
const DEFAULT_FAQS = [
  { q: 'Bao lâu thì tôi có phản hồi?', a: 'Bạn nhận phản hồi sơ loại trong vòng 5 ngày làm việc. Trang Theo dõi trạng thái hiển thị ngày dự kiến có phản hồi cho từng bước.' },
  { q: 'Công ty có nhận fresher không?', a: 'Có. Nhiều vị trí ghi rõ cấp bậc Fresher hoặc Junior. Bạn có thể nộp CV mở nếu chưa thấy vị trí phù hợp.' },
  { q: 'Tôi có thể làm việc remote không?', a: 'Một số vị trí là remote hoặc hybrid. Hãy dùng bộ lọc Hình thức để xem các vị trí đó.' },
  { q: 'Tôi có nộp được nhiều vị trí không?', a: 'Được. Mỗi vị trí cần một hồ sơ riêng, và hồ sơ mới sẽ gắn vào cùng thông tin cá nhân của bạn.' },
  { q: 'Dữ liệu CV của tôi được lưu thế nào?', a: 'CV được lưu mã hóa, chỉ nhà tuyển dụng liên quan xem được, và dùng đúng cho mục đích tuyển dụng theo Nghị định 13/2023/NĐ-CP. Bạn có thể yêu cầu xóa bất cứ lúc nào.' },
];

export function Culture() {
  const { t } = useApp();
  const [cms, setCms] = useState<CmsContent>({});
  useEffect(() => {
    api<CmsContent>('/public/cms').then(setCms).catch(() => undefined);
  }, []);
  const quotes = cms.quotes?.length ? cms.quotes : DEFAULT_QUOTES;
  const benefits = cms.benefits?.length ? cms.benefits : DEFAULT_BENEFITS;
  const faqs = cms.faqs?.length ? cms.faqs : DEFAULT_FAQS;

  return (
    <>
      <section id="culture" className="wrap py-12 sm:py-20" aria-labelledby="culture-title">
        <h2 id="culture-title" className="h-section">{t('Làm việc ở TalentVision', 'Working at TalentVision')}</h2>
        <ul className="mt-8 grid gap-5 md:grid-cols-3">
          {quotes.map((q) => (
            <li key={q.name}>
              <figure className="h-full rounded-card border border-line p-6">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-lavender text-lg font-bold text-indigo" aria-hidden="true">
                  {q.name.split(' ').slice(-1)[0]?.[0]}
                </div>
                <blockquote className="mt-4 line-clamp-2 text-lg leading-snug">“{q.quote}”</blockquote>
                <figcaption className="mt-4 text-sm text-muted"><strong className="text-ink">{q.name}</strong> · {q.role}</figcaption>
              </figure>
            </li>
          ))}
        </ul>
        <h3 className="mt-12 text-xl font-semibold">{t('Phúc lợi', 'Benefits')}</h3>
        <ul className="mt-3 max-w-[70ch] divide-y divide-line border-y border-line">
          {benefits.map((b) => (
            <li key={b} className="py-3">{b}</li>
          ))}
        </ul>
      </section>

      <section id="faq" className="wrap pb-12 sm:pb-20" aria-labelledby="faq-title">
        <h2 id="faq-title" className="h-section">{t('Câu hỏi thường gặp', 'Frequently asked questions')}</h2>
        <Accordion items={faqs} />
      </section>
      <FinalCta />
    </>
  );
}

function Accordion({ items }: { items: { q: string; a: string }[] }) {
  const [open, setOpen] = useState<Set<number>>(new Set());
  const reduce = useShouldReduceMotion();
  const disclosure = useTempoTransition(motionTransition.disclosure);

  const toggle = (i: number) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });

  return (
    <div className="mt-8 max-w-[800px] divide-y divide-line border-y border-line">
      {items.map((f, i) => {
        const isOpen = open.has(i);
        return (
          <div key={f.q}>
            <h3>
              <button
                type="button"
                className="flex min-h-[56px] w-full items-center justify-between gap-4 py-3 text-left text-lg font-semibold"
                aria-expanded={isOpen}
                aria-controls={`faq-${i}`}
                id={`faq-btn-${i}`}
                onClick={() => toggle(i)}
              >
                {f.q}
                <motion.svg
                  width="20"
                  height="20"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="shrink-0 text-indigo"
                  aria-hidden="true"
                  animate={{ transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}
                  transition={reduce ? motionTransition.instant : disclosure}
                >
                  <path d="M5 8l5 5 5-5" />
                </motion.svg>
              </button>
            </h3>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  id={`faq-${i}`}
                  role="region"
                  aria-labelledby={`faq-btn-${i}`}
                  initial={{ height: 0, opacity: 0, filter: blur.disclosure }}
                  animate={{
                    height: 'auto',
                    opacity: 1,
                    filter: 'blur(0px)',
                    transitionEnd: { filter: 'none' },
                  }}
                  exit={{ height: 0, opacity: 0, filter: blur.disclosure, transition: disclosure }}
                  transition={disclosure}
                  style={{ overflow: 'hidden' }}
                >
                  <div className="pb-4 text-muted">{f.a}</div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
