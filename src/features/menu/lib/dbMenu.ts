import { getLang } from '@/shared/i18n';
import type { MenuSection } from '../types';

// canonical name -> English name, filled whenever a menu is loaded, so cart lines, pickers and toasts can show the English name
const EN_NAMES = new Map<string, string>();
export function registerNames(sections: MenuSection[]) { sections.forEach((s) => { s.items.forEach((i) => { if (i.en) EN_NAMES.set(i.name, i.en); }); s.extras.forEach((e) => { if (e.en) EN_NAMES.set(e.name, e.en); }); }); }
/** Display name of a canonical item name in this device's language (English falls back to the canonical name). */
export const nameLabel = (name: string): string => (getLang() === 'en' && EN_NAMES.get(name)) || name;
export const itemLabel = (i: { name: string; en?: string }): string => (getLang() === 'en' && i.en) || i.name;
export const itemDescOf = (i: { desc: string; descEn?: string }): string => (getLang() === 'en' && i.descEn) || i.desc;
/** Section title in this device's language; the small second line is the other language, only shown in Arabic mode (as before). */
export const secTitle = (s: { ar: string; en: string }): string => (getLang() === 'en' && s.en) || s.ar;
export const secSub = (s: { en: string }): string => (getLang() === 'en' ? '' : s.en);

export interface DbCat { id: string; name_ar: string; name_en?: string; nav_ar?: string; hidden?: boolean; sort: number }
export interface DbMenuItem { id: number; category_id: string; kind?: string; name: string; descr?: string; name_en?: string; descr_en?: string; prices: number[]; image_url?: string; hidden?: boolean; out_of_stock?: boolean; highlight?: boolean; sort: number }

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
      if (i.kind === 'extra') { if (i.prices?.length) sec.extras.push({ name: i.name, price: i.prices[0], ...(i.name_en ? { en: i.name_en } : {}) }); return; }
      if (!i.prices?.length) return;
      sec.items.push({ name: i.name, desc: i.descr || '', prices: i.prices, hl: !!i.highlight, oos: !!i.out_of_stock, ...(i.name_en ? { en: i.name_en } : {}), ...(i.descr_en ? { descEn: i.descr_en } : {}) });
    });
    if (sec.items.length || sec.extras.length) out.push(sec);
  });
  registerNames(out);
  return out;
}
