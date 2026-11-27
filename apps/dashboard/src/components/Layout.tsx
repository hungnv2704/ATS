import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import {
  scale,
  spring,
  transition as motionTransition,
  useShouldReduceMotion,
  useTempoTransition,
} from '@animate-ui/react/utils/motion';
import {
  BarChart3,
  Briefcase,
  CalendarClock,
  ClipboardList,
  FileSignature,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  UserCircle2,
  Users,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import { useAuth, useTheme, useToast } from '@/lib/providers';
import { api, errMsg } from '@/lib/api';
import { DEMO_ACCOUNTS, DEMO_PASSWORD, ROLE_LABEL, type Application, type JobItem } from '@/lib/types';
import { initials } from '@/lib/format';
import { Drawer, Modal, Spinner, cx } from './ui';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  keywords?: string;
}

const PRIMARY: NavItem[] = [
  { to: '/', label: 'Tổng quan', icon: LayoutDashboard, keywords: 'overview dashboard kpi' },
  { to: '/jobs', label: 'Tin tuyển dụng', icon: Briefcase, keywords: 'jobs jd' },
  { to: '/candidates', label: 'Ứng viên', icon: Users, keywords: 'candidates kanban pipeline' },
  { to: '/interviews', label: 'Lịch phỏng vấn', icon: CalendarClock, keywords: 'interviews scorecard' },
  { to: '/reports', label: 'Báo cáo', icon: BarChart3, keywords: 'reports funnel' },
];
const SECONDARY: NavItem[] = [
  { to: '/requisitions', label: 'Đề xuất tuyển', icon: ClipboardList, keywords: 'requisition approval' },
  { to: '/offers', label: 'Offer & Hội nhập', icon: FileSignature, keywords: 'offer onboarding preboarding' },
  { to: '/talent', label: 'Talent Pool', icon: UsersRound, keywords: 'talent pool crm' },
  { to: '/cms', label: 'CMS & Kênh đăng', icon: Globe, keywords: 'cms multiposting' },
  { to: '/settings', label: 'Cài đặt', icon: Settings, keywords: 'settings admin rbac audit' },
];

export default function Layout({ children }: { children: ReactNode }) {
  const { user, openLogin } = useAuth();
  const [moreOpen, setMoreOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const { pathname } = useLocation();
  const selectionSpring = useTempoTransition(spring.selection);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  useEffect(() => setMoreOpen(false), [pathname]);

  const isSecondaryActive = SECONDARY.some((s) => pathname.startsWith(s.to));

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-4 px-4 lg:px-8">
          <NavLink to="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-accent text-sm font-semibold text-accent-ink">T</span>
            TalentVision
          </NavLink>
          <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="Điều hướng chính">
            {PRIMARY.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.to === '/'}
                className={({ isActive }) =>
                  cx('relative rounded-lg px-3 py-2 text-sm font-medium transition-colors', isActive ? 'text-accent' : 'text-mute hover:text-ink')
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="top-nav-indicator"
                        transition={selectionSpring}
                        className="absolute inset-0 rounded-lg bg-hover"
                      />
                    )}
                    <span className="relative z-10">{n.label}</span>
                  </>
                )}
              </NavLink>
            ))}
            <button
              onClick={() => setMoreOpen(true)}
              className={cx(
                'relative flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                isSecondaryActive ? 'text-accent' : 'text-mute hover:text-ink',
              )}
            >
              {isSecondaryActive && (
                <motion.span
                  layoutId="top-nav-indicator"
                  transition={selectionSpring}
                  className="absolute inset-0 rounded-lg bg-hover"
                />
              )}
              <Menu className="relative z-10 h-4 w-4" /> <span className="relative z-10">Thêm</span>
            </button>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={() => setPaletteOpen(true)}
              className="hidden h-9 items-center gap-2 rounded-lg border border-line px-3 text-sm text-mute hover:bg-hover sm:flex"
              aria-label="Mở tìm kiếm nhanh"
            >
              <Search className="h-4 w-4" /> Tìm nhanh
              <kbd className="num rounded border border-line px-1.5 text-xs">⌘K</kbd>
            </button>
            <button onClick={() => setPaletteOpen(true)} className="btn-ghost w-9 px-0 sm:hidden" aria-label="Tìm nhanh">
              <Search className="h-4 w-4" />
            </button>
            <ThemeToggle />
            <button onClick={() => setMoreOpen(true)} className="btn-ghost w-9 px-0 lg:hidden" aria-label="Menu">
              <Menu className="h-4 w-4" />
            </button>
            <UserMenu />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 py-8 lg:px-8">
        {user ? (
          children
        ) : (
          <div className="card mx-auto mt-16 max-w-md p-8 text-center">
            <UserCircle2 className="mx-auto h-10 w-10 text-mute" />
            <h2 className="mt-3 text-lg font-semibold">Đăng nhập để tiếp tục</h2>
            <p className="mt-1 text-sm text-mute">Dùng tài khoản theo vai trò để truy cập phân hệ tương ứng</p>
            <button className="btn-primary mt-5" onClick={openLogin}>
              Đăng nhập
            </button>
          </div>
        )}
      </main>

      <Drawer open={moreOpen} onClose={() => setMoreOpen(false)} title="Điều hướng" width="max-w-xs" side="left">
        <div className="space-y-1">
          <p className="mb-2 text-xs font-medium text-mute lg:hidden">Chính</p>
          <div className="space-y-1 lg:hidden">
            {PRIMARY.map((n) => (
              <DrawerLink key={n.to} item={n} />
            ))}
          </div>
          <p className="mb-2 mt-4 text-xs font-medium text-mute lg:mt-0">Quản lý & cấu hình</p>
          {SECONDARY.map((n) => (
            <DrawerLink key={n.to} item={n} />
          ))}
        </div>
      </Drawer>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <LoginModal />
    </div>
  );
}

