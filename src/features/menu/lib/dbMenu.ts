import type { MenuSection } from '../types';

export interface DbCat { id: string; name_ar: string; name_en?: string; nav_ar?: string; hidden?: boolean; sort: number }
export interface DbMenuItem { id: number; category_id: string; kind?: string; name: string; descr?: string; prices: number[]; image_url?: string; hidden?: boolean; out_of_stock?: boolean; highlight?: boolean; sort: number }

/** DB rows -> the sections the customer page renders (same rules as live menu-db.js: hidden dropped, empty sections dropped, sorted). */
export function toSections(cats: DbCat[], items: DbMenuItem[]): MenuSection[] {
  const out: MenuSection[] = [];
  [...cats].filter((c) => !c.hidden).sort((a, b) => a.sort - b.sort).forEach((c) => {
    const rows = items.filter((i) => i.category_id === c.id && !i.hidden).sort((a, b) => a.sort - b.sort || a.id - b.id);
    if (!rows.length) return;
    const sec: MenuSection = { id: c.id, num: String(out.length + 1).padStart(2, '0'), en: c.name_en || '', ar: c.nav_ar || c.name_ar, items: [], extras: [] };
    sec.ar = c.name_ar;
    rows.forEach((i) => {
      if (i.kind === 'sub') return;
      if (i.kind === 'extra') { if (i.prices?.length) sec.extras.push({ name: i.name, price: i.prices[0] }); return; }
      if (!i.prices?.length) return;
      sec.items.push({ name: i.name, desc: i.descr || '', prices: i.prices, hl: !!i.highlight, oos: !!i.out_of_stock });
    });
    if (sec.items.length || sec.extras.length) out.push(sec);
  });
  return out;
}
