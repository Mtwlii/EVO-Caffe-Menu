import type { ReceiptData } from '../types';
import { TV } from '@/shared/i18n';

/** Normalises an Egyptian (or international) number to the digits wa.me expects, or null when it is not a phone.
 *  01012345678 -> 201012345678 · +20 101 234 5678 -> 201012345678 · 00201012345678 -> 201012345678 */
export function waPhone(raw: string): string | null {
  const src = String(raw || '').trim();
  if (!src) return null;
  let d = src.replace(/[^\d]/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0') && d.length === 11 && d[1] === '1') d = '20' + d.slice(1);
  else if (d.length === 10 && d.startsWith('1')) d = '20' + d;
  if (d.length < 8 || d.length > 15 || d.startsWith('0')) return null;
  return d;
}

export interface WaBillOptions { brand: string; thanks: string }

/** Plain-text bill for a WhatsApp message (no API needed: the link opens the chat with it typed). */
export function billText(d: ReceiptData, o: WaBillOptions): string {
  const L: string[] = [];
  if (o.brand.trim()) L.push(o.brand.trim());
  if (d.place) L.push(d.place);
  if (d.customerName && d.customerName.trim()) L.push(TV('الاسم: ') + d.customerName.trim());
  (d.meta || []).forEach((m) => L.push(m[0] + ': ' + m[1]));
  const lines = d.lines.filter((l) => l[2] !== 'sub');
  if (lines.length) L.push('', ...lines.map((l) => '• ' + l[0] + ' — ' + l[1]));
  if (d.totals.length) L.push('', ...d.totals.map((t) => t[0] + ': ' + t[1]));
  if (o.thanks.trim()) L.push('', o.thanks.trim());
  return L.join('\n');
}

export const waUrl = (phone: string, text: string) => 'https://wa.me/' + phone + '?text=' + encodeURIComponent(text);