function DrawerLink({ item }: { item: NavItem }) {
  return (
    <NavLink
      to={item.to}
      end={item.to === '/'}
      className={({ isActive }) =>
        cx('flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium', isActive ? 'bg-hover text-accent' : 'text-ink hover:bg-hover')
      }
    >
      <item.icon className="h-4 w-4" /> {item.label}
    </NavLink>
  );
}

function ThemeToggle() {
  const { theme, toggle } = useTheme();
  return (
    <button onClick={toggle} className="btn-ghost w-9 px-0" aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'} title="Đổi giao diện">
      {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}

function UserMenu() {
  const { user, logout, openLogin } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);
  if (!user)
    return (
      <button className="btn-primary" onClick={openLogin}>
        Đăng nhập
      </button>
    );
  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="grid h-9 w-9 place-items-center rounded-full border border-line bg-hover text-xs font-semibold hover:border-accent"
        aria-label="Tài khoản"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        {initials(user.name)}
      </button>
      {open && (
        <div className="card absolute right-0 top-11 z-50 w-64 p-2" role="menu">
          <div className="px-3 py-2">
            <p className="text-sm font-medium">{user.name}</p>
            <p className="text-xs text-mute">{user.email}</p>
            <span className="mt-2 inline-block rounded-full bg-accent/15 px-2 py-0.5 text-xs font-medium text-accent">{ROLE_LABEL[user.role]}</span>
          </div>
          <button
            role="menuitem"
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-hover"
            onClick={() => {
              setOpen(false);
              openLogin();
            }}
          >
            <UserCircle2 className="h-4 w-4" /> Đổi vai trò / tài khoản
          </button>
          <button
            role="menuitem"
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-danger hover:bg-hover"
            onClick={() => {
              setOpen(false);
              logout();
            }}
          >
            <LogOut className="h-4 w-4" /> Đăng xuất
          </button>
        </div>
      )}
    </div>
  );
}

