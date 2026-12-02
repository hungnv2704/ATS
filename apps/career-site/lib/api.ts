const serverFallback = process.env.API_ORIGIN
  ? `${process.env.API_ORIGIN.replace(/\/$/, '')}/api`
  : 'http://127.0.0.1:4000/api';

export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  (typeof window === 'undefined' ? serverFallback : '/api')
).replace(/\/$/, '');

export class ApiError extends Error {
  status: number;
  body: Record<string, unknown>;
  constructor(message: string, status: number, body: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.body = body;
  }
  get isNetwork(): boolean {
    return this.status === 0;
  }
}

function unwrap<T>(json: unknown): T {
  if (json && typeof json === 'object' && !Array.isArray(json) && 'data' in json) {
    return (json as { data: T }).data;
  }
  return json as T;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiError('Không kết nối được máy chủ. Hãy kiểm tra mạng và thử lại.', 0);
  }
  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  if (!res.ok) {
    const body = (json && typeof json === 'object' ? json : {}) as Record<string, unknown>;
    const msg =
      (typeof body.message === 'string' && body.message) ||
      (typeof body.error === 'string' && body.error) ||
      `Yêu cầu thất bại (${res.status}).`;
    throw new ApiError(msg, res.status, body);
  }
  return unwrap<T>(json);
}

export function list<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === 'object' && 'items' in value && Array.isArray((value as { items: unknown }).items)) {
    return (value as { items: T[] }).items;
  }
  return [];
}

export const post = <T>(path: string, body: unknown) =>
  api<T>(path, { method: 'POST', body: JSON.stringify(body) });

export const SHOW_DEMO_HINT = process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_MOCK === '1';
