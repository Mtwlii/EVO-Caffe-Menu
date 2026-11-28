import { T } from '@/shared/i18n';
export interface Segment { id: number; session_id: string; controllers: number; vip?: boolean; started_at: string; ended_at: string | null; reprices_prior?: boolean; /** where this segment was billed after a room move (null = the session's own room/type), migration 031 */ room_id?: number | null; room_type?: string | null; /** hourly rate frozen when the segment started (migration 031); null on old rows */ rate?: number | null }
export interface SessionItem { id: number; session_id: string; name: string; price: number; qty: number; source?: string; voided_at?: string | null; void_reason?: string | null; voided_by?: string | null }
export type Rates = Record<string, number>;
export const rkey = (t: string, c: number, vip?: boolean) => t + '|' + c + (vip ? '|v' : '');

/** Rate for one segment: the frozen one when it is billed at its own tier, else the configured rate of the tier it is repriced to. Never derived from an amount. */
export const segRate = (g: Segment, c: number, v: boolean, type: string, rates: Rates): number =>
  g.rate != null && c === g.controllers && v === !!g.vip ? Number(g.rate) : rates[rkey(g.room_type || type, c, v)] || 0;

/** Same algorithm as session_time_cost in the DB: newest to oldest; a segment is billed at the next segment's
 *  controllers/vip when that change repriced the past (reprices_prior), else at its own. */
export function timeCostOf(segs: Segment[], type: string, rates: Rates, until: number = Date.now()): number {
  let cost = 0, ec = 0, ev = false, prevRp = false;
  const list = (segs || []).slice().sort((a, b) => b.id - a.id);
  list.forEach((g, i) => {
    if (i === 0 || !prevRp) { ec = g.controllers; ev = !!g.vip; }
    const end = g.ended_at ? new Date(g.ended_at).getTime() : until;
    const mins = Math.max(0, (end - new Date(g.started_at).getTime()) / 60000);
    cost += (mins / 60) * segRate(g, ec, ev, type, rates);
    prevRp = !!g.reprices_prior;
  });
  return cost;
}
export const itemsCostOf = (items: SessionItem[]) => (items || []).reduce((a, x) => (x.voided_at ? a : a + x.price * x.qty), 0);
export type AdjKind = '' | 'amount' | 'percent';
export function adjCalc(kind: AdjKind, val: number, base: number): number {
  val = Number(val) || 0;
  if (kind === 'percent') return Math.round((base * Math.min(Math.max(val, 0), 100)) / 100);
  if (kind === 'amount') return Math.min(Math.max(val, 0), base);
  return 0;
}
export interface Totals { timeCost: number; itemsCost: number; discount: number; service: number; total: number }
export function sessionTotals(segs: Segment[], items: SessionItem[], type: string, rates: Rates, disc: { kind: AdjKind; val: number }, serv: { kind: AdjKind; val: number }, until?: number): Totals {
  const timeCost = timeCostOf(segs, type, rates, until), itemsCost = itemsCostOf(items), base = timeCost + itemsCost;
  const discount = adjCalc(disc.kind, disc.val, timeCost); // owner 29923127: the discount applies to the PS time only
  let service = adjCalc(serv.kind, serv.val, base - discount);
  if (serv.kind === 'amount') service = Math.max(Number(serv.val) || 0, 0); // live: a flat service charge is not capped by the base
  return { timeCost, itemsCost, discount, service, total: Math.round(base - discount + service) };
}
export function fmtDur(ms: number): string {
  const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(ss).padStart(2, '0');
}
export const digits = (s: string): number[] => (String(s).replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).match(/\d+/g) || []).map(Number);
/** True while an order-opened session still waits for the cashier to pick فردي/زوجي (migration 023 flag). */
export const needsControllerConfirm = (ses?: { pending_controllers?: boolean; ended_at?: string | null } | null): boolean => !!ses && !!ses.pending_controllers && !ses.ended_at;
