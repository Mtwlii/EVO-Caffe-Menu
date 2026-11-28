// "New client in an hour": turns one client JSON file into (1) a setup SQL file to run once in the new Supabase project after migrations 001..037,
// and (2) the env file for the deployment. Pure functions, no I/O, so they are unit-tested. See docs/NEW-CLIENT.md.
import { mergeContact, safeImg } from '@/features/brand/lib/contact';
import { isLocale } from '@/shared/lib/format';

export interface ClientFile {
  name: string; slug?: string; adminEmail: string; currency?: string; locale?: string; /** default language of the venue: receipts, Telegram, a customer's first visit (each person can still switch on their device) */ lang?: 'ar' | 'en'; tgLang?: 'ar' | 'en'; dir?: 'rtl' | 'ltr'; tz?: string; dayStartHour?: number;
  logoUrl?: string; coverUrl?: string; theme?: Record<string, string>; contact?: Record<string, unknown>;
  receipt?: { subtitle?: string; footer?: string; extra?: string; width?: 58 | 80 };
  roomTypes?: { id: string; label: string }[]; tiers?: { '2'?: string; '4'?: string }; shifts?: string[];
  rooms?: { name: string; type: string; vip?: boolean }[];
  /** per room type: price per hour for 2 / 4 controllers and the VIP variants, e.g. { ps5: { "2": 60, "4": 80, "vip2": 90, "vip4": 110 } } */
  rates?: Record<string, { '2'?: number; '4'?: number; vip2?: number; vip4?: number }>;
  menu?: { categories: { id: string; ar: string; en?: string }[]; items: { category: string; name: string; desc?: string; prices: number[]; highlight?: boolean }[] };
  baseUrl?: string; telegramChatId?: string;
}
const HEX = /^#[0-9a-fA-F]{6}$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const TZ_OK = (tz: string) => { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch { return false; } };

/** Returns a list of problems (empty = ok). */
export function validateClient(c: ClientFile): string[] {
  const e: string[] = [];
  if (!c || typeof c !== 'object') return ['file is not an object'];
  if (!c.name || c.name.trim().length < 2 || c.name.length > 40) e.push('name: 2-40 characters');
  if (!EMAIL.test(c.adminEmail || '')) e.push('adminEmail: a real email (the owner will log in with it)');
  if (c.lang && c.lang !== 'ar' && c.lang !== 'en') e.push('lang: "ar" or "en"');
  if (c.tgLang && c.tgLang !== 'ar' && c.tgLang !== 'en') e.push('tgLang: "ar" or "en"');
  if (c.locale && !isLocale(c.locale)) e.push('locale: not a valid locale like ar-SA or en-GB');
  if (c.tz && !TZ_OK(c.tz)) e.push('tz: not an IANA timezone like Asia/Riyadh');
  if (c.dayStartHour != null && !(Number.isInteger(c.dayStartHour) && c.dayStartHour >= 0 && c.dayStartHour <= 12)) e.push('dayStartHour: whole number 0-12');
  if (c.currency && c.currency.length > 12) e.push('currency: up to 12 characters');
  for (const k of ['logoUrl', 'coverUrl'] as const) if (c[k] && !safeImg(c[k])) e.push(k + ': https URL or a /path inside the site');
  for (const [k, v] of Object.entries(c.theme || {})) if (!HEX.test(v)) e.push('theme.' + k + ': hex color like #22d3ee');
  const types = new Set((c.roomTypes || []).map((t) => t.id));
  (c.roomTypes || []).forEach((t) => { if (!/^[a-z0-9_-]{1,20}$/.test(t.id) || !t.label) e.push('roomTypes: id a-z0-9_- (max 20) and a label'); });
  (c.rooms || []).forEach((r, i) => { if (!r.name || !types.has(r.type)) e.push('rooms[' + i + ']: needs a name and a type listed in roomTypes'); });
  Object.keys(c.rates || {}).forEach((t) => { if (!types.has(t)) e.push('rates.' + t + ': type not in roomTypes'); });
  if (c.menu) {
    const cats = new Set(c.menu.categories.map((x) => x.id));
    c.menu.categories.forEach((x) => { if (!/^[a-z0-9_-]{1,30}$/.test(x.id) || !x.ar) e.push('menu.categories: id a-z0-9_- and an Arabic/own-language name'); });
    c.menu.items.forEach((i, k) => { if (!cats.has(i.category) || !i.name || !Array.isArray(i.prices) || !i.prices.length || i.prices.length > 4 || i.prices.some((p) => !Number.isInteger(p) || p < 0)) e.push('menu.items[' + k + ']: known category, a name, 1-4 whole-number prices'); });
  }
  if (c.baseUrl && !/^https:\/\/[^\s/]+$/.test(c.baseUrl)) e.push('baseUrl: https://domain with no path');
  if (c.telegramChatId && !/^-?\d{5,20}$/.test(c.telegramChatId)) e.push('telegramChatId: a number like -1001234567890');
  return e;
}

