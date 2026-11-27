import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro } from 'next/font/google';
import './globals.css';
import { AppProvider } from '@/lib/app-context';
import { MotionProvider } from '@/components/MotionProvider';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ApplyModal } from '@/components/ApplyModal';
import { MobileApplyBar } from '@/components/MobileApplyBar';

const font = Be_Vietnam_Pro({
  subsets: ['vietnamese', 'latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-be-vietnam',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'TalentVision Careers | Quy trình tuyển dụng rõ ràng',
  description:
    'Xem vị trí đang mở, nộp CV trong dưới 3 phút và theo dõi hồ sơ của bạn qua 4 bước rõ ràng tại TalentVision.',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#2A1E8F' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={font.variable}>
      <body>
        <MotionProvider>
          <AppProvider>
            <a
              href="#main"
              className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-indigo"
            >
              Bỏ qua đến nội dung chính
            </a>
            <Header />
            <main id="main" className="pt-[72px]">{children}</main>
            <Footer />
            <MobileApplyBar />
            <ApplyModal />
          </AppProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
