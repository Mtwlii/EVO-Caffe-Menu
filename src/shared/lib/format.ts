// One place for the currency word and the display locale (digits, dates). Set once from app_settings (admin: AdminShell, public pages: brand sync);
// every screen and receipt reads them here, so nothing hard-codes a currency or 'ar-EG'. Defaults match the original Egyptian deployment.
let CUR = 'جنيه';
let LOC = 'ar-EG';
export const DEFAULT_CURRENCY = 'جنيه';
export const DEFAULT_LOCALE = 'ar-EG';
/** The currency word, e.g. "جنيه" or "SAR". */
export const currency = (): string => CUR;
export const locale = (): string => LOC;
export function setCurrency(c: unknown) { const v = typeof c === 'string' ? c.trim().slice(0, 12) : ''; CUR = v || DEFAULT_CURRENCY; }
/** Accepts a BCP-47 tag the runtime knows; anything else falls back to the default. */
export function isLocale(l: unknown): l is string { try { return typeof l === 'string' && /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(l) && Intl.DateTimeFormat.supportedLocalesOf([l]).length > 0; } catch { return false; } }
export function setLocale(l: unknown) { LOC = isLocale(l) ? l : DEFAULT_LOCALE; }
/** "120 جنيه" */
export const money = (n: number | string): string => n + ' ' + CUR;
export const fmtDate = (d: Date | string | number, o?: Intl.DateTimeFormatOptions) => new Date(d).toLocaleDateString(LOC, o);
export const fmtTime = (d: Date | string | number, o: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' }) => new Date(d).toLocaleTimeString(LOC, o);
export const fmtDateTime = (d: Date | string | number, o?: Intl.DateTimeFormatOptions) => new Date(d).toLocaleString(LOC, o);
