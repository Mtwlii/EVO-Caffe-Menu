import { toAscii } from '@/features/menu-editor/lib/prices';
import { T } from '@/shared/i18n';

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
export const MOVE_KIND: Record<string, string> = { in: T('وارد'), out: T('صادر'), waste: T('هالك'), sale: T('بيع'), void_restore: T('استرجاع (إلغاء)'), count: T('تسوية جرد'), adjust: T('تعديل') };

/** One pasted bulk line: name, qty, unit?, min?, cost?. Empty strings mean "leave what is there". */
export interface BulkLine { name: string; qty: number; unit: string; min: string; cost: string }
/** Parses a pasted block (one item per line, columns separated by tab, comma (Arabic or Latin), semicolon or |).
 *  Blank lines and lines starting with # or // are ignored; lines without a name or a qty come back in `bad` (1-based line numbers). */
export function parseBulk(text: string): { lines: BulkLine[]; bad: number[] } {
  const lines: BulkLine[] = [], bad: number[] = [];
  String(text || '').split(/\r?\n/).forEach((raw, i) => {
    const s = raw.trim();
    if (!s || s.startsWith('#') || s.startsWith('//')) return;
    const p = s.split(/\t|\||,|،|;|؛/).map((x) => x.trim());
    const name = (p[0] || '').slice(0, 80), q = num(p[1] || '');
    if (!name || !isFinite(q) || q < 0) { bad.push(i + 1); return; }
    lines.push({ name, qty: q, unit: (p[2] || '').slice(0, 20), min: p[3] || '', cost: p[4] || '' });
  });
  return { lines, bad };
}
