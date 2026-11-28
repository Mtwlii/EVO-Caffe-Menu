import { api, rpc } from '@/shared/lib/supabase';
import { callOrQueue } from '@/features/offline-queue';
import type { CartLine, DiscKind } from '../lib/sale';
import { currency } from '@/shared/lib/format';
import { T } from '@/shared/i18n';

export interface Sale { id: number; at: string; kind: 'takeaway' | 'table' | 'order'; label: string; customer_name?: string | null; total: number; actor?: string; voided_at?: string | null; void_reason?: string | null; sale_items?: { name: string; qty: number; price: number }[] }

export const loadSales = () => api<Sale[]>('/rest/v1/sales?select=*,sale_items(name,qty,price)&order=id.desc&limit=30');
export function createSale(a: { kind: 'takeaway' | 'table'; table: number | null; customer: string; lines: CartLine[]; disc: DiscKind; discVal: number; note: string }) {
  const p_items = a.lines.map((l) => (l.id ? { menu_item_id: l.id, size_idx: l.size ?? null, qty: l.qty } : { name: l.name, price: l.price, qty: l.qty }));
  const args: Record<string, unknown> = { p_op: crypto.randomUUID(), p_kind: a.kind, p_label: a.kind === 'table' ? String(a.table) : '', p_items, p_disc_kind: a.disc || null, p_disc_val: a.discVal || 0, p_note: a.note };
  if (a.customer.trim()) args.p_customer = a.customer.trim().slice(0, 40); // only sent when set, so the old 7-arg RPC still works without migration 018
  return callOrQueue<number>('create_sale', args, T('بيع ') + a.lines.reduce((s, l) => s + l.price * l.qty, 0) + ' ' + currency());
}
export const voidSale = (id: number, reason: string) => rpc('void_sale', { p_op: crypto.randomUUID(), p_id: id, p_reason: reason });
