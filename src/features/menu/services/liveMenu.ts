import { api } from '@/shared/lib/supabase';
import { toSections, type DbCat, type DbMenuItem } from '../lib/dbMenu';
import type { MenuSection } from '../types';

const KEY = 'cafe-menu-cache-v1';
export function cachedMenu(): MenuSection[] | null { try { const c = JSON.parse(localStorage.getItem(KEY) || 'null'); return Array.isArray(c) && c.length ? c : null; } catch { return null; } }
/** Fresh menu from menu_categories + menu_items (public read). Resolves null when the DB is empty/unreachable, so the page keeps the cached menu or shows the empty state. */
export async function fetchLiveMenu(): Promise<MenuSection[] | null> {
  try {
    const [cats, items] = await Promise.all([api<DbCat[]>('/rest/v1/menu_categories?select=*&order=sort'), api<DbMenuItem[]>('/rest/v1/menu_items?select=*&order=sort&limit=2000')]);
    const s = toSections(cats || [], items || []);
    if (!s.length) return null;
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
    return s;
  } catch { return null; }
}
