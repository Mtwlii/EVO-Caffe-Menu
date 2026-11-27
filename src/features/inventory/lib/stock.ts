import { toAscii } from '@/features/menu-editor/lib/prices';

/** Parses "٣٫٥", "3,5" or "3.5" to a number; NaN when not numeric. */
export const num = (v: string): number => { const n = Number(toAscii(String(v)).replace(/[٫,]/g, '.').trim()); return v.trim() !== '' && isFinite(n) ? n : NaN; };
/** Trim float noise to 3 decimals. */
export const fq = (n: number | string) => String(Math.round(Number(n) * 1000) / 1000);
export interface StockItem { id: number; name: string; unit: string; qty: number; min_level: number; cost: number; active: boolean; low?: boolean }
export const lowItems = (items: StockItem[]) => items.filter((i) => i.active && i.low);
export const stockValue = (items: StockItem[]) => Math.round(items.filter((i) => i.active).reduce((a, i) => a + Number(i.qty) * Number(i.cost), 0));
export interface RecipeLine { menu_item_id: number; size_idx: number | null; item_id: number; qty: number }
/** Cost of one recipe group = sum(qty x unit cost of each stock item). */
export const recipeCost = (lines: { item_id: number; qty: number }[], items: StockItem[]) =>
  Math.round(lines.reduce((a, l) => a + Number(l.qty) * Number(items.find((i) => i.id === l.item_id)?.cost || 0), 0) * 100) / 100;
export const MOVE_KIND: Record<string, string> = { in: 'وارد', out: 'صادر', waste: 'هالك', sale: 'بيع', void_restore: 'استرجاع (إلغاء)', count: 'تسوية جرد', adjust: 'تعديل' };
