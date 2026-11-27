'use client';

import Link from 'next/link';
import { useApp } from '@/lib/app-context';

export function Footer() {
  const { t } = useApp();
  return (
    <footer className="bg-ink pb-24 pt-12 text-softpurple sm:pb-12">
      <div className="wrap flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-lg font-extrabold text-white">TalentVision</p>
          <p className="mt-2 max-w-md text-sm">
            {t(
              'Chúng tôi xử lý dữ liệu CV theo Nghị định 13/2023/NĐ-CP. Bạn có thể yêu cầu xóa hoặc xuất dữ liệu bất cứ lúc nào.',
              'We process CV data under Decree 13/2023/ND-CP. You can request deletion or export of your data at any time.',
            )}
          </p>
        </div>
        <ul className="flex flex-col gap-1 text-sm">
          <li><Link className="inline-flex min-h-[44px] items-center text-white underline" href="/track">{t('Theo dõi trạng thái', 'Track application')}</Link></li>
          <li><Link className="inline-flex min-h-[44px] items-center text-white underline" href="/unsubscribe">{t('Hủy nhận tin tuyển dụng', 'Unsubscribe from job news')}</Link></li>
        </ul>
      </div>
    </footer>
  );
}
