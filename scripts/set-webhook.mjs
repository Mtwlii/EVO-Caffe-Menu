#!/usr/bin/env node
// Registers the Telegram webhook for the bot in TELEGRAM_BOT_TOKEN. Nothing is hard-coded.
//   node scripts/set-webhook.mjs https://<deployment>            # set the webhook
//   node scripts/set-webhook.mjs https://<deployment> --info     # what Telegram has now
//   node scripts/set-webhook.mjs --delete                        # remove it
// Env: TELEGRAM_BOT_TOKEN (required), TELEGRAM_WEBHOOK_SECRET (recommended: Telegram then sends it
// in the X-Telegram-Bot-Api-Secret-Token header and /api/telegram rejects anything else).
// PUBLIC_BASE_URL can replace the URL argument (handy on a host panel).
const args = process.argv.slice(2);
const flag = args.find((a) => a.startsWith('--')) || '';
const token = process.env.TELEGRAM_BOT_TOKEN || '';
if (!token) { console.error('TELEGRAM_BOT_TOKEN is not set'); process.exit(1); }
const base = (args.find((a) => !a.startsWith('--')) || process.env.PUBLIC_BASE_URL || '').replace(/\/+$/, '');
const call = async (method, body) => {
  const r = await fetch('https://api.telegram.org/bot' + token + '/' + method, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : undefined);
  const j = await r.json().catch(() => ({}));
  if (!j.ok) { console.error(method + ' failed:', j.description || r.status); process.exit(1); }
  return j.result;
};
if (flag === '--info') {
  console.log(JSON.stringify(await call('getWebhookInfo'), null, 2));
} else if (flag === '--delete') {
  console.log(await call('deleteWebhook', { drop_pending_updates: false }) ? 'webhook deleted' : 'nothing to delete');
} else {
  if (!/^https:\/\//.test(base)) { console.error('usage: node scripts/set-webhook.mjs https://<deployment> [--info|--delete]  (https only)'); process.exit(1); }
  const url = base + '/api/telegram';
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET || '';
  if (secret.length < 16) { console.error('Set TELEGRAM_WEBHOOK_SECRET to a random string of at least 16 characters (the route refuses taps without it).'); process.exit(1); }
  await call('setWebhook', { url, allowed_updates: ['callback_query'], secret_token: secret });
  console.log('webhook set to ' + url + ' with a secret token');
  console.log(JSON.stringify(await call('getWebhookInfo'), null, 2));
}
