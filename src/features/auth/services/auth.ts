import { login, rpc, saveSession, getSession } from '@/shared/lib/supabase';
import { T } from '@/shared/i18n';
export const STAFF_DOMAIN = '@staff.evo.invalid';
/** Cashiers log in with a username; it maps to a synthetic email, admins use their real email (same as live). */
export const toLoginEmail = (v: string) => { const t = v.trim(); return t.includes('@') ? t : t.toLowerCase() + STAFF_DOMAIN; };
export type Role = 'admin' | 'staff';
export async function signIn(user: string, password: string) { saveSession(await login(toLoginEmail(user), password)); }
export const signOut = () => saveSession(null);
export const hasSession = () => !!getSession()?.access_token;
export async function fetchRole(): Promise<Role> { const r = await rpc<string | null>('staff_role'); if (!r) throw new Error(T('هذا الحساب مش مسجل كموظف')); return r === 'admin' ? 'admin' : 'staff'; }
export const myEmail = () => (getSession()?.user?.email || '').toLowerCase();
export async function changePassword(oldPw: string, newPw: string) {
  const email = myEmail(); if (!email) throw new Error(T('سجل الدخول تاني'));
  await login(email, oldPw); // verifies the old password
  const { api } = await import('@/shared/lib/supabase');
  await api('/auth/v1/user', { method: 'PUT', body: JSON.stringify({ password: newPw }) });
}
