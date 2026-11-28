// One place for the currency word and the display locale (digits, dates). Set once from app_settings (admin: AdminShell, public pages: brand sync);
// every screen and receipt reads them here, so nothing hard-codes a currency or 'ar-EG'. Defaults match the original Egyptian deployment.
import { getLang, getVenueLang, type Lang } from '@/shared/i18n';
let CUR = 'جنيه';
let LOC = 'ar-EG';
export const DEFAULT_CURRENCY = 'جنيه';
export const DEFAULT_LOCALE = 'ar-EG';
/** The currency word, e.g. "جنيه" or "SAR". */
const CUR_EN: Record<string, string> = { 'جنيه': 'EGP', 'ج.م': 'EGP', 'ريال': 'SAR', 'درهم': 'AED', 'دينار': 'Dinar' };
/** In English the Arabic currency words read as their codes (EGP, SAR...); any other value is shown as typed. */
const curIn = (l: Lang): string => (l === 'en' && CUR_EN[CUR]) || CUR;
export const currency = (): string => curIn(getLang());
/** Same, in the VENUE language: what receipts and printed reports use, whatever language the cashier's screen is in. */
export const currencyV = (): string => curIn(getVenueLang());
const locIn = (l: Lang): string => { const ar = LOC.startsWith('ar'); return l === 'en' ? (ar ? 'en-GB' : LOC) : (ar ? LOC : 'ar-EG-u-nu-latn'); };
export const localeV = (): string => locIn(getVenueLang());
/** Digits/dates follow the venue setting, but an English screen never gets Arabic-Indic digits and an Arabic screen never gets an English locale. */
export const locale = (): string => locIn(getLang());
export function setCurrency(c: unknown) { const v = typeof c === 'string' ? c.trim().slice(0, 12) : ''; CUR = v || DEFAULT_CURRENCY; }
/** Accepts a BCP-47 tag the runtime knows; anything else falls back to the default. */
export function isLocale(l: unknown): l is string { try { return typeof l === 'string' && /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(l) && Intl.DateTimeFormat.supportedLocalesOf([l]).length > 0; } catch { return false; } }
export function setLocale(l: unknown) { LOC = isLocale(l) ? l : DEFAULT_LOCALE; }
/** "120 جنيه" */
export const money = (n: number | string): string => n + ' ' + currency();
export const fmtDate = (d: Date | string | number, o?: Intl.DateTimeFormatOptions) => new Date(d).toLocaleDateString(locale(), o);
export const fmtTime = (d: Date | string | number, o: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' }) => new Date(d).toLocaleTimeString(locale(), o);
export const fmtDateTime = (d: Date | string | number, o?: Intl.DateTimeFormatOptions) => new Date(d).toLocaleString(locale(), o);
