import type { Cart, OrderInfo } from '../types';
import { currency } from '@/shared/lib/format';
import { getBrand } from '@/features/brand/lib/brand';
import { TV } from '@/shared/i18n';

export const total = (c: Cart) => Object.values(c).reduce((a, l) => a + l.qty * l.price, 0);
export const count = (c: Cart) => Object.values(c).reduce((a, l) => a + l.qty, 0);

export function whatsappText(c: Cart, i: OrderInfo): string {
  const lines = [TV('طلب جديد من منيو ') + getBrand().name, TV('{0} رقم: {1}', i.type === 'غرفة' ? TV('غرفة') : TV('طاولة'), i.num.trim())];
  if (i.who.trim()) lines.push(TV('الاسم: {0}', i.who.trim()));
  lines.push('');
  for (const l of Object.values(c)) {
    lines.push(`${l.qty} × ${l.name} (${l.price}) = ${l.qty * l.price}`);
    if (l.note) lines.push('   ' + TV('ملاحظة: {0}', l.note));
  }
  lines.push('', TV('الإجمالي: {0} {1}', total(c), currency()));
  if (i.note.trim()) lines.push(TV('ملاحظات: {0}', i.note.trim()));
  return lines.join('\n');
}
export const whatsappUrl = (c: Cart, i: OrderInfo) => `https://wa.me/${getBrand().contact.whatsapp}?text=${encodeURIComponent(whatsappText(c, i))}`;

export async function sendOrder(c: Cart, i: OrderInfo): Promise<{ ok: boolean; tracked: boolean; id: string | null; key: string | null }> {
  const id = crypto.randomUUID();
  const rb = new Uint8Array(8); crypto.getRandomValues(rb);
  const key = Array.from(rb, (x) => x.toString(16).padStart(2, '0')).join('');
  const payload = { type: i.type, num: i.num.trim(), who: i.who.trim(), note: i.note.trim(), id, key,
    items: Object.values(c).map((l) => ({ name: l.name, price: l.price, qty: l.qty, note: l.note })) };
  const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 10000);
  try {
    const r = await fetch('/api/order', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload), signal: ctl.signal });
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok && !!j.ok, tracked: !!j.tracked, id, key };
  } catch { return { ok: false, tracked: false, id: null, key: null }; }
  finally { clearTimeout(to); }
}
