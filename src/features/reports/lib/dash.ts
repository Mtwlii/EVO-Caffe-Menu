export interface Day { day: string; rooms: number; sales: number; revenue: number; expenses: number; income?: number; cost: number; profit: number }
export interface Dashboard {
  tz: string; day_start_hour: number; days: Day[];
  top_items?: { name: string; qty: number; revenue: number; cost: number }[]; hours?: { hr: number; n: number; revenue: number }[];
  rooms?: { name: string; sessions: number; minutes: number; amount: number }[]; cashiers?: { who: string; n: number; amount: number }[];
  expense_cats?: { cat: string; n: number; amount: number }[]; income_cats?: { cat: string; n: number; amount: number }[];
}
const sum = (d: Day[], k: keyof Day) => d.reduce((a, x) => a + Number(x[k]), 0);
export function totals(days: Day[]) {
  const revenue = sum(days, 'revenue'), cost = sum(days, 'cost'), expenses = sum(days, 'expenses'), income = sum(days, 'income'), profit = sum(days, 'profit');
  return { revenue, cost, expenses, income, profit, margin: revenue ? Math.round((profit / revenue) * 100) : null };
}
/** Bar width percent against the max of the series (min 1 so empty series do not divide by zero). */
export const barPct = (v: number, max: number) => Math.round((Number(v) / Math.max(max, 1)) * 100);
export const ymd = (d: Date) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const monthStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
/** Report presets as [from, to] dates. k>=0: last k+1 days; -1: previous calendar month; -2: this year so far; -3: last 12 months (the RPC allows up to 366 days). */
export function presetRange(k: number, now: Date): [string, string] {
  if (k >= 0) { const s = new Date(now); s.setDate(s.getDate() - k); return [ymd(s), ymd(now)]; }
  if (k === -1) return [ymd(new Date(now.getFullYear(), now.getMonth() - 1, 1)), ymd(new Date(now.getFullYear(), now.getMonth(), 0))];
  if (k === -2) return [ymd(new Date(now.getFullYear(), 0, 1)), ymd(now)];
  const s = new Date(now); s.setFullYear(s.getFullYear() - 1); s.setDate(s.getDate() + 1); return [ymd(s), ymd(now)];
}
