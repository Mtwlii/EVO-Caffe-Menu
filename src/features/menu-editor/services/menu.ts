import { api } from '@/shared/lib/supabase';

export interface Cat { id: string; name_ar: string; name_en: string; nav_ar?: string; hidden?: boolean; sort: number }
export interface Item { id: number; category_id: string; kind: 'item' | 'extra' | 'sub'; name: string; descr: string; name_en?: string; descr_en?: string; prices: number[]; image_url: string; hidden?: boolean; out_of_stock?: boolean; highlight?: boolean; sort: number }
const H = { prefer: 'return=minimal' };
export async function loadMenuAdmin() {
  const [cats, items] = await Promise.all([api<Cat[]>('/rest/v1/menu_categories?select=*&order=sort'), api<Item[]>('/rest/v1/menu_items?select=*&order=sort&limit=2000')]);
  return { cats: cats || [], items: items || [] };
}
export const patch = (table: 'menu_items' | 'menu_categories', id: string | number, body: Record<string, unknown>) => api('/rest/v1/' + table + '?id=eq.' + encodeURIComponent(String(id)), { method: 'PATCH', headers: H, body: JSON.stringify(body) });
export const del = (table: 'menu_items' | 'menu_categories', id: string | number) => api('/rest/v1/' + table + '?id=eq.' + encodeURIComponent(String(id)), { method: 'DELETE', headers: H });
export const addCat = (c: { id: string; name_ar: string; name_en: string; sort: number }) => api('/rest/v1/menu_categories', { method: 'POST', headers: H, body: JSON.stringify(c) });
export const addItem = (i: { category_id: string; kind: string; name: string; name_en?: string; prices: number[]; sort: number }) => api('/rest/v1/menu_items', { method: 'POST', headers: H, body: JSON.stringify(i) });
export const swapSort = (table: 'menu_items' | 'menu_categories', a: { id: string | number; sort: number }, b: { id: string | number; sort: number }) =>
  Promise.all([patch(table, a.id, { sort: b.sort }), patch(table, b.id, { sort: a.sort })]);
