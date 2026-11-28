import { api, rpc } from '@/shared/lib/supabase';
import type { CloseTabReport, TabItem, TableTab } from '../types';

/** Open table tickets plus their items (one request pair, like rooms). */
export async function loadTables(): Promise<{ tabs: TableTab[]; items: TabItem[] }> {
  const tabs = await api<TableTab[]>('/rest/v1/table_tabs?closed_at=is.null&select=*&order=table_no');
  let items: TabItem[] = [];
  if ((tabs || []).length) items = await api<TabItem[]>('/rest/v1/table_tab_items?tab_id=in.(' + tabs.map((t) => t.id).join(',') + ')&select=*&order=id');
  return { tabs: tabs || [], items: items || [] };
}
/** Opens the table if it is free, returns the open ticket id either way. Also renames an open table. */
export const openTab = (table: number, name: string) => rpc<string>('open_table_tab', { p_table: table, p_name: name.trim() || null });
export const addTabItem = (tab: string, name: string, price: number, qty: number) => rpc<number>('add_table_item', { p_tab: tab, p_name: name, p_price: price, p_qty: qty });
export const voidTabItem = (id: number, reason: string) => rpc('void_table_item', { p_item_id: id, p_reason: reason });
export const closeTab = (tab: string, kind: string | null, val: number, note: string) =>
  rpc<CloseTabReport>('close_table_tab', { p_tab: tab, p_disc_kind: kind, p_disc_val: val, p_note: note });
/** Close an open table WITHOUT payment. The reason is mandatory, stored on the ticket and listed in the admin report (migration 024). */
export const cancelTab = (tab: string, reason: string) => rpc('cancel_table_tab', { p_tab: tab, p_reason: reason });
/** Manual extra amount on the table's bill, reason required (migration 026). */
export const addTabCharge = (tab: string, amount: number, reason: string) => rpc<number>('add_table_charge', { p_tab: tab, p_amount: amount, p_reason: reason });