/** The app_settings.config value (public part). Only keys the app reads. */
export function configValue(c: ClientFile) {
  const en = c.lang === 'en';
  return {
    brand: { name: c.name.trim().slice(0, 40), logo_url: safeImg(c.logoUrl) }, cover_url: safeImg(c.coverUrl), lang: en ? 'en' : 'ar', tg_lang: c.tgLang === 'en' || c.tgLang === 'ar' ? c.tgLang : en ? 'en' : 'ar', dir: en ? 'ltr' : 'rtl',
    currency: (c.currency || (en ? 'EGP' : 'جنيه')).trim().slice(0, 12), locale: isLocale(c.locale) ? c.locale : en ? 'en-GB' : 'ar-EG', tz: c.tz || 'Africa/Cairo', day_start_hour: c.dayStartHour ?? 0,
    ...(c.theme && Object.keys(c.theme).length ? { theme: c.theme } : {}),
    contact: mergeContact(c.contact),
    receipt: { subtitle: c.receipt?.subtitle ?? (en ? 'Receipt' : 'إيصال'), footer: c.receipt?.footer ?? (en ? 'Thank you for visiting' : 'شكراً لزيارتكم'), extra: c.receipt?.extra ?? '', width: c.receipt?.width === 58 ? 58 : 80 },
    room_types: c.roomTypes && c.roomTypes.length ? c.roomTypes : [{ id: 'ps5', label: 'PS5' }], tiers: { '2': c.tiers?.['2'] || (en ? 'Single' : 'فردي'), '4': c.tiers?.['4'] || (en ? 'Double' : 'زوجي') }, shifts: (c.shifts || []).slice(0, 12),
  };
}

