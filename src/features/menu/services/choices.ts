import { api } from '@/shared/lib/supabase';
import { MENU } from '../data';

export interface Choice { name: string; price: number; category: string; /** DB menu_items.id (absent for the static fallback) so sales price server side and stock decrements */ id?: number; /** 1-based price index when the item has several prices */ size?: number | null }
interface DbCat { id: string; name_ar: string; sort: number }
interface DbItem { id?: number; name: string; prices: number[]; category_id: string; hidden?: boolean; kind?: string; sort?: number }

/** Orderable lines for staff: same naming rule as live ("name (1)", "name (2)" when an item has several prices). */
export function toChoices(cats: { id: string; title: string }[], items: DbItem[]): Choice[] {
  const out: Choice[] = [];
  cats.forEach((c) => items.filter((i) => i.category_id === c.id && !i.hidden && i.kind !== 'sub' && i.prices?.length).forEach((i) =>
    i.prices.forEach((p, k) => out.push({ name: i.name + (i.prices.length > 1 ? ' (' + (k + 1) + ')' : ''), price: p, category: c.title, id: i.id, size: i.prices.length > 1 ? k + 1 : null }))));
  return out;
}
export const staticChoices = (): Choice[] => toChoices(MENU.map((s) => ({ id: s.id, title: s.ar })), MENU.flatMap((s) => s.items.map((i) => ({ name: i.name, prices: i.prices, category_id: s.id }))));

let cache: Choice[] | null = null;
/** Reads menu_categories + menu_items from the DB (like live); falls back to the static menu when the DB has none or is unreachable. */
export async function loadChoices(force = false): Promise<Choice[]> {
  if (cache && !force) return cache;
  try {
    const [cats, items] = await Promise.all([api<DbCat[]>('/rest/v1/menu_categories?select=*&order=sort'), api<DbItem[]>('/rest/v1/menu_items?select=*&order=sort&limit=2000')]);
    const c = toChoices((cats || []).map((x) => ({ id: x.id, title: x.name_ar })), items || []);
    if (c.length) return (cache = c);
  } catch {}
  return (cache = staticChoices());
}
