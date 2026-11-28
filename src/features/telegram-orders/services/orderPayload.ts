import { translate, type Lang } from '@/shared/i18n';
export const MAX_BODY = 8000, MAX_LINES = 40;
export const s = (v: unknown, n: number) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

export interface CleanOrder {
  type: 'طاولة' | 'غرفة'; num: string; who: string; note: string; id: string | null; key: string | null;
  items: { name: string; price: number; qty: number; note: string }[]; total: number; lines: string[];
}
/** Validate + normalize an order body exactly like live api/order.js. Returns an error code string on failure. */
export function cleanOrder(b: any, lang: Lang = 'ar'): CleanOrder | string {
  if (!b || typeof b !== 'object' || JSON.stringify(b).length > MAX_BODY) return 'body';
  const type = b.type === 'غرفة' ? 'غرفة' : 'طاولة';
  const num = s(b.num, 10);
  if (!num) return 'place';
  if (type === 'طاولة') { const n = Number(num); if (!Number.isInteger(n) || n < 1 || n > 15) return 'table'; }
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > MAX_LINES) return 'items';
  let id: string | null = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(String(b.id || '')) ? String(b.id) : null;
  let key: string | null = /^[0-9a-f]{12,32}$/.test(String(b.key || '')) ? String(b.key) : null;
  if (!id || !key) { id = null; key = null; }
  let total = 0; const lines: string[] = []; const items: CleanOrder['items'] = [];
  for (const it of b.items) {
    const q = Number(it.qty), p = Number(it.price), name = s(it.name, 60);
    if (!name || !(q >= 1 && q <= 50) || !(p > 0 && p <= 2000) || q % 1 || p % 1) return 'item';
    total += q * p;
    lines.push('• ' + q + ' × ' + name + ' (' + p + ') = ' + q * p + (it.note ? '\n   ' + translate(lang, 'ملاحظة: {0}', s(it.note, 80)) : ''));
    items.push({ name, price: p, qty: q, note: s(it.note, 80) });
  }
  return { type, num, who: s(b.who, 40), note: s(b.note, 120), id, key, items, total, lines };
}
