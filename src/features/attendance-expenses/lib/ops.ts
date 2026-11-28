import { locale } from '@/shared/lib/format';
export const who = (e?: string | null) => String(e || '').replace(/@staff\.evo\.invalid$/, '').replace(/@.*$/, '');
export const fmtT = (d?: string | null) => (d ? new Date(d).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' }) : '—');
const p2 = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: string | Date) => { const x = new Date(d); return x.getFullYear() + '-' + p2(x.getMonth() + 1) + '-' + p2(x.getDate()); };
/** Value for <input type="datetime-local"> in local time. */
export const localInput = (d?: string | null) => { if (!d) return ''; const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
/** "2026-11" -> [start, end) ISO strings of that local month. */
export const monthRange = (v: string): [string, string] => { const [y, m] = v.split('-').map(Number); return [new Date(y, m - 1, 1).toISOString(), new Date(y, m, 1).toISOString()]; };
export const hours = (a: string, b?: string | null) => (b ? (new Date(b).getTime() - new Date(a).getTime()) / 3600000 : 0);

export interface Att { id: number; staff_email: string; check_in: string; check_out?: string | null; edited_by?: string | null }
/** Per employee: distinct days worked and total hours (open records count 0 until checked out). */
export function summarizeAttendance(rows: Att[]) {
  const by: Record<string, { days: Set<string>; total: number; rows: Att[] }> = {};
  rows.forEach((r) => { const e = (by[r.staff_email] ||= { days: new Set(), total: 0, rows: [] }); e.rows.push(r); e.days.add(dayKey(r.check_in)); e.total += hours(r.check_in, r.check_out); });
  return Object.keys(by).sort().map((email) => ({ email, days: by[email].days.size, total: by[email].total, rows: by[email].rows }));
}
export interface Adv { id: number; at: string; staff_email: string; kind: 'advance' | 'repay'; amount: number; note?: string; actor?: string; voided_at?: string | null }
/** Balance = advances - repayments (voided rows ignored); month = net movement inside [from, to). */
export function advanceBalances(rows: Adv[], from: string, to: string) {
  const bal: Record<string, number> = {}, month: Record<string, number> = {};
  rows.filter((r) => !r.voided_at).forEach((r) => { const s = r.kind === 'repay' ? -1 : 1; bal[r.staff_email] = (bal[r.staff_email] || 0) + s * r.amount; if (r.at >= from && r.at < to) month[r.staff_email] = (month[r.staff_email] || 0) + s * r.amount; });
  return { bal, month };
}
export const expenseTotal = (rows: { amount: number; voided_at?: string | null }[]) => rows.reduce((a, x) => a + (x.voided_at ? 0 : x.amount), 0);
/** Active code names of one kind, sorted; used by the category pickers. */
export const codeNames = (codes: { kind: string; name: string; active: boolean }[], kind: 'expense' | 'income') => codes.filter((c) => c.kind === kind && c.active).map((c) => c.name).sort((a, b) => a.localeCompare(b, 'ar'));
/** Same sum rule for voidable money rows (expenses and other income). */
export const liveTotal = expenseTotal;
