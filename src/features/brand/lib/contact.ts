// Public contact block + footer texts, stored in app_settings.config.contact (public read, edited in Settings).
// Everything here ends up in a link or in the public page, so values are sanitised on read: only https URLs, digits-only numbers, short texts.
export interface Contact {
  address: string; hours: string; hoursEn: string; phone: string; whatsapp: string; map: string;
  instagram: string; facebook: string; tiktok: string; autoOrder: boolean;
  /** footer lines; empty = hidden */ tagline: string; footer: string;
  /** optional QR image shown in the footer (same-site path or https) */ qr: string;
}
const txt = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n) : '');
export const digitsOnly = (v: unknown, n = 20) => (typeof v === 'string' ? v.replace(/\D/g, '').slice(0, n) : '');
/** https URL, or '' */
export const safeUrl = (v: unknown) => { const s = txt(v, 300); return /^https:\/\/[^\s<>"']+$/.test(s) ? s : ''; };
/** image source: an https URL or a same-site path (/brands/x.png). No protocol-relative (//host), no '..', no data: URLs. */
export const safeImg = (v: unknown) => { const s = txt(v, 300); return /^https:\/\/[^\s<>"']+$/.test(s) || (/^\/(?!\/)[A-Za-z0-9._\-\/]+$/.test(s) && !s.includes('..')) ? s : ''; };
export const EMPTY_CONTACT: Contact = { address: '', hours: '', hoursEn: '', phone: '', whatsapp: '', map: '', instagram: '', facebook: '', tiktok: '', autoOrder: true, tagline: '', footer: '', qr: '' };
export function mergeContact(v: any): Contact {
  v = v && typeof v === 'object' ? v : {};
  return {
    address: txt(v.address, 160), hours: txt(v.hours, 120), hoursEn: txt(v.hoursEn, 120), phone: digitsOnly(v.phone), whatsapp: digitsOnly(v.whatsapp),
    map: safeUrl(v.map), instagram: safeUrl(v.instagram), facebook: safeUrl(v.facebook), tiktok: safeUrl(v.tiktok), autoOrder: v.autoOrder !== false,
    tagline: txt(v.tagline, 80), footer: txt(v.footer, 120), qr: safeImg(v.qr),
  };
}
