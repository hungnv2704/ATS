const BASE: string = (import.meta.env.VITE_API_URL as string | undefined) || '/api';

const TOKEN_KEY = 'tv-token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  status: number;
  code?: string;
  body?: Record<string, unknown>;
  constructor(message: string, status: number, code?: string, body?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: () => void) => {
  onUnauthorized = fn;
};

function unwrap<T>(json: unknown): T {
  if (json && typeof json === 'object' && !Array.isArray(json)) {
    const o = json as Record<string, unknown>;
    const keys = Object.keys(o);
    if ('data' in o && keys.every((k) => k === 'data' || k === 'meta' || k === 'success' || k === 'ok')) {
      return o.data as T;
    }
  }
  return json as T;
}

/** Lists may be returned as array or `{items}` / `{data:[]}`. */
export function asList<T>(v: unknown): T[] {
  if (Array.isArray(v)) return v as T[];
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    for (const k of ['items', 'data', 'rows', 'results']) if (Array.isArray(o[k])) return o[k] as T[];
  }
  return [];
}

type Query = Record<string, string | number | boolean | undefined | null>;

function buildUrl(path: string, query?: Query) {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
  const url = new URL(BASE.replace(/\/$/, '') + path, origin);
  if (query) for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
  return url.toString();
}

async function request<T>(method: string, path: string, body?: unknown, query?: Query): Promise<T> {
  const headers: Record<string, string> = {};
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload: BodyInit | undefined;
  if (body instanceof FormData) payload = body;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  let res: Response;
  try {
    res = await fetch(buildUrl(path, query), { method, headers, body: payload });
  } catch {
    throw new ApiError('Không kết nối được máy chủ API. Kiểm tra backend đang chạy ở cổng 4000.', 0, 'NETWORK');
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let json: unknown = undefined;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = text;
    }
  }
  if (!res.ok) {
    const o = (json && typeof json === 'object' ? json : {}) as Record<string, unknown>;
    const err = o.error;
    const errObj = err && typeof err === 'object' ? (err as Record<string, unknown>) : null;
    const message: string =
      (typeof o.message === 'string' && o.message) ||
      (typeof err === 'string' && err) ||
      (errObj && typeof errObj.message === 'string' && errObj.message) ||
      `Lỗi ${res.status}`;
    if (res.status === 401 && token) {
      tokenStore.clear();
      onUnauthorized?.();
    }
    throw new ApiError(message, res.status, typeof o.code === 'string' ? o.code : undefined, o);
  }
  return unwrap<T>(json);
}

export const api = {
  get: <T>(path: string, query?: Query) => request<T>('GET', path, undefined, query),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body ?? {}),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body ?? {}),
  del: <T>(path: string) => request<T>('DELETE', path),
  list: async <T>(path: string, query?: Query) => asList<T>(await request<unknown>('GET', path, undefined, query)),
  /** Download a file response (with auth header) and trigger browser save. */
  async download(path: string, filename: string, query?: Query) {
    const token = tokenStore.get();
    const res = await fetch(buildUrl(path, query), { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (!res.ok) throw new ApiError(`Không tải được tệp (${res.status})`, res.status);
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
};

export const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'Đã xảy ra lỗi không xác định');

/** Resolve relative /uploads/... URLs against the backend API origin when deployed separately. */
export function resolveAssetUrl(url?: string | null): string {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  const normalized = url.startsWith('/') ? url : `/${url}`;
  if (/^https?:\/\//i.test(BASE)) {
    const origin = BASE.replace(/\/api\/?$/, '').replace(/\/$/, '');
    return `${origin}${normalized}`;
  }
  return normalized;
}

export const CAREER_SITE_URL = (
  (import.meta.env.VITE_CAREER_SITE_URL as string | undefined) || 'http://localhost:3000'
).replace(/\/$/, '');
