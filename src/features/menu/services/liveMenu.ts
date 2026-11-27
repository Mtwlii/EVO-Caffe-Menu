import { api } from '@/shared/lib/supabase';
import { applyTheme, type Theme } from '@/features/settings/lib/theme';
import { toSections, type DbCat, type DbMenuItem } from '../lib/dbMenu';
import type { MenuSection } from '../types';

const KEY = 'evo-next-menu-cache-v1';
export function cachedMenu(): MenuSection[] | null { try { const c = JSON.parse(localStorage.getItem(KEY) || 'null'); return Array.isArray(c) && c.length ? c : null; } catch { return null; } }
/** Fresh menu from menu_categories + menu_items (public read). Resolves null when the DB is empty/unreachable, so the page keeps the static or cached menu. */
export async function fetchLiveMenu(): Promise<MenuSection[] | null> {
  try {
    const [cats, items] = await Promise.all([api<DbCat[]>('/rest/v1/menu_categories?select=*&order=sort'), api<DbMenuItem[]>('/rest/v1/menu_items?select=*&order=sort&limit=2000')]);
    const s = toSections(cats || [], items || []);
    if (!s.length) return null;
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
    return s;
  } catch { return null; }
}

const TKEY = 'evo-next-theme-cache-v1';
/** Applies the saved theme right away from the cache, then refreshes it from app_settings (public read, same as live menu-db.js). */
export async function syncTheme() {
  try { applyTheme(JSON.parse(localStorage.getItem(TKEY) || 'null') || undefined, 'site'); } catch {}
  try {
    const r = await api<{ value?: { theme?: Theme } }[]>('/rest/v1/app_settings?key=eq.config&select=value');
    const th = r?.[0]?.value?.theme || {}; try { localStorage.setItem(TKEY, JSON.stringify(th)); } catch {} applyTheme(th, 'site');
  } catch {}
}
