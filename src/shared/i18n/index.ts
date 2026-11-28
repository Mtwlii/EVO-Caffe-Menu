// Bilingual (Arabic / English) text layer. The Arabic sentence IS the key: T('حفظ') returns it as is in Arabic and the English
// entry from en/*.ts in English. A missing English entry falls back to the Arabic (and the key-parity test fails, so it cannot ship).
// Three ways to translate, pick by WHO reads the text:
//   T(...)   the person on this device (their own choice, saved on the device). All screens.
//   TV(...)  the venue language (Settings): receipts, reports and anything that is printed or sent as the venue.
//   tl(lang) an explicit language, for server code (Telegram texts use the venue's Telegram language).
// Placeholders: T('اتضاف {0} صنف', n). Language changes reload the page, so module-level constants are always consistent.
import { EN, EN_DATA } from './en';

export type Lang = 'ar' | 'en';
export const LANGS: Lang[] = ['ar', 'en'];
export const DEFAULT_LANG: Lang = 'ar';
export const isLang = (l: unknown): l is Lang => l === 'ar' || l === 'en';
const DEVICE_KEY = 'cafe-lang';        // the person's own choice on this device
const VENUE_KEY = 'cafe-venue-lang';   // last known venue default (so the first paint is right)

const ls = (): Storage | null => { try { return typeof window !== 'undefined' ? window.localStorage : null; } catch { return null; } };
const readKey = (k: string): Lang | null => { try { const v = ls()?.getItem(k); return isLang(v) ? v : null; } catch { return null; } };

let VENUE: Lang = readKey(VENUE_KEY) || DEFAULT_LANG;
let DEVICE: Lang | null = readKey(DEVICE_KEY);

/** Language of this device: the person's choice, else the venue default, else Arabic. */
export const getLang = (): Lang => DEVICE || VENUE;
export const getVenueLang = (): Lang => VENUE;
export const hasDeviceChoice = (): boolean => !!DEVICE;
export const dirOf = (l: Lang): 'rtl' | 'ltr' => (l === 'ar' ? 'rtl' : 'ltr');

/** Called when the venue settings arrive. Returns true if this device's language just changed (caller reloads once). */
export function setVenueLang(l: unknown): boolean {
  const next: Lang = isLang(l) ? l : DEFAULT_LANG;
  const before = getLang();
  VENUE = next; try { ls()?.setItem(VENUE_KEY, next); } catch { /* private mode */ }
  return getLang() !== before;
}
/** The person picks a language on this device (null = follow the venue default again). Reloads so everything redraws in it. */
export function setDeviceLang(l: Lang | null, reload = true) {
  DEVICE = l; try { if (l) ls()?.setItem(DEVICE_KEY, l); else ls()?.removeItem(DEVICE_KEY); } catch { /* private mode */ }
  if (reload && typeof window !== 'undefined') window.location.reload();
}

function fill(s: string, a: (string | number)[]): string { return a.length ? s.replace(/\{(\d+)\}/g, (m, i) => (a[+i] !== undefined ? String(a[+i]) : m)) : s; }
export function translate(lang: Lang, s: string, ...a: (string | number)[]): string {
  return fill(lang === 'en' ? (EN[s] || s) : s, a);
}
export const tl = (lang: Lang) => (s: string, ...a: (string | number)[]) => translate(lang, s, ...a);
export const T = (s: string, ...a: (string | number)[]): string => translate(getLang(), s, ...a);
export const TV = (s: string, ...a: (string | number)[]): string => translate(VENUE, s, ...a);
/** Display of venue-typed data that may equal a known default (shift or tier names). Anything else is shown exactly as stored. */
export const D = (s: string): string => (getLang() === 'en' && EN_DATA[s]) || s;

/** Same as D() but for the venue language: receipts, bills and reports never follow the device language. */
export const DV = (s: string): string => (getVenueLang() === 'en' && EN_DATA[s]) || s;
