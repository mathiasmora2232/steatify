/** Thin fetch wrapper. Always sends cookies (httpOnly session) and, on a 401,
 *  transparently tries one refresh before giving up. */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

export const loginUrl = `${API_URL}/auth/spotify/login`;

export async function request<T>(path: string, init?: RequestInit, retried = false): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });

  if (res.status === 401 && !retried) {
    const refreshed = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });
    if (refreshed.ok) return request<T>(path, init, true);
  }

  if (!res.ok) {
    throw new Error(`API ${res.status}: ${await res.text()}`);
  }
  return res.json() as Promise<T>;
}

/** Multipart upload helper (browser sets Content-Type boundary). */
export async function uploadFormData<T>(path: string, body: FormData, refreshOn401 = false): Promise<T> {
  const send = () => fetch(`${API_URL}${path}`, { method: 'POST', credentials: 'include', body });
  let res = await send();
  if (refreshOn401 && res.status === 401) {
    await fetch(`${API_URL}/auth/refresh`, { method: 'POST', credentials: 'include' });
    res = await send();
  }
  if (!res.ok) throw new Error(refreshOn401 ? await res.text() : `API ${res.status}: ${await res.text()}`);
  return res.json() as Promise<T>;
}

export type Range = 'today' | '24h' | '7d' | '30d' | '365d' | 'all';

export interface WindowParams {
  range?: Range;
  day?: string; // YYYY-MM-DD
  from?: string; // YYYY-MM-DD
  to?: string; // YYYY-MM-DD
}

export function winQS(w: WindowParams): string {
  const p = new URLSearchParams();
  if (w.day) p.set('day', w.day);
  else if (w.from && w.to) {
    p.set('from', w.from);
    p.set('to', w.to);
  } else if (w.range) p.set('range', w.range);
  return p.toString();
}
