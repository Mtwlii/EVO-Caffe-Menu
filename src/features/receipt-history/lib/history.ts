import type { ReceiptData } from '@/features/receipts';
import { timeBreakdown, timeReceiptLines, type TimeGroup } from '@/features/rooms-sessions/lib/receipt';
import { currency, currencyV } from '@/shared/lib/format';
import { T, TV } from '@/shared/i18n';

export interface HSale { id: number; at: string; kind: 'takeaway' | 'table' | 'order'; label: string; customer_name?: string | null; total: number; discount_amount?: number; voided_at?: string | null; void_reason?: string | null; sale_items?: { name: string; qty: number; price: number }[] }
export interface HSeg { room_id?: number | null; room_type?: string | null; rate?: number | null; id: number; reprices_prior?: boolean; session_id: string; controllers: number; vip?: boolean; started_at: string; ended_at: string | null }
export interface HItem { session_id: string; name: string; price: number; qty: number; voided_at?: string | null }
export interface HSession { id: string; room_id: number; room_type?: string | null; started_at: string; ended_at: string | null; amount: number | null; time_amount?: number | null; items_amount?: number | null; discount_amount?: number | null; service_amount?: number | null; deposit_amount?: number | null; clients?: number | null; client_name?: string | null; cancelled?: boolean; cancel_reason?: string | null }
export type HKind = 'table' | 'room' | 'takeaway' | 'order';
export interface HRow { kind: HKind; /** table number 1..15 or room id; 0 for takeaway/order */ no: number; key: string; at: string; title: string; summary: string; total: number; voided: boolean; receipt: ReceiptData }

type Fmt = (d: Date) => string;

/** Local calendar-day bounds as ISO strings (to is exclusive: next midnight). */
export function dayBounds(from: string, to: string): { gte: string; lt: string } {
  const [y1, m1, d1] = from.split('-').map(Number), [y2, m2, d2] = to.split('-').map(Number);
  return { gte: new Date(y1, m1 - 1, d1).toISOString(), lt: new Date(y2, m2 - 1, d2 + 1).toISOString() };
}
/** Bounds from date+time inputs (local time). `to` is inclusive of its whole minute. */
export function rangeBounds(d1: string, t1: string, d2: string, t2: string): { gte: string; lt: string } {
  const at = (d: string, t: string) => { const [y, m, dd] = d.split('-').map(Number), [h, mi] = (t || '00:00').split(':').map(Number); return new Date(y, m - 1, dd, h || 0, mi || 0).getTime(); };
  return { gte: new Date(at(d1, t1)).toISOString(), lt: new Date(at(d2, t2 || '23:59') + 60000).toISOString() };
}
export const saleTitle = (s: HSale, tableName: (s: HSale) => string) => (s.kind === 'order' ? T('طلب تطبيق') : s.kind === 'table' ? T('ترابيزة ') + tableName(s) : T('تيك أواي'));

export function saleReceipt(s: HSale, place: string, fmt: Fmt): ReceiptData {
  const items = s.sale_items || [];
  const sum = items.reduce((a, x) => a + x.qty * x.price, 0);
  const disc = s.discount_amount || Math.max(0, sum - s.total);
  const totals: ReceiptData['totals'] = disc ? [[TV('المجموع'), sum + ' ' + currencyV()], [TV('خصم على الوقت'), '− ' + disc + ' ' + currencyV()]] : [];
  totals.push([TV('الإجمالي'), s.total + ' ' + currencyV(), 'total']);
  return { copy: true, place, customerName: s.customer_name || undefined, meta: [[TV('الوقت'), fmt(new Date(s.at))], [TV('رقم الإيصال'), '#' + s.id]], lines: items.map((x) => [x.qty + ' × ' + x.name, x.qty * x.price + ' ' + currencyV()]), totals };
}

export function sessionReceipt(s: HSession, room: string, typeLabel: string, segs: HSeg[], items: HItem[], tier: (c: number) => string, fmt: Fmt, rates: Record<string, number> = {}, place?: (g: TimeGroup) => string): ReceiptData {
  const ms = (g: HSeg) => (g.ended_at ? new Date(g.ended_at).getTime() : new Date(s.ended_at || s.started_at).getTime()) - new Date(g.started_at).getTime();
  const minutes = Math.round(segs.reduce((a, g) => a + ms(g), 0) / 60000);
  const live = items.filter((x) => !x.voided_at);
  const itemsAmt = s.items_amount ?? live.reduce((a, x) => a + x.qty * x.price, 0);
  const timeAmt = s.time_amount ?? Math.max(0, (s.amount || 0) - itemsAmt);
  const bd = timeBreakdown(segs.map((g, i) => ({ ...g, id: g.id ?? i + 1 })), s.room_type || '', rates, new Date(s.ended_at || s.started_at).getTime(), timeAmt, minutes);
  const lines: ReceiptData['lines'] = timeReceiptLines(bd, tier, place);
  live.forEach((x) => lines.push([x.qty === 1 && x.name.startsWith('إضافة: ') ? x.name : x.qty + ' × ' + x.name, x.qty * x.price + ' ' + currencyV()]));
  const total = s.amount || 0, disc = s.discount_amount || 0, svc = s.service_amount || 0, dep = s.deposit_amount || 0;
  const totals: ReceiptData['totals'] = disc || svc ? [[TV('المجموع'), timeAmt + itemsAmt + ' ' + currencyV()]] : [];
  if (disc) totals.push([TV('الخصم'), '− ' + disc + ' ' + currencyV()]);
  if (svc) totals.push([TV('الخدمة'), '+ ' + svc + ' ' + currencyV()]);
  totals.push([TV('الإجمالي'), total + ' ' + currencyV(), 'total']);
  if (dep) { totals.push([TV('مدفوع مقدم'), '− ' + dep + ' ' + currencyV()]); totals.push(total - dep < 0 ? [TV('مستحق للعميل (استرداد)'), Math.abs(total - dep) + ' ' + currencyV(), 'total'] : [TV('الباقي'), total - dep + ' ' + currencyV(), 'total']); }
  return { copy: true, place: room + (typeLabel ? ' (' + typeLabel + ')' : ''), meta: [[TV('من'), fmt(new Date(s.started_at))], [TV('إلى'), fmt(new Date(s.ended_at || s.started_at))], ...(s.client_name ? [[TV('العميل'), s.client_name] as [string, string]] : []), ...((s.clients || 1) > 1 ? [[TV('عدد العملاء'), String(s.clients)] as [string, string]] : [])], lines, totals };
}

/** Case-insensitive match over title, summary and customer text; empty query matches all. */
/** Rows for one drill-down choice: a kind, plus a number for tables/rooms. */
export const pick = (rows: HRow[], kind: HKind | null, no: number | null) => rows.filter((r) => r.kind === kind && (no === null || r.no === no));
export const countBy = (rows: HRow[], kind: HKind, no?: number) => pick(rows, kind, no ?? null).length;
export const matches = (r: HRow, q: string) => { const t = q.trim().toLowerCase(); return !t || (r.title + ' ' + r.summary).toLowerCase().includes(t); };
