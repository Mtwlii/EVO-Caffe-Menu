// Tiny Supabase REST client (fetch only, no SDK) so the DB layer is easy to swap later. See docs/MIGRATION.md.
const URL_ = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const SES_KEY = 'evo-admin-session';

export interface Session { access_token: string; refresh_token: string; expires_at?: number; user?: { email?: string; id?: string } }
export class ApiError extends Error { status = 0; offline = false; }

export function getSession(): Session | null {
  if (typeof localStorage === 'undefined') return null;
  try { return JSON.parse(localStorage.getItem(SES_KEY) || 'null'); } catch { return null; }
}
export function saveSession(s: Session | null) {
  try { if (s) localStorage.setItem(SES_KEY, JSON.stringify(s)); else localStorage.removeItem(SES_KEY); } catch {}
}
export const isConfigured = () => !!URL_ && !!KEY;

async function raw(path: string, init: RequestInit & { token?: string | null } = {}) {
  const headers: Record<string, string> = { apikey: KEY, 'content-type': 'application/json', ...(init.headers as Record<string, string> | undefined) };
  if (init.token) headers.authorization = 'Bearer ' + init.token;
  let r: Response;
  try { r = await fetch(URL_ + path, { ...init, headers }); }
  catch (e) { const err = new ApiError('offline'); err.offline = true; throw err; }
  const j = await r.json().catch(() => null);
  if (!r.ok) { const err = new ApiError((j && (j.message || j.msg || j.error_description || j.error)) || 'HTTP ' + r.status); err.status = r.status; throw err; }
  return j;
}

/** Authenticated call. On 401 refreshes the token once, then retries. */
export async function api<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const ses = getSession();
  try { return await raw(path, { ...init, token: ses?.access_token }); }
  catch (e) {
    if (e instanceof ApiError && e.status === 401 && ses?.refresh_token) {
      try {
        const n = await raw('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: ses.refresh_token }) });
        saveSession(n);
        return await raw(path, { ...init, token: n.access_token });
      } catch { saveSession(null); throw e; }
    }
    throw e;
  }
}
/** After any successful RPC (a write) the `evo:changed` event tells live indicators (busy count) to refresh. */
export const rpc = <T = any>(fn: string, args: unknown = {}) => api<T>('/rest/v1/rpc/' + fn, { method: 'POST', body: JSON.stringify(args) }).then((r) => { if (typeof window !== 'undefined') window.dispatchEvent(new Event('evo:changed')); return r; });
export const publicGet = <T = any>(path: string) => raw(path, { token: KEY });
export const login = (email: string, password: string) => raw('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email, password }) }) as Promise<Session>;
