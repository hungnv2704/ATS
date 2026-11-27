import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, tokenStore, setUnauthorizedHandler } from './api';
import type { AuthUser } from './types';

/* ---------------- Theme ---------------- */
type Theme = 'dark' | 'light';
const ThemeCtx = createContext<{ theme: Theme; toggle: () => void }>({ theme: 'light', toggle: () => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem('tv-theme') === 'dark' ? 'dark' : 'light'));
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('tv-theme', theme);
  }, [theme]);
  const value = useMemo(() => ({ theme, toggle: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')) }), [theme]);
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}
export const useTheme = () => useContext(ThemeCtx);

/* ---------------- Toast ---------------- */
interface ToastItem {
  id: number;
  kind: 'success' | 'error' | 'info';
  text: string;
}
const ToastCtx = createContext<{ push: (kind: ToastItem['kind'], text: string) => void }>({ push: () => {} });

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((kind: ToastItem['kind'], text: string) => {
    const id = Date.now() + Math.random();
    setItems((s) => [...s, { id, kind, text }]);
    setTimeout(() => setItems((s) => s.filter((i) => i.id !== id)), kind === 'error' ? 7000 : 4000);
  }, []);
  const value = useMemo(() => ({ push }), [push]);
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="no-print pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[360px] max-w-[calc(100vw-2rem)] flex-col gap-2" role="status" aria-live="polite">
        {items.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-lg border px-4 py-3 text-sm ${
              t.kind === 'error'
                ? 'border-danger border-l-4 bg-danger-bg text-ink'
                : t.kind === 'success'
                  ? 'border-lime/60 bg-card text-ink'
                  : 'border-line bg-card text-ink'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => {
  const { push } = useContext(ToastCtx);
  return useMemo(
    () => ({
      success: (t: string) => push('success', t),
      error: (t: string) => push('error', t),
      info: (t: string) => push('info', t),
    }),
    [push],
  );
};

/* ---------------- Auth ---------------- */
interface AuthState {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  loginOpen: boolean;
  openLogin: () => void;
  closeLogin: () => void;
}
const AuthCtx = createContext<AuthState>(null as unknown as AuthState);
const USER_KEY = 'tv-user';

interface LoginResp {
  token?: string;
  accessToken?: string;
  user: AuthUser;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw && tokenStore.get() ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(false);
  const [loginOpen, setLoginOpen] = useState(() => !tokenStore.get());

  const logout = useCallback(() => {
    tokenStore.clear();
    localStorage.removeItem(USER_KEY);
    setUser(null);
    setLoginOpen(true);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      localStorage.removeItem(USER_KEY);
      setUser(null);
      setLoginOpen(true);
    });
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setLoading(true);
    try {
      const r = await api.post<LoginResp>('/auth/login', { email, password });
      const token = r.token ?? r.accessToken;
      if (!token) throw new Error('Phản hồi đăng nhập không có token');
      tokenStore.set(token);
      localStorage.setItem(USER_KEY, JSON.stringify(r.user));
      setUser(r.user);
      setLoginOpen(false);
    } finally {
      setLoading(false);
    }
  }, []);

  const value = useMemo<AuthState>(
    () => ({ user, loading, login, logout, loginOpen, openLogin: () => setLoginOpen(true), closeLogin: () => setLoginOpen(false) }),
    [user, loading, login, logout, loginOpen],
  );
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
export const useAuth = () => useContext(AuthCtx);
