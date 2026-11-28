import { dirOf, getLang, setVenueLang } from '@/shared/i18n';
import { api } from '@/shared/lib/supabase';
import { setCurrency, setLocale } from '@/shared/lib/format';
import { applyTheme, type Theme } from '@/features/settings/lib/theme';
import { brandFromConfig, setBrand, type Brand } from '../lib/brand';

const KEY = 'cafe-public-config-v1';
function apply(b: Brand) {
  setCurrency(b.currency); setLocale(b.locale); setBrand(b);
  if (setVenueLang(b.lang) && typeof window !== 'undefined') window.location.reload(); // first visit only: the venue language differs from what this device had drawn
  if (typeof document === 'undefined') return;
  const d = document.documentElement; d.dir = dirOf(getLang()); d.lang = getLang();
  d.style.setProperty('--brand-name', JSON.stringify(b.name));
  d.style.setProperty('--cover-url', b.cover_url ? 'url("' + b.cover_url + '")' : 'none');
  applyTheme((b.theme || {}) as Theme, 'site');
}
/** Applies the last known config at once (no flash), then refreshes it from app_settings (public read) and caches it. */
export async function syncPublicConfig(): Promise<Brand> {
  try { const c = JSON.parse(localStorage.getItem(KEY) || 'null'); if (c) apply(brandFromConfig(c)); } catch {}
  try {
    const r = await api<{ value?: any }[]>('/rest/v1/app_settings?key=eq.config&select=value');
    const v = r?.[0]?.value; if (v) { const b = brandFromConfig(v); try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} apply(b); return b; }
  } catch {}
  return (await import('../lib/brand')).getBrand();
}
