import { isValidTable } from '@/features/tables';
import { T } from '@/shared/i18n';

export interface CartLine { key: string; id?: number; size?: number | null; name: string; price: number; qty: number }
export type DiscKind = '' | 'percent' | 'amount';
export const cartTotal = (c: CartLine[]) => c.reduce((a, l) => a + l.price * l.qty, 0);
export function discountOf(total: number, kind: DiscKind, val: number): number {
  const v = Math.max(val || 0, 0);
  return kind === 'percent' ? Math.round((total * Math.min(v, 100)) / 100) : kind === 'amount' ? Math.min(v, total) : 0;
}
/** Adds one unit of a line, merging by key; qty capped at 50 like the DB. */
export function addLine(c: CartLine[], l: Omit<CartLine, 'qty'>, qty = 1): CartLine[] {
  const hit = c.find((x) => x.key === l.key);
  return hit ? c.map((x) => (x === hit ? { ...x, qty: Math.min(x.qty + qty, 50) } : x)) : [...c, { ...l, qty: Math.min(qty, 50) }];
}
export const changeQty = (c: CartLine[], key: string, d: number): CartLine[] => c.map((x) => (x.key === key ? { ...x, qty: Math.min(x.qty + d, 50) } : x)).filter((x) => x.qty > 0);
/** Table sales need a table that is in the active list; takeaway needs nothing. Returns an Arabic error or null. */
export function validateSale(kind: 'takeaway' | 'table', table: number | null, lines: CartLine[], active?: number[]): string | null {
  if (!lines.length) return T('السلة فاضية');
  if (kind === 'table' && (table === null || !isValidTable(table) || (active && !active.includes(table)))) return T('اختار ترابيزة من الموجودين');
  return null;
}
