import { parseStatusCallback, statusLine, withStatusLine } from '../lib/callback';

/** Plain JSON response (no next/server import, so this module is unit-testable). */
const reply = (body: unknown = { ok: true }, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/**
 * Telegram webhook (port of live api/telegram.js). Staff tap مقبول / بيتحضّر / جاهز under an order
 * message in the group; this sets the order status through the key-gated set_order_status RPC,
 * answers the tap and rewrites the group message with the new status line.
 * Anything Telegram may retry is answered 200, so a bad tap never loops.
 */
export async function handleTelegramUpdate(req: Request): Promise<Response> {
  if (req.method !== 'POST') return reply({ ok: false, error: 'method' }, 405);
  const token = process.env.TELEGRAM_BOT_TOKEN || '';
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET || '';
  if (secret && (req.headers.get('x-telegram-bot-api-secret-token') || '') !== secret) return reply({ ok: false, error: 'secret' }, 401);
  if (!token) return reply(); // not configured: ack so Telegram stops retrying

  const raw = await req.text();
  if (raw.length > 32000) return reply();
  let u: any; try { u = JSON.parse(raw); } catch { return reply(); }
  const cq = u && u.callback_query;
  const cb = cq && parseStatusCallback(cq.data);
  if (!cb) return reply();

  const SUPA_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const SUPA_KEY = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  if (!SUPA_URL || !SUPA_KEY) return reply();

  const tg = (method: string, payload: unknown) =>
    fetch('https://api.telegram.org/bot' + token + '/' + method, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) }).catch(() => null);

  let done = false;
  try {
    const r = await fetch(SUPA_URL + '/rest/v1/rpc/set_order_status', {
      method: 'POST',
      headers: { apikey: SUPA_KEY, authorization: 'Bearer ' + SUPA_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ p_id: cb.id, p_edit_key: cb.key, p_status: cb.status }),
    });
    done = r.ok && (await r.json().catch(() => false)) === true;
  } catch { done = false; }

  await tg('answerCallbackQuery', { callback_query_id: cq.id, text: done ? statusLine(cb.status) : 'الطلب ده مش متعرف عليه', show_alert: !done });
  if (done && cq.message) {
    await tg('editMessageText', {
      chat_id: cq.message.chat && cq.message.chat.id,
      message_id: cq.message.message_id,
      text: withStatusLine(String(cq.message.text || ''), cb.status),
      reply_markup: cq.message.reply_markup,
    });
  }
  return reply({ ok: true, status: done ? cb.status : 'unknown' });
}
