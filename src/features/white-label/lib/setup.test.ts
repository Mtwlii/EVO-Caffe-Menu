import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { configValue, envFile, quoteTag, setupSql, validateClient, type ClientFile } from './setup';
const ex: ClientFile = JSON.parse(readFileSync('clients/example-moon-beans.json', 'utf8'));
assert.deepEqual(validateClient(ex), [], 'the shipped example is valid');
// validation catches the usual mistakes
const bad = validateClient({ ...ex, adminEmail: 'nope', tz: 'Mars/Base', locale: '<x>', theme: { primary: 'red' }, rooms: [{ name: 'A', type: 'unknown' }], baseUrl: 'http://x.com', menu: { categories: [{ id: 'a', ar: 'x' }], items: [{ category: 'zzz', name: 'q', prices: [1.5] }] } });
for (const k of ['adminEmail', 'tz', 'locale', 'theme.primary', 'rooms[0]', 'baseUrl', 'menu.items[0]']) assert.ok(bad.some((x) => x.startsWith(k)), 'expected a problem for ' + k + ' in ' + bad.join(' | '));
// config value is sanitised
const cfg = configValue({ ...ex, contact: { ...ex.contact, map: 'javascript:1' }, logoUrl: '//evil.com/a.png' });
assert.equal(cfg.contact.map, ''); assert.equal(cfg.brand.logo_url, ''); assert.equal(cfg.currency, 'ريال'); assert.equal(cfg.locale, 'ar-SA'); assert.equal(cfg.day_start_hour, 5);
// SQL: contains the pieces, escapes quotes, never lets data end the dollar quote
const sql = setupSql({ ...ex, adminEmail: "o'brien@x.example", name: "Joe's $cfg$ Café" });
assert.ok(sql.includes("select public.bootstrap_admin('o''brien@x.example');"));
assert.ok(sql.includes('insert into public.app_settings') && sql.includes('do $rooms$') && sql.includes('do $menu$'));
assert.notEqual(quoteTag('x $cfg$ y'), '$cfg$'); assert.equal(quoteTag('plain'), '$cfg$');
const safeTagSql = setupSql({ ...ex, name: 'A $cfg$ B' }); assert.ok(safeTagSql.includes('$cfg1$'), 'tag changed because the data contains $cfg$');
// rates: every type x 2/4 x vip row exists; missing vip falls back to the base price
const rates = /room_rates \(room_type, controllers, vip, hourly_price\)\n\s+select[^\n]*jsonb_array_elements\(\$cfg\$([\s\S]*?)\$cfg\$::jsonb\)/.exec(sql);
const rows = JSON.parse(rates![1]); assert.equal(rows.length, 8);
assert.deepEqual(rows.find((r: any) => r.type === 'pc' && r.controllers === 4 && r.vip), { type: 'pc', controllers: 4, vip: true, price: 15 });
assert.equal(rows.find((r: any) => r.type === 'ps5' && r.controllers === 4 && r.vip).price, 60);
// no menu / no rooms -> those blocks are skipped
const lean = setupSql({ name: 'Lean Cafe', adminEmail: 'a@b.co' }); assert.ok(!lean.includes('do $menu$') && !lean.includes('do $rooms$'));
assert.ok(!setupSql({ ...ex, rooms: [] }).includes('delete from public.rooms;'), 'no rooms given: never delete the existing ones');
// env: random secret passed in, no token
const env = envFile(ex, 'abc123'); assert.ok(env.includes('TELEGRAM_WEBHOOK_SECRET=abc123') && env.includes('TELEGRAM_BOT_TOKEN=\n') && env.includes('NEXT_PUBLIC_BRAND_NAME=Moon Beans Café'));
console.log('setup ok');
