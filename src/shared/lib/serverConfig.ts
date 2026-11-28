import { isLang, type Lang } from '@/shared/i18n';
// Server-side read of the PUBLIC app_settings.config (anon key, same data the public menu reads). Used for page titles and API texts.
// Cached for a minute by Next; falls back to env NEXT_PUBLIC_BRAND_NAME, then a neutral name. Never throws.
export interface ServerBrand { name: string; currency: string; locale: string; dir: 'rtl' | 'ltr'; lang: Lang; tgLang: Lang }
export async function getServerBrand(): Promise<ServerBrand> {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const key = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  const out: ServerBrand = { name: (process.env.NEXT_PUBLIC_BRAND_NAME || 'Cafe').slice(0, 40), currency: 'جنيه', locale: 'ar-EG', dir: 'rtl', lang: 'ar', tgLang: 'ar' };
  if (!url || !key) return out;
  try {
    const r = await fetch(url + '/rest/v1/app_settings?key=eq.config&select=value', { headers: { apikey: key, authorization: 'Bearer ' + key }, next: { revalidate: 60 } });
    const v = r.ok ? (await r.json())?.[0]?.value : null;
    if (v) {
      if (typeof v.brand?.name === 'string' && v.brand.name.trim()) out.name = v.brand.name.trim().slice(0, 40);
      if (typeof v.currency === 'string' && v.currency.trim()) out.currency = v.currency.trim().slice(0, 12);
      if (typeof v.locale === 'string' && /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(v.locale)) out.locale = v.locale;
      if (isLang(v.lang)) { out.lang = v.lang; out.tgLang = v.lang; out.dir = v.lang === 'en' ? 'ltr' : 'rtl'; }
      if (isLang(v.tg_lang)) out.tgLang = v.tg_lang;
    }
  } catch {}
  return out;
}
/** Language of Telegram messages (Settings > Telegram message language). Never throws; Arabic if the setting cannot be read. */
export async function fetchTgLang(url: string, key: string): Promise<Lang> {
  try {
    const r = await fetch(url + '/rest/v1/app_settings?key=eq.config&select=value', { headers: { apikey: key, authorization: 'Bearer ' + key } });
    const v = r.ok ? (await r.json())?.[0]?.value : null;
    return isLang(v?.tg_lang) ? v.tg_lang : isLang(v?.lang) ? v.lang : 'ar';
  } catch { return 'ar'; }
}
