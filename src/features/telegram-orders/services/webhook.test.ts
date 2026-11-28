import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handleTelegramUpdate } from './webhook';

const ID = '3f1c9a52-6a4e-4d7b-9a51-1f2e3d4c5b6a', KEY = 'a1b2c3d4e5f60718293a4b5c6d7e8f90', SECRET = 's3cret';
const ENV = { TELEGRAM_BOT_TOKEN: '123:abc', TELEGRAM_WEBHOOK_SECRET: SECRET, TELEGRAM_CHAT_ID: '-1001', NEXT_PUBLIC_SUPABASE_URL: 'https://test.supabase.co', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon' };

function setup(rpcAnswer: unknown, cfgAnswer: unknown = []) {
  const saved = { ...process.env };
  Object.assign(process.env, ENV);
  const calls: { url: string; body: any }[] = [];
  const orig = globalThis.fetch;
  globalThis.fetch = (async (url: any, init?: any) => {
    calls.push({ url: String(url), body: init && init.body ? JSON.parse(String(init.body)) : null });
    if (/app_settings/.test(String(url))) return new Response(JSON.stringify(cfgAnswer), { status: 200 });
    return new Response(JSON.stringify(rpcAnswer), { status: 200 });
  }) as typeof fetch;
  return { get calls() { return calls.filter((c) => !/app_settings/.test(c.url)); }, all: calls, restore: () => { globalThis.fetch = orig; process.env = saved; } };
}

const update = (data: string) => JSON.stringify({ update_id: 7, callback_query: { id: 'cb1', data, from: { id: 9 }, message: { message_id: 42, chat: { id: -1001 }, text: '🧾 طلب جديد من EVO\n\nالإجمالي: 120 جنيه', reply_markup: { inline_keyboard: [[{ text: 'جاهز ✅', callback_data: 'x' }]] } } } });
const post = (body: string, headers: Record<string, string> = { 'x-telegram-bot-api-secret-token': SECRET }) =>
  handleTelegramUpdate(new Request('http://localhost/api/telegram', { method: 'POST', headers, body }));

test('a simulated ready tap sets the status, answers the tap and edits the group message', async () => {
  const s = setup(true);
  try {
    const r = await post(update('s:' + ID + ':' + KEY + ':r'));
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { ok: true, status: 'ready' });
    assert.equal(s.calls.length, 3);
    assert.match(s.calls[0].url, /\/rest\/v1\/rpc\/set_order_status$/);
    assert.deepEqual(s.calls[0].body, { p_id: ID, p_edit_key: KEY, p_status: 'ready' });
    assert.match(s.calls[1].url, /\/bot123:abc\/answerCallbackQuery$/);
    assert.equal(s.calls[1].body.text, 'الحالة: جاهز ✅');
    assert.equal(s.calls[1].body.show_alert, false);
    assert.match(s.calls[2].url, /\/bot123:abc\/editMessageText$/);
    assert.equal(s.calls[2].body.chat_id, -1001);
    assert.equal(s.calls[2].body.message_id, 42);
    assert.match(s.calls[2].body.text, /الإجمالي: 120 جنيه\n\nالحالة: جاهز ✅$/);
    assert.deepEqual(s.calls[2].body.reply_markup, { inline_keyboard: [[{ text: 'جاهز ✅', callback_data: 'x' }]] });
  } finally { s.restore(); }
});

test('a second tap replaces the status line instead of stacking it', async () => {
  const s = setup(true);
  try {
    const body = JSON.stringify({ callback_query: { id: 'cb2', data: 's:' + ID + ':' + KEY + ':p', message: { message_id: 43, chat: { id: -1001 }, text: 'طلب\n\nالحالة: مقبول' } } });
    await post(body);
    const edit = s.calls.find((c) => c.url.includes('editMessageText'));
    assert.ok(edit);
    assert.equal(edit.body.text, 'طلب\n\nالحالة: بيتحضّر 👨‍🍳');
  } finally { s.restore(); }
});

test('an unknown order is answered with an alert and the message is left alone', async () => {
  const s = setup(false);
  try {
    const r = await post(update('s:' + ID + ':' + KEY + ':a'));
    assert.equal(r.status, 200);
    assert.equal((await r.json()).status, 'unknown');
    assert.equal(s.calls.filter((c) => c.url.includes('editMessageText')).length, 0);
    const answer = s.calls.find((c) => c.url.includes('answerCallbackQuery'));
    assert.ok(answer);
    assert.equal(answer.body.show_alert, true);
    assert.equal(answer.body.text, 'الطلب ده مش متعرف عليه');
  } finally { s.restore(); }
});

test('a wrong or missing secret is refused before anything is called', async () => {
  const s = setup(true);
  try {
    assert.equal((await post(update('s:' + ID + ':' + KEY + ':r'), {})).status, 401);
    assert.equal((await post(update('s:' + ID + ':' + KEY + ':r'), { 'x-telegram-bot-api-secret-token': 'nope' })).status, 401);
    assert.equal(s.calls.length, 0);
  } finally { s.restore(); }
});

test('other updates and junk bodies are acknowledged without side effects', async () => {
  const s = setup(true);
  try {
    assert.equal((await post(JSON.stringify({ update_id: 1, message: { text: 'hello' } }))).status, 200);
    assert.equal((await post('not json')).status, 200);
    assert.equal((await post(update('random'))).status, 200);
    assert.equal(s.calls.length, 0);
  } finally { s.restore(); }
});

test('no webhook secret configured: refused, nothing is called', async () => {
  const s = setup(true);
  try {
    delete process.env.TELEGRAM_WEBHOOK_SECRET;
    const r = await post(update('s:' + ID + ':' + KEY + ':r'), {});
    assert.equal(r.status, 503); assert.equal(s.calls.length, 0);
  } finally { s.restore(); }
});

test('a tap from a message in another chat sets the status but never edits that chat', async () => {
  const s = setup(true);
  try {
    const body = JSON.stringify({ callback_query: { id: 'cb9', data: 's:' + ID + ':' + KEY + ':r', message: { message_id: 5, chat: { id: -999 }, text: 'x' } } });
    await post(body);
    assert.ok(!s.calls.some((c) => c.url.includes('editMessageText')));
  } finally { s.restore(); }
});

test('a wrong secret of the same length is refused', async () => {
  const s = setup(true);
  try { const r = await post(update('s:' + ID + ':' + KEY + ':r'), { 'x-telegram-bot-api-secret-token': 's3cres' }); assert.equal(r.status, 401); assert.equal(s.calls.length, 0); } finally { s.restore(); }
});

test('the Telegram language setting decides the status text (English) and Arabic stays the default', async () => {
  const s = setup(true, [{ value: { lang: 'ar', tg_lang: 'en' } }]);
  try {
    const r = await post(update('s:' + ID + ':' + KEY + ':r'));
    assert.equal(r.status, 200);
    assert.equal(s.calls[1].body.text, 'Status: Ready ✅');
    assert.match(s.calls[2].body.text, /الإجمالي: 120 جنيه\n\nStatus: Ready ✅$/);
  } finally { s.restore(); }
});
