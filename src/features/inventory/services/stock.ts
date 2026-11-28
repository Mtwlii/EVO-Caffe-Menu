import { api, rpc } from '@/shared/lib/supabase';
import type { RecipeLine, StockItem } from '../lib/stock';

export interface Move { id: number; at: string; item_id: number; delta: number; kind: string; actor?: string; note?: string }
export const listStock = () => rpc<StockItem[]>('stock_list');
export const moveStock = (item: number, qty: number, kind: 'in' | 'out' | 'waste', note: string) => rpc('stock_move', { p_item: item, p_qty: qty, p_kind: kind, p_note: note });
export const saveItem = (b: { id: number | null; name: string; unit: string; min: number; active: boolean; cost: number }) => rpc('stock_item_save', { p_id: b.id, p_name: b.name, p_unit: b.unit, p_min: b.min, p_active: b.active, p_cost: b.cost });
export const countStock = (counts: { item_id: number; actual: number }[]) => rpc<{ item_id: number; expected: number; actual: number; diff: number }[]>('stock_count', { p_counts: counts, p_note: '' });
export const loadRecipes = () => api<RecipeLine[]>('/rest/v1/recipes?select=*&order=menu_item_id');
export const loadCosts = () => api<{ menu_item_id: number; cost: number }[]>('/rest/v1/menu_costs?select=*');
export const setRecipe = (menuItem: number, size: number | null, lines: { item_id: number; qty: number }[]) => rpc('recipe_set', { p_menu_item_id: menuItem, p_size: size, p_lines: lines });
export const setMenuCost = (menuItem: number, cost: number) => rpc('menu_cost_set', { p_menu_item_id: menuItem, p_cost: cost });
export const bulkStock = (lines: { name: string; qty: number; unit: string; min: string; cost: string }[], mode: 'add' | 'set') =>
  rpc<{ items: number; skipped: number; mode: string }>('stock_bulk', { p_lines: lines, p_mode: mode });
export const loadMoves = () => api<Move[]>('/rest/v1/stock_moves?select=*&order=id.desc&limit=40');
export const loadMenuLite = () => api<{ id: number; name: string; prices: number[] }[]>('/rest/v1/menu_items?select=id,name,prices&hidden=eq.false&order=name&limit=1000');
export interface CountRow { id: number; at: string; item_id: number; expected: number; actual: number; diff: number }
/** Stock count differences (read policy: admin or the cashier permission stock_reports, migration 032). */
export const loadCountRows = () => api<CountRow[]>('/rest/v1/stock_counts?select=id,at,item_id,expected,actual,diff&order=id.desc&limit=60');
