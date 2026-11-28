import type { ReceiptData } from '@/features/receipts';

export interface HSale { id: number; at: string; kind: 'takeaway' | 'table' | 'order'; label: string; customer_name?: string | null; total: number; discount_amount?: number; voided_at?: string | null; void_reason?: string | null; sale_items?: { name: string; qty: number; price: number }[] }
export interface HSeg { session_id: string; controllers: number; vip?: boolean; started_at: string; ended_at: string | null }
export interface HItem { session_id: string; name: string; price: number; qty: number; voided_at?: string | null }
export interface HSession { id: string; room_id: number; room_type?: string | null; started_at: string; ended_at: string | null; amount: number | null; time_amount?: number | null; items_amount?: number | null; discount_amount?: number | null; service_amount?: number | null; deposit_amount?: number | null }
export interface HRow { key: string; at: string; title: string; summary: string; total: number; voided: boolean; receipt: ReceiptData }

type Fmt = (d: Date) => string;

/** Local calendar-day bounds as ISO strings (to is exclusive: next midnight). */
export function dayBounds(from: string, to: string): { gte: string; lt: string } {
  const [y1, m1, d1] = from.split('-').map(Number), [y2, m2, d2] = to.split('-').map(Number);
  return { gte: new Date(y1, m1 - 1, d1).toISOString(), lt: new Date(y2, m2 - 1, d2 + 1).toISOString() };
}
export const saleTitle = (s: HSale, tableName: (s: HSale) => string) => (s.kind === 'order' ? 'طلب تطبيق' : s.kind === 'table' ? 'ترابيزة ' + tableName(s) : 'تيك أواي');

export function saleReceipt(s: HSale, place: string, fmt: Fmt): ReceiptData {
  const items = s.sale_items || [];
  const sum = items.reduce((a, x) => a + x.qty * x.price, 0);
  const disc = s.discount_amount || Math.max(0, sum - s.total);
  const totals: ReceiptData['totals'] = disc ? [['المجموع', sum + ' جنيه'], ['الخصم', '− ' + disc + ' جنيه']] : [];
  totals.push(['الإجمالي', s.total + ' جنيه', 'total']);
  return { place, customerName: s.customer_name || undefined, meta: [['الوقت', fmt(new Date(s.at))], ['نسخة مُعاد طباعتها', '#' + s.id]], lines: items.map((x) => [x.qty + ' × ' + x.name, x.qty * x.price + ' جنيه']), totals };
}

export function sessionReceipt(s: HSession, room: string, typeLabel: string, segs: HSeg[], items: HItem[], tier: (c: number) => string, fmt: Fmt): ReceiptData {
  const ms = (g: HSeg) => (g.ended_at ? new Date(g.ended_at).getTime() : new Date(s.ended_at || s.started_at).getTime()) - new Date(g.started_at).getTime();
  const minutes = Math.round(segs.reduce((a, g) => a + ms(g), 0) / 60000);
  const live = items.filter((x) => !x.voided_at);
  const itemsAmt = s.items_amount ?? live.reduce((a, x) => a + x.qty * x.price, 0);
  const timeAmt = s.time_amount ?? Math.max(0, (s.amount || 0) - itemsAmt);
  const lines: ReceiptData['lines'] = [['الوقت (' + minutes + ' دقيقة)', timeAmt + ' جنيه']];
  if (segs.length > 1) segs.forEach((g) => { const m = Math.round(ms(g) / 60000); if (m > 0) lines.push(['   ' + tier(g.controllers) + (g.vip ? ' · VIP' : '') + ' · ' + m + ' د', '', 'sub']); });
  live.forEach((x) => lines.push([x.qty + ' × ' + x.name, x.qty * x.price + ' جنيه']));
  const total = s.amount || 0, disc = s.discount_amount || 0, svc = s.service_amount || 0, dep = s.deposit_amount || 0;
  const totals: ReceiptData['totals'] = disc || svc ? [['المجموع', timeAmt + itemsAmt + ' جنيه']] : [];
  if (disc) totals.push(['الخصم', '− ' + disc + ' جنيه']);
  if (svc) totals.push(['الخدمة', '+ ' + svc + ' جنيه']);
  totals.push(['الإجمالي', total + ' جنيه', 'total']);
  if (dep) { totals.push(['مدفوع مقدم', '− ' + dep + ' جنيه']); totals.push(total - dep < 0 ? ['مستحق للعميل (استرداد)', Math.abs(total - dep) + ' جنيه', 'total'] : ['الباقي', total - dep + ' جنيه', 'total']); }
  return { place: room + (typeLabel ? ' (' + typeLabel + ')' : ''), meta: [['من', fmt(new Date(s.started_at))], ['إلى', fmt(new Date(s.ended_at || s.started_at))], ['نسخة مُعاد طباعتها', '']], lines, totals };
}

/** Case-insensitive match over title, summary and customer text; empty query matches all. */
export const matches = (r: HRow, q: string) => { const t = q.trim().toLowerCase(); return !t || (r.title + ' ' + r.summary).toLowerCase().includes(t); };
