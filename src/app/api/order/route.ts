import { translate, isLang, type Lang } from '@/shared/i18n';
import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { cleanOrder, clientKey, createLimiter, MAX_BODY, s } from '@/features/telegram-orders';
import { DEFAULT_CURRENCY } from '@/shared/lib/format';

// Port of live api/order.js. M7 adds: an order for a table or a room opens it when it is free
// and lands on its bill automatically (migration 021). Env only, no hard-coded project: if the
// Supabase env is missing the order still goes to Telegram untracked.
const limiter = createLimiter({ max: Number(process.env.ORDER_RATE_LIMIT || 20), globalMax: Number(process.env.ORDER_GLOBAL_LIMIT || 120) }); // best-effort, per instance
const fail = (code: number, error: string) => NextResponse.json({ ok: false, error }, { status: code });

export async function POST(req: Request) {
  const token = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return fail(503, 'not configured');
  const host = req.headers.get('host') || '', origin = req.headers.get('origin') || '';
  if (origin && origin.replace(/^https?:\/\//, '') !== host) return fail(403, 'origin');

  // JSON only: a cross-site <form> cannot send this content type, and a cross-site fetch needs a CORS preflight we never answer
  if (!(req.headers.get('content-type') || '').toLowerCase().startsWith('application/json')) return fail(415, 'type');
  if (!limiter.take(clientKey(req.headers.get('x-forwarded-for')))) return fail(429, 'rate');

  const raw = await req.text();
  if (raw.length > MAX_BODY) return fail(413, 'size');
  let b: any; try { b = JSON.parse(raw); } catch { return fail(400, 'json'); }
  if (b && b.hp) return NextResponse.json({ ok: true }); // honeypot
  if (typeof cleanOrder(b) === 'string') return fail(400, cleanOrder(b) as string);

  const SUPA_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const SUPA_KEY = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  const rpc = (name: string, body: unknown) => fetch(SUPA_URL + '/rest/v1/rpc/' + name, { method: 'POST', headers: { apikey: SUPA_KEY, authorization: 'Bearer ' + SUPA_KEY, 'content-type': 'application/json' }, body: JSON.stringify(body) });

  let brandName = 'Cafe', cur = DEFAULT_CURRENCY, lang: Lang = 'ar';
  if (SUPA_URL && SUPA_KEY) {
    try {
      const cr = await fetch(SUPA_URL + '/rest/v1/app_settings?key=eq.config&select=value', { headers: { apikey: SUPA_KEY, authorization: 'Bearer ' + SUPA_KEY } });
      const cj = cr.ok ? await cr.json() : [];
      if (cj[0]?.value) { brandName = s(cj[0].value.brand?.name, 40) || brandName; cur = s(cj[0].value.currency, 12) || cur; const v = cj[0].value; lang = isLang(v.tg_lang) ? v.tg_lang : isLang(v.lang) ? v.lang : 'ar'; }
    } catch {}
  }

  const o = cleanOrder(b, lang) as Exclude<ReturnType<typeof cleanOrder>, string>; // built again now that the Telegram language is known
  const place = o.type === 'غرفة' ? translate(lang, 'غرفة') : translate(lang, 'طاولة');
  let tracked = false;
  if (o.id && SUPA_URL && SUPA_KEY) {
    try {
      const r = await rpc('create_order', { p_id: o.id, p_edit_key: o.key, p_summary: { type: o.type, num: o.num, who: o.who, note: o.note, total: o.total, items: o.items } });
      tracked = r.ok;
    } catch {}
  }

  // Auto-open + attach: table 1..15 ticket, or the room session (opened with 2 controllers when free).
  let placed = '';
  if (SUPA_URL && SUPA_KEY) {
    try { // secret derived from the bot token, same scheme as live (server only)
      const secret = createHash('sha256').update('room-attach|' + token).digest('hex');
      const items = o.items.map((x) => ({ name: x.name, price: x.price, qty: x.qty }));
      const room = o.type === 'غرفة';
      const r = await rpc(room ? 'attach_order_to_room' : 'attach_order_to_table',
        room ? { p_code: o.num, p_order_id: o.id, p_secret: secret, p_items: items }
             : { p_num: o.num, p_order_id: o.id, p_secret: secret, p_items: items });
      const j: any = r.ok ? await r.json().catch(() => null) : null;
      if (j?.attached) placed = room
        ? translate(lang, '✅ اتضاف على غرفة ') + o.num + (j.opened ? translate(lang, ' (الجلسة اتفتحت)') : '')
        : translate(lang, '✅ اتضاف على ترابيزة ') + o.num + (j.opened ? translate(lang, ' (اتفتحت)') : '');
    } catch {}
  }

  const text = [translate(lang, '🧾 طلب جديد من ') + brandName, translate(lang, '{0} رقم: {1}', place, o.num)];
  if (o.who) text.push(translate(lang, 'الاسم: {0}', o.who));
  text.push('', o.lines.join('\n'), '', translate(lang, 'الإجمالي: {0} {1}', o.total, cur));
  if (o.note) text.push(translate(lang, 'ملاحظات: {0}', o.note));
  if (placed) text.push('', placed);

  const msg: Record<string, unknown> = { chat_id: chat, text: text.join('\n') };
  if (tracked) msg.reply_markup = { inline_keyboard: [[
    { text: translate(lang, 'مقبول'), callback_data: `s:${o.id}:${o.key}:a` }, { text: translate(lang, 'بيتحضّر'), callback_data: `s:${o.id}:${o.key}:p` }, { text: translate(lang, 'جاهز ✅'), callback_data: `s:${o.id}:${o.key}:r` }]] };
  const post = (id: unknown) => fetch('https://api.telegram.org/bot' + token + '/sendMessage', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...msg, chat_id: id }) });
  try {
    let r = await post(chat); let j: any = await r.json().catch(() => ({}));
    const moved = j?.parameters?.migrate_to_chat_id;
    if (!r.ok && moved) { r = await post(moved); j = await r.json().catch(() => ({})); }
    if (!r.ok) return NextResponse.json({ ok: false, error: 'telegram', code: r.status, detail: s(j.description, 80) }, { status: 502 });
    return NextResponse.json({ ok: true, tracked, id: tracked ? o.id : null, placed: !!placed });
  } catch (e: any) { return NextResponse.json({ ok: false, error: 'network', detail: s(e?.message, 80) }, { status: 502 }); }
}
