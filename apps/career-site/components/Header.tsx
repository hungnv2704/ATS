'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useApp } from '@/lib/app-context';

export function Header() {
  const { lang, setLang, t, openApply } = useApp();
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => setMenu(false), [pathname]);

  const light = pathname !== '/' || scrolled || menu;
  const links = [
    { href: '/#jobs', label: t('Việc làm', 'Jobs') },
    { href: '/#culture', label: t('Văn hóa', 'Culture') },
    { href: '/#faq', label: t('Hỏi đáp', 'FAQ') },
    { href: '/track', label: t('Theo dõi hồ sơ', 'Track application') },
  ];

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 border-b transition-colors ${
        light ? 'border-line bg-white text-ink' : 'on-indigo border-transparent bg-indigo text-white'
      }`}
    >
      <div className="wrap flex h-[72px] items-center justify-between gap-4">
        <Link href="/" className="flex min-h-[44px] items-center gap-2 text-xl font-extrabold tracking-tight" aria-label="TalentVision Careers">
          <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm ${light ? 'bg-indigo text-white' : 'bg-white text-indigo'}`} aria-hidden="true">
            T
          </span>
          TalentVision
        </Link>

        <nav aria-label={t('Menu chính', 'Main menu')} className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={`flex min-h-[44px] items-center rounded-full px-4 font-medium ${light ? 'hover:bg-lavender' : 'hover:bg-white/10'}`}>
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <div role="group" aria-label={t('Ngôn ngữ', 'Language')} className={`flex rounded-full border p-0.5 text-sm font-semibold ${light ? 'border-line' : 'border-white/40'}`}>
            {(['vi', 'en'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                aria-pressed={lang === l}
                className={`min-h-[40px] min-w-[44px] rounded-full px-2 ${
                  lang === l ? (light ? 'bg-indigo text-white' : 'bg-white text-indigo') : ''
                }`}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => openApply()} className={`hidden sm:inline-flex ${light ? 'btn-primary' : 'btn-white'}`}>
            {t('Nộp CV', 'Apply')}
          </button>
          <button
            type="button"
            className={`flex h-11 w-11 items-center justify-center rounded-full md:hidden ${light ? 'hover:bg-lavender' : 'hover:bg-white/10'}`}
            aria-expanded={menu}
            aria-controls="mobile-menu"
            aria-label={menu ? t('Đóng menu', 'Close menu') : t('Mở menu', 'Open menu')}
            onClick={() => setMenu((m) => !m)}
          >
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              {menu ? <path d="M4 4l14 14M18 4L4 18" /> : <path d="M3 6h16M3 11h16M3 16h16" />}
            </svg>
          </button>
        </div>
      </div>
      {menu && (
        <nav id="mobile-menu" aria-label={t('Menu di động', 'Mobile menu')} className="border-t border-line bg-white md:hidden">
          <ul className="wrap py-2">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="flex min-h-[48px] items-center font-medium text-ink">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