function LoginModal() {
  const { loginOpen, closeLogin, login, loading, user } = useAuth();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async (e?: string, p?: string) => {
    setError(null);
    try {
      await login(e ?? email, p ?? password);
      toast.success('Đăng nhập thành công');
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <Modal
      open={loginOpen}
      onClose={() => user && closeLogin()}
      title="Đăng nhập TalentVision"
      width="max-w-md"
    >
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          void submit();
        }}
        className="space-y-3"
      >
        <div>
          <label className="label" htmlFor="login-email">
            Email
          </label>
          <input id="login-email" className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div>
          <label className="label" htmlFor="login-pw">
            Mật khẩu
          </label>
          <input id="login-pw" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        {error && (
          <p className="alert-box" role="alert">
            {error}
          </p>
        )}
        <button className="btn-primary w-full" disabled={loading}>
          {loading && <Spinner />} Đăng nhập
        </button>
      </form>
      <div className="mt-5 border-t border-line pt-4">
        <p className="mb-2 text-xs font-medium text-mute">Tài khoản trải nghiệm nhanh theo vai trò (mật khẩu: {DEMO_PASSWORD})</p>
        <div className="space-y-1.5">
          {DEMO_ACCOUNTS.map((a) => (
            <div key={a.role} className="flex items-center gap-2">
              <button
                type="button"
                className="flex-1 rounded-lg border border-line px-3 py-2 text-left hover:border-accent hover:bg-hover"
                onClick={() => {
                  setEmail(a.email);
                  setPassword(DEMO_PASSWORD);
                  void submit(a.email, DEMO_PASSWORD);
                }}
              >
                <span className="block text-sm font-medium">{ROLE_LABEL[a.role]}</span>
                <span className="block text-xs text-mute">
                  {a.email} · {a.note}
                </span>
              </button>
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={() => {
                  setEmail(a.email);
                  setPassword(DEMO_PASSWORD);
                }}
              >
                Điền
              </button>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}

function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [active, setActive] = useState(0);
  const nav = useNavigate();
  const { user } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const reduce = useShouldReduceMotion();
  const menuTransition = useTempoTransition(motionTransition.menu);

  useEffect(() => {
    if (open) {
      setQ('');
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);

  const apps = useQuery({
    queryKey: ['palette-apps', debounced],
    queryFn: () => api.list<Application>('/applications', { q: debounced }),
    enabled: open && !!user && debounced.length >= 2,
  });
  const jobs = useQuery({
    queryKey: ['palette-jobs'],
    queryFn: () => api.list<JobItem>('/jobs'),
    enabled: open && !!user,
    staleTime: 60_000,
  });

  const entries = useMemo(() => {
    const ql = q.trim().toLowerCase();
    const navs = [...PRIMARY, ...SECONDARY]
      .filter((n) => !ql || `${n.label} ${n.keywords ?? ''}`.toLowerCase().includes(ql))
      .map((n) => ({ key: n.to, label: n.label, hint: 'Điều hướng', icon: n.icon, to: n.to }));
    const jobEntries =
      ql.length >= 2
        ? (jobs.data ?? [])
            .filter((j) => j.title.toLowerCase().includes(ql))
            .slice(0, 5)
            .map((j) => ({ key: `job-${j.id}`, label: j.title, hint: 'Tin tuyển dụng', icon: Briefcase, to: `/candidates?jobId=${j.id}` }))
        : [];
    const appEntries = (apps.data ?? []).slice(0, 6).map((a) => ({
      key: `app-${a.id}`,
      label: a.candidate.fullName,
      hint: `Ứng viên · ${a.job.title}`,
      icon: Users,
      to: `/candidates?jobId=${a.job.id}&open=${a.id}`,
    }));
    return [...navs, ...jobEntries, ...appEntries];
  }, [q, jobs.data, apps.data]);

  useEffect(() => setActive(0), [q]);

  const go = (to: string) => {
    onClose();
    nav(to);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: menuTransition }}
          transition={menuTransition}
          className="fixed inset-0 z-[90] flex items-start justify-center bg-black/60 p-4 pt-[12vh]"
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: scale.menu }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1 }}
            exit={reduce ? { opacity: 0, transition: menuTransition } : { opacity: 0, scale: scale.menu, transition: menuTransition }}
            transition={menuTransition}
            className="card w-full max-w-xl overflow-hidden"
            role="dialog"
            aria-label="Tìm kiếm nhanh"
          >
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search className="h-4 w-4 text-mute" />
              <input
                ref={inputRef}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setActive((a) => Math.min(a + 1, entries.length - 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setActive((a) => Math.max(a - 1, 0));
                  } else if (e.key === 'Enter' && entries[active]) go(entries[active].to);
                }}
                placeholder="Tìm ứng viên, tin tuyển dụng hoặc chuyển trang…"
                className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-mute"
              />
              {apps.isFetching && <Spinner />}
              <kbd className="num rounded border border-line px-1.5 text-xs text-mute">Esc</kbd>
            </div>
            <ul className="max-h-[50vh] overflow-y-auto p-2">
              {entries.length === 0 && <li className="px-3 py-6 text-center text-sm text-mute">Không có kết quả</li>}
              {entries.map((e, i) => (
                <li key={e.key}>
                  <button
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(e.to)}
                    className={cx('flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm', i === active ? 'bg-hover' : '')}
                  >
                    <e.icon className="h-4 w-4 text-mute" />
                    <span className="flex-1 truncate">{e.label}</span>
                    <span className="text-xs text-mute">{e.hint}</span>
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
