import { DEFAULT_CURRENCY, DEFAULT_LOCALE, isLocale } from '@/shared/lib/format';
import { dirOf, isLang, type Lang } from '@/shared/i18n';
import { mergeContact, safeImg, type Contact } from './contact';
/** What the PUBLIC pages (menu, order tracking) need from app_settings.config. Everything else stays admin-only in the UI. */
export interface Brand { name: string; logo_url: string; cover_url: string; currency: string; locale: string; lang: Lang; dir: 'rtl' | 'ltr'; contact: Contact; theme?: Record<string, string> }
export const DEFAULT_BRAND: Brand = { name: 'Cafe', logo_url: '', cover_url: '', currency: DEFAULT_CURRENCY, locale: DEFAULT_LOCALE, lang: 'ar', dir: 'rtl', contact: mergeContact(null) };
export function brandFromConfig(v: any): Brand {
  v = v && typeof v === 'object' ? v : {};
  const name = typeof v.brand?.name === 'string' ? v.brand.name.trim().slice(0, 40) : '';
  return { name: name || DEFAULT_BRAND.name, logo_url: safeImg(v.brand?.logo_url), cover_url: safeImg(v.cover_url), currency: typeof v.currency === 'string' && v.currency.trim() ? v.currency.trim().slice(0, 12) : DEFAULT_CURRENCY,
    locale: isLocale(v.locale) ? v.locale : DEFAULT_LOCALE, lang: isLang(v.lang) ? v.lang : 'ar', dir: dirOf(isLang(v.lang) ? v.lang : 'ar'), contact: mergeContact(v.contact), theme: v.theme && typeof v.theme === 'object' ? v.theme : undefined };
}
// tiny external store so pure helpers (order text, WhatsApp link) and React share one value
let current: Brand = DEFAULT_BRAND; const subs = new Set<() => void>();
export const getBrand = (): Brand => current;
export const subscribeBrand = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export function setBrand(b: Brand) { current = b; subs.forEach((f) => f()); }
