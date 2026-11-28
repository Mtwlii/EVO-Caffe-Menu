import { currency } from '@/shared/lib/format';
/** Pure math for a table ticket (one open bill per table, closed into a normal sale). */
export type DiscKind = '' | 'amount' | 'percent';

export interface TabLine { price: number; qty: number; voided_at?: string | null }

/** Total of the lines that are still on the bill (voided lines never count). */
export const tabTotal = (items: TabLine[]) => items.filter((i) => !i.voided_at).reduce((a, i) => a + Number(i.price) * Number(i.qty), 0);

/** Discount in currency, clamped to the bill: percent 0..100, amount 0..total. */
export function tabDiscount(total: number, kind: DiscKind, val: number): number {
  const t = Math.max(0, Math.round(Number(total) || 0));
  const v = Number.isFinite(Number(val)) ? Math.max(0, Math.floor(Number(val))) : 0;
  if (kind === 'percent') return Math.round((t * Math.min(v, 100)) / 100);
  if (kind === 'amount') return Math.min(v, t);
  return 0;
}

/** Lines for a receipt, voided ones left out. */
export const tabReceiptLines = (items: (TabLine & { name: string })[]) =>
  items.filter((i) => !i.voided_at).map((i) => [i.qty + ' × ' + i.name, i.qty * i.price + ' ' + currency()] as [string, string]);
