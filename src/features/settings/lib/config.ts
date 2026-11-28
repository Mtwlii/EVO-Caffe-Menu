import { DEFAULT_CURRENCY, DEFAULT_LOCALE, isLocale } from '@/shared/lib/format';
import { safeImg } from '@/features/brand/lib/contact';
import { mergeContact, type Contact } from '@/features/brand/lib/contact';
import { dirOf, isLang, type Lang } from '@/shared/i18n';
export interface RoomType { id: string; label: string }
export interface AppConfig {
  brand: { name: string; logo_url: string }; dir: 'rtl' | 'ltr'; lang: Lang; tg_lang: Lang; currency: string; locale: string; cover_url: string; contact: Contact; tz: string; day_start_hour: number; expense_cap: number;
  reprice_elapsed: boolean; tiers: { '2': string; '4': string };
  receipt: { subtitle: string; footer: string; extra: string; width: 58 | 80; wa_on?: boolean; wa_thanks?: string; [k: string]: unknown };
  room_types: RoomType[]; shifts: string[]; cashier_perms: Record<string, boolean>; [k: string]: unknown;
}
export const DEFAULT_CONFIG: AppConfig = {
  brand: { name: 'Cafe', logo_url: '' }, cover_url: '', contact: mergeContact(null), dir: 'rtl', lang: 'ar', tg_lang: 'ar', currency: DEFAULT_CURRENCY, locale: DEFAULT_LOCALE, tz: 'Africa/Cairo', day_start_hour: 0, expense_cap: 500, reprice_elapsed: true,
  tiers: { '2': 'فردي', '4': 'زوجي' }, receipt: { subtitle: 'إيصال', footer: 'شكراً لزيارتكم', extra: '', width: 80, wa_on: true, wa_thanks: 'نورتنا، هستناك تنورنا تاني' },
  room_types: [{ id: 'ps4', label: 'PS4' }, { id: 'ps5', label: 'PS5' }], shifts: [], cashier_perms: {},
};
/** Merge a stored value over defaults. Unknown keys (theme, labels, receipt logo...) are kept untouched. */
export function mergeConfig(v: any): AppConfig {
  v = v || {};
  return { ...v,
    brand: { ...DEFAULT_CONFIG.brand, ...v.brand }, lang: isLang(v.lang) ? v.lang : 'ar', tg_lang: isLang(v.tg_lang) ? v.tg_lang : (isLang(v.lang) ? v.lang : 'ar'), dir: dirOf(isLang(v.lang) ? v.lang : 'ar'), currency: v.currency || DEFAULT_CONFIG.currency, locale: isLocale(v.locale) ? v.locale : DEFAULT_CONFIG.locale, cover_url: safeImg(v.cover_url), contact: mergeContact(v.contact), tz: v.tz || DEFAULT_CONFIG.tz,
    day_start_hour: Number(v.day_start_hour) || 0, expense_cap: v.expense_cap != null ? Number(v.expense_cap) : DEFAULT_CONFIG.expense_cap, reprice_elapsed: v.reprice_elapsed !== false,
    tiers: { ...DEFAULT_CONFIG.tiers, ...v.tiers }, receipt: { ...DEFAULT_CONFIG.receipt, ...v.receipt, width: v.receipt && Number(v.receipt.width) === 58 ? 58 : 80 },
    room_types: v.room_types && v.room_types.length ? v.room_types : DEFAULT_CONFIG.room_types, shifts: v.shifts || [], cashier_perms: v.cashier_perms || {} };
}
export const typesToText = (t: RoomType[]) => t.map((x) => x.id + '|' + x.label).join('\n');
export function textToTypes(s: string): RoomType[] {
  return s.split('\n').map((l) => { const p = l.split('|'); return { id: (p[0] || '').trim().toLowerCase(), label: (p[1] || p[0] || '').trim() }; }).filter((x) => /^[a-z0-9_-]{1,20}$/.test(x.id) && x.label);
}
export const textToShifts = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 12);