/** Dollar-quote tag that does not occur in the body (the body is data, never trusted to end the quoting). */
export function quoteTag(body: string): string { let i = 0, t = 'cfg'; while (body.includes('$' + t + '$')) t = 'cfg' + ++i; return '$' + t + '$'; }
const lit = (v: unknown) => { const body = JSON.stringify(v); const q = quoteTag(body); return q + body + q + '::jsonb'; };
const sqlText = (s: string) => "'" + s.replace(/'/g, "''") + "'";

export function setupSql(c: ClientFile): string {
  const cfg = configValue(c);
  const types = cfg.room_types;
  const rooms = (c.rooms || []).map((r, i) => ({ name: r.name.trim().slice(0, 40), type: r.type, vip: !!r.vip, sort: i + 1, code: String(i + 1) }));
  const rates: { type: string; controllers: number; vip: boolean; price: number }[] = [];
  for (const t of types) {
    const r = c.rates?.[t.id] || {};
    const p2 = Number(r['2'] ?? 0), p4 = Number(r['4'] ?? p2);
    rates.push({ type: t.id, controllers: 2, vip: false, price: p2 }, { type: t.id, controllers: 4, vip: false, price: p4 },
      { type: t.id, controllers: 2, vip: true, price: Number(r.vip2 ?? p2) }, { type: t.id, controllers: 4, vip: true, price: Number(r.vip4 ?? p4) });
  }
  const out: string[] = [
    '-- Setup for ' + c.name.replace(/[\r\n]/g, ' ') + ' (generated by npm run new-client). Run ONCE, in the new project, after migrations 001..037.',
    '-- Safe to re-run: settings merge, admin is upserted, rooms/rates/menu are only written while the project has no sessions / no menu.',
    '',
    '-- 1) the owner (the same email must exist in Authentication > Users)',
    'select public.bootstrap_admin(' + sqlText(c.adminEmail.trim()) + ');',
    '',
    '-- 2) public + admin settings',
    "insert into public.app_settings (key, value) values ('config', " + lit(cfg) + ')',
    'on conflict (key) do update set value = public.app_settings.value || excluded.value, updated_at = now();',
    '',
  ];
  if (rooms.length || c.rates) {
    out.push('-- 3) rooms and hourly rates (replaces the generic default rooms, only while no session exists)', 'do $rooms$ begin', '  if not exists (select 1 from public.room_sessions) then',
      '    delete from public.room_rates;', ...(rooms.length ? ['    delete from public.rooms;',
      '    insert into public.rooms (name, rate_per_hour, sort, room_type, code, active, vip)',
      "    select r->>'name', 0, (r->>'sort')::int, r->>'type', r->>'code', true, (r->>'vip')::boolean from jsonb_array_elements(" + lit(rooms) + ') r;'] : []),
      '    insert into public.room_rates (room_type, controllers, vip, hourly_price)',
      "    select r->>'type', (r->>'controllers')::int, (r->>'vip')::boolean, (r->>'price')::numeric from jsonb_array_elements(" + lit(rates) + ') r;',
      '  end if;', 'end $rooms$;', '');
  }
  if (c.menu) {
    const cats = c.menu.categories.map((x, i) => ({ id: x.id, ar: x.ar, en: x.en || '', sort: i * 10 }));
    const items = c.menu.items.map((x, i) => ({ category: x.category, name: x.name, desc: x.desc || '', prices: x.prices, sort: (i + 1) * 10, hl: !!x.highlight }));
    out.push('-- 4) menu (only while the menu is empty)', 'do $menu$ begin', '  if not exists (select 1 from public.menu_categories) then',
      '    insert into public.menu_categories (id, name_ar, name_en, sort)',
      "    select c->>'id', c->>'ar', c->>'en', (c->>'sort')::int from jsonb_array_elements(" + lit(cats) + ') c;',
      '    insert into public.menu_items (category_id, kind, name, descr, prices, sort, highlight)',
      "    select i->>'category', 'item', i->>'name', i->>'desc', array(select (p)::int from jsonb_array_elements_text(i->'prices') p), (i->>'sort')::int, (i->>'hl')::boolean from jsonb_array_elements(" + lit(items) + ') i;',
      '  end if;', 'end $menu$;', '');
  }
  out.push('-- 5) afterwards: log in as the owner, open the admin Settings tab to adjust anything, add staff in the Staff tab.');
  return out.join('\n') + '\n';
}

export function envFile(c: ClientFile, secret: string): string {
  return [
    '# ' + c.name.replace(/[\r\n]/g, ' ') + ' deployment env (generated). Fill the blanks, then set these on the host. Never commit this file.',
    'NEXT_PUBLIC_SUPABASE_URL=', 'NEXT_PUBLIC_SUPABASE_ANON_KEY=',
    'NEXT_PUBLIC_BRAND_NAME=' + c.name.replace(/[\r\n]/g, ' ').trim().slice(0, 40),
    'TELEGRAM_BOT_TOKEN=', 'TELEGRAM_CHAT_ID=' + (c.telegramChatId || ''), 'TELEGRAM_WEBHOOK_SECRET=' + secret,
    'PUBLIC_BASE_URL=' + (c.baseUrl || ''), 'ORDER_RATE_LIMIT=20', 'ORDER_GLOBAL_LIMIT=120', '',
  ].join('\n');
}
