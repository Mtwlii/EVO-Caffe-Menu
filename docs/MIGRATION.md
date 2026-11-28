# Migration guide: moving off Supabase and Vercel

Keep this file updated at every milestone. Test phase: everything on a TEST Supabase project (new account) and Vercel preview. Production later: Hostinger (Node host) and possibly a different database. Facts below come from the live repo's `db/` migrations (copied to `supabase/migrations/`, 001..017) and `api/*.js`; "Status" marks what is built in this copy yet.

## 1. Summary of Supabase dependencies
| Area | How it is used | Replacement when leaving Supabase |
|---|---|---|
| Postgres | All data, plus business logic in SQL functions (RPC) | Any Postgres 15+ (Hostinger VPS, Neon, RDS). Migrations run as-is except auth.* parts |
| Auth | Email+password via `auth.users`; staff logins created by SQL (writes `auth.users`, `auth.identities`; deletes `auth.sessions`, `auth.refresh_tokens`; ban via `banned_until`) | Own auth (e.g. Auth.js/Lucia) with a `users` table. Rewrite the staff-management functions (006, 007) and every use of `auth.jwt()` |
| RLS | Policies use `auth.jwt()->>'email'`, helpers `is_admin()`, `is_staff()`, `staff_can(p)` | Keep policies if hosted Postgres still gets a JWT claim (PostgREST/Supabase self-host), or move checks into server code and drop RLS |
| API | supabase-js from browser (anon key + user JWT) and from server routes | Replace with server actions/route handlers using a pg client (e.g. `pg`, Drizzle). Browser must no longer talk to the DB directly |
| Storage | None in the live schema (no buckets). Menu photos are static files in `assets/photos` | Nothing to migrate. If buckets are added later, list them here |
| Realtime | Not required by the schema | n/a (check admin orders board when built) |

## 2. Schema (tables, from migrations)
menu_overrides, menu_items, menu_costs, orders, rooms, room_rates, room_sessions, room_session_segments, session_items, session_audit, shifts, sales, sale_items, expenses, advances, staff_emails, settings, settings_audit, ops_audit, stock_items, stock_moves, stock_counts, recipes, table_tabs, table_tab_items (names from `create table` in 001-022; verify against the files when applying). app_secrets holds the order-attach secret hash and is intentionally never granted to any API role.
Key SQL functions (business logic lives here): start_room_session, close_room_session, switch_session_controllers, resume_session, set_session_vip, void_session_item, session_accrual, shift_totals, shift_stock_json, close_shift, set_order_status, stock_move, stock_item_save, stock_count, stock_bulk, open_table_tab, add_table_item, void_table_item, close_table_tab, attach_order_to_table, attach_order_to_room, create_sale, trg_stock_sale (trigger), set_cashier_perms, staff_can, is_staff, is_admin.
Apply order: 001 to 022 in numeric order. Files 006, 007, 013 and parts of 009 touch `auth.*`: they are the Supabase-specific part.

**Grants (019)**: on a project where "auto-grant API access" is off, the tables created before 019 answered 403 to the REST API even with the right RLS policy (the Rooms tab hung). 019 grants SELECT to authenticated on rooms, room_sessions, room_session_segments, room_rates, session_items, session_audit, shifts, orders, staff_emails, insert/update on rooms and room_rates, and SELECT on menu_overrides to anon. On a fresh database (Hostinger/self-hosted Postgres with PostgREST) run it too, or the API returns 403. app_secrets stays ungranted: only the SECURITY DEFINER functions read it.

## 3. New in this copy (not in live yet)
- Tables with optional customer name, printed on receipt when present (`018_tables.sql`); dynamic list since `024_dynamic_tables.sql` (seed 1..15).
- Staff add-order picker with search. UI only, no schema change.
- 9 PS rooms (`020_rooms_nine.sql`) and a price row for every room type x tier x VIP (40 for 2 controllers, 60 for 4 as the fallback).
- Table tickets (`021_table_tabs.sql`): table_tabs + table_tab_items, one open ticket per table. A customer menu order for a table opens it and lands on it; a room order opens the room session (2 controllers) and lands on it. Both controlled by `app_settings.value.auto_open_from_orders` (default true). Both check the server secret in `app_secrets` name `room_attach` (double sha256 of 'room-attach|' + bot token); a new database needs that row (recipe in the header of `021_table_tabs.sql`). Closing a ticket calls create_sale, so it shows up in sales/reports like any table sale.
- Bulk stock entry (`022_stock_bulk.sql`, `stock_bulk`): opening balance ("set") or more stock ("add"), creates missing items, one stock move per line.
- WhatsApp bill: client only (`features/receipts/lib/wa.ts`), a wa.me link with the bill text. No API, no storage, no server change.
- Pending controller count (`023_room_controllers_pending.sql`): an order-opened room starts on 2 controllers and `pending_controllers = true`; `confirm_session_controllers(session, 2|4)` reprices the running segment from its start and clears the flag. Staff-started rooms are unaffected.

## 4. Environment variables
| Var | Used by | Notes |
|---|---|---|
| NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY | browser + server | Live code names them SUPABASE_URL / SUPABASE_ANON_KEY. Test project only |
| SUPABASE_SERVICE_ROLE_KEY | server only | Never expose to browser |
| TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID | order route, webhook | TEST bot and group here. The webhook only edits messages of this chat id |
| ORDER_RATE_LIMIT, ORDER_GLOBAL_LIMIT | /api/order | orders per minute per client address / in total (defaults 20 / 120) |
| TELEGRAM_WEBHOOK_SECRET | /api/telegram, scripts/set-webhook.mjs | REQUIRED, random 16+ chars; Telegram echoes it in the secret-token header. Unset = /api/telegram answers 503 (fails closed) |
| PUBLIC_BASE_URL | scripts/set-webhook.mjs | https base used when no URL argument is given |
| BACKUP_EMAIL, BACKUP_PASSWORD | backup script | Live `scripts/backup.js` logs in as a user. Use a dedicated backup user |
Secrets go in the host panel or vault, never in the repo.

## 5. Telegram webhook
Live: `api/order.js` sends new orders to the group; `api/telegram.js` is the webhook (status buttons, calls `set_order_status` with an edit key).

In this copy:
- `src/app/api/order/route.ts` (POST, order goes to the group, attaches table/room orders).
- `src/app/api/telegram/route.ts` (POST only): Telegram calls it when staff tap مقبول / بيتحضّر / جاهز. It checks `X-Telegram-Bot-Api-Secret-Token` against `TELEGRAM_WEBHOOK_SECRET`, parses `s:<order id>:<edit key>:<a|p|r>`, calls `set_order_status` (anon key, key-gated in SQL), then `answerCallbackQuery` and `editMessageText` with the new "الحالة: ..." line. Logic lives in `src/features/telegram-orders/services/webhook.ts` (pure parsing in `lib/callback.ts`), so the route stays thin and the behaviour is unit tested.
- `scripts/set-webhook.mjs` (`npm run webhook`): `npm run webhook https://<deployment>` registers `<deployment>/api/telegram` with `secret_token` = `TELEGRAM_WEBHOOK_SECRET` and `allowed_updates` callback_query only; `--info` prints `getWebhookInfo`; `--delete` removes it. Nothing is hard-coded: the token comes from the env.

Moving hosts: deploy, run `npm run webhook https://<new deployment>`, tap a button once to confirm. Do this only for the TEST bot until production cutover. At cutover: switch the live bot's webhook last, after the new site works, and keep the old URL ready to switch back (`--info` first to note the current URL).

## 6. Backups
Live: `scripts/backup.js` (JSON export via API) and `scripts/restore-sql.js`. Production on a self-managed Postgres: use `pg_dump` on a cron (daily) plus offsite copy. Do not use Vercel cron. Restore test before cutover.

## 7. Hosting steps (Vercel to Hostinger)
See README "Hosting portability". Short: Node 20+, `npm ci && npm run build`, run `node .next/standalone/server.js`, copy `public/` and `.next/static/`, set env vars, HTTPS, set webhook, point domain. Needs a Node.js capable Hostinger plan.

## 8. Cutover checklist (production)
Rule: live stays untouched and working until the new site passes the smoke test. Nothing below is done by the build agent; each step is a person's decision. Revert point of the live repo: commit `1b94218` in Mtwlii/EVO-Caffe-Menu (live deploy + live Supabase + live bot stay as they are).

**A. New Supabase project (production)**
1. Create the project. Region near Cairo (Frankfurt is the closest). Note URL and the *publishable* (anon) key. The service_role key is never put in any env var of this app.
2. Auth settings: **disable "Allow new users to sign up"** (staff are created by the admin with `staff_create`), disable anonymous sign-ins, keep email confirmations as is (staff emails are fake `@staff.evo.invalid`), set a password minimum of 8+ and turn on leaked-password protection if the plan has it, keep the default Auth rate limits.
3. Data API: only the `public` schema exposed. Do not add other schemas.
4. Apply migrations **in numeric order 001 → 037** (SQL editor, one file at a time, stop at the first error; every file is safe to re-run). 006/007 touch `auth.*`. Since M23 no admin email is hard-coded: create the owner in Authentication > Users, then run once `select public.bootstrap_admin('owner@example.com');` (EVO: `supabase/seed/evo_admin.sql`). Then load the client's settings: a new client runs the file generated by `npm run new-client` (docs/NEW-CLIENT.md); EVO runs `supabase/seed/evo_config.sql` (+ `evo_menu.sql` for an empty menu).
5. Re-run the function-grant block at the end of `034_security_hardening.sql` after any later migration that adds functions.
6. Seed the order-attach secret from the PRODUCTION bot token (recipe in the header of `021_table_tabs.sql`, double sha256 of `room-attach|<token>`). Missing or made from another token = every customer order silently returns `placed:false` and never reaches a table/room.
7. Check: `select tablename from pg_tables where schemaname='public' and not rowsecurity;` returns no rows.

**B. Data from live**
1. Freeze changes in live (tell staff), run live `scripts/backup.js` (export_all) and keep the file.
2. On the EMPTY new database: `node scripts/restore-sql.js evo-backup-YYYY-MM-DD.json > restore.sql`, rehearse first in a scratch schema (see the header of that script), then run it. It restores in foreign-key order and advances the id sequences. Live exports do not contain the newer tables (tables, other income, codes): that is expected.
3. Verify counts and shift totals against live (sessions, sales, expenses per day for the last 30 days).
4. Staff accounts: create each with `staff_create` and give out new passwords (live password hashes are not imported).

**C. Hosting (Hostinger Node.js or any Node 20+ host)**
1. `npm ci && npm run build` with the production `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` set at BUILD time (they are baked into the browser bundle and into the CSP `connect-src`). Run `node .next/standalone/server.js` (copy `public/` and `.next/static/` next to it). HTTPS on, behind the host proxy.
2. Server env (panel, never in git): TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, TELEGRAM_WEBHOOK_SECRET (16+ random chars), ORDER_RATE_LIMIT, ORDER_GLOBAL_LIMIT, PUBLIC_BASE_URL.
3. Bot: use the production bot token; `npm run webhook https://<new domain>` (registers the secret, callback_query only). Note the live webhook first with `--info` so it can be restored.
4. Smoke test on the new domain before DNS: customer order (table and room, placed:true), status button tap, open/close a room, move room, close shift, receipt print, backup download, a cashier login (no admin tabs), a wrong-password login.
5. Backups: schedule `scripts/backup.js` daily (dedicated admin user) and keep an offsite copy; do one full restore test into a scratch database and compare counts. Turn on Supabase daily backups/PITR if the plan allows.

**D. Switch and rollback**
1. Switch DNS, then the Telegram webhook (last). Keep the live deploy running read-only for a week.
2. Rollback (any time in that week): point DNS back, `node scripts/set-webhook.mjs <live url>` with the live bot settings (or the noted `--info` values), tell staff to use the live app. Live data entered on the new system in the meantime would have to be re-entered or exported: decide the cutover moment so that nothing is entered in both systems. The code revert point is `1b94218`.

## 9. Changelog
- Nov 27 2026 (M2): admin talks to Supabase through `src/shared/lib/supabase.ts` (fetch-only REST client: auth password grant + refresh, `/rest/v1`, `/rpc`). It is the single file to replace when leaving Supabase. Auth endpoints used: `/auth/v1/token` (password, refresh_token) and `PUT /auth/v1/user` (change own password). RPCs used: staff_role, staff_list, staff_create, staff_reset_password, staff_set_active, staff_delete, set_cashier_perms. Tables read/written: app_settings (key=config), settings_audit (read). Cashier usernames map to `<name>@staff.evo.invalid` emails (live convention).
- Nov 27 2026 (M1): `/api/order` is a Node route handler (standard `Request`/`Response`, no Vercel API). It calls Supabase REST RPCs `create_order` and `attach_order_to_room` and reads `app_settings`; these three are the DB touchpoints to replace when leaving Supabase. Room attach uses a secret = sha256('room-attach|'+bot token): changing the bot token means re-checking the DB side (same as live). Static menu data in `src/features/menu/data/menu.json` extracted from live index.html by `scripts/extract-menu.py` (no DB needed for the customer menu yet).
- Nov 27 2026: file created at M0, from live migrations 001-017.
- Nov 27 2026 (M3a): rooms/shifts go through the same REST client. Tables: rooms, room_rates, room_sessions, room_session_segments, session_items, session_audit, shifts, menu_categories, menu_items (read for the drink picker, with static fallback). RPCs: start_room_session, close_room_session, switch_session_controllers, pause_session, resume_session, set_session_deposit, carry_over_session, set_session_vip, set_room_vip, add_session_item, void_item, open_shift, close_shift, shift_stock_json. Billing math is client side in features/rooms-sessions/lib/billing.ts, so it moves with the front end.
- Nov 28 2026 (M3b): new migration 018_tables.sql: adds sales.customer_name, drops and recreates create_sale(..., p_customer text default null) with table label validated 1..15. Apply it on any new database after 001-017. Tables read/written: sales, sale_items, orders. RPCs: create_sale, void_sale. The client only sends p_customer when a name is typed.
- Nov 28 2026 (M4): more tables: stock_items, stock_moves, stock_counts, recipes, menu_costs. RPCs: stock_list, stock_move, stock_item_save, stock_count, recipe_set, menu_cost_set, get_order_status (anon, used by /order). The customer menu reads menu_categories and menu_items with public read access (RLS policy must allow anon select, as in live migration 012). Sales decrement stock through DB triggers (trg_stock_sale, trg_sale_item_stock), so they move with the database.
- Nov 28 2026 (M5): tables attendance, expenses, advances. RPCs: check_in, check_out, attendance_set, staff_names, log_expense, void_expense, give_advance, void_advance, dashboard, export_all. Reports are computed inside Postgres (dashboard), so the SQL function must be migrated as is. CSV export is client side (src/shared/lib/csv.ts). export_all is the JSON full-data backup button.
- Nov 28 2026 (M6): no new tables. Offline queue is browser only (localStorage) and replays the same RPCs with their op ids, so no server change when moving. Theme and receipt logo live inside app_settings.value (theme, receipt.logo, receipt.logo_img). scripts/backup.js and scripts/restore-sql.js are the portable backup path, see docs/BACKUPS.md.
- Nov 28 2026 (M9): 023_room_controllers_pending adds room_sessions.pending_controllers and confirm_session_controllers; attach_order_to_room flags the session it opens, switch_session_controllers clears the flag. `/api/order` message tells staff to pick the tier. No other table changes.
- Nov 28 2026 (M8): new route `src/app/api/telegram` (POST) ported from live `api/telegram.js`, with the secret-token header check; logic in `features/telegram-orders` (lib/callback.ts pure, services/webhook.ts handler). New `scripts/set-webhook.mjs`. New env var TELEGRAM_WEBHOOK_SECRET (and PUBLIC_BASE_URL for the script). No schema change: it calls the existing set_order_status RPC (002_orders.sql, anon, key-gated).
- Nov 28 2026 (M7): migrations 019_grants (API grants), 020_rooms_nine (rooms 1..9 + rate backfill), 021_table_tabs (table_tabs, table_tab_items, open_table_tab, add_table_item, void_table_item, close_table_tab, attach_order_to_table; attach_order_to_room now returns jsonb and auto-opens the session). `/api/order` calls one of the two attach functions and reports `placed`. 022_stock_bulk adds stock_bulk. Tables read/written: table_tabs, table_tab_items, rooms, room_rates, room_sessions, session_items, stock_items, stock_moves, app_settings, sales. WhatsApp bill is client only.
- Nov 28 2026 (text overrides): no server change. Labels are stored in app_settings.value.labels and applied client side, admin pages only.
- M10: receipt history/reprint tab and report presets. UI only, reads existing tables (sales, sale_items, room_sessions, segments, session_items). No migration.
- Nov 28 2026 (M11): 024_dynamic_tables (dining_tables, add/archive/restore_table admin-only, cancel_table_tab with mandatory reason, cancelled_tabs report, table_active() replaces the 1..15 checks by redefining create_sale, open_table_tab, attach_order_to_table), 025_room_admin (rooms archive trigger refuses archiving with an open session, rooms.archived_at, room_rates type check relaxed, unique active room code, no delete grant), 026_manual_charges (add_session_charge, add_table_charge, charge_reason columns). Run order matters: 024 redefines functions from 018/021, so apply 018 and 021 first. UI: venue-admin tab, receipt rows per tier, history lists archived tables/rooms.
- Nov 28 2026 (M12): 027_shift_close_guard redefines close_shift (body from 017): refuses to close while a table ticket is open or a room session is open and not carried over; error text `close or cancel open accounts first: tables [..] rooms [..]`. UI: busy-status provider/badge. Needs 017 and 021 applied first.
- M13: shift report tab. UI only, reads sales, table_tabs, table_tab_items, room_sessions, rooms through the staff-read policies. No migration.
- M14: 028_room_clients adds room_sessions.clients (smallint, default 1, check 1..50) and client_name, plus set_session_clients(uuid,int,text) (security definer, staff_can('start')). Reads now select clients and client_name. Apply after 027.
- 029_sequence_grants: grant usage, select on all sequences in schema public to authenticated + default privileges for future ones (fixes 42501 'permission denied for sequence rooms_id_seq' when adding rooms, tables, tickets on a fresh project). Run after 019. UI fixes (no code migration): busy reads wait for a session; quick sale shows a persistent «افتح وردية الأول».
- M15: 030_cancel_room_session adds room_sessions.cancelled, cancel_reason and cancel_room_session(uuid,text) (staff_can('close'), reason required, ops_log room_cancel). The rooms board counter query filters on cancelled, so apply 030 with the rest (counter shows 0 until then). Apply after 029.
- M17: 031_room_move_discount_reprint: segments get room_id, room_type, rate (frozen by trigger segment_freeze_rate); session_time_cost bills each segment at its own room type and frozen rate; move_room_session(uuid,int); close_room_session discount on time only (needs `discount` permission); staff_can_opt() for OFF-by-default keys; set_cashier_perms accepts reprint, move, cancel, charge, discount, menu_edit, menu_delete, stock_edit; cancel/charge functions re-pointed to the `cancel`/`charge` keys; menu_categories/menu_items write policies split into insert/update (menu_edit) and delete (menu_delete); stock_item_save and stock_list honor stock_edit. Needs 011, 017, 024, 025, 026, 030 first. Syntax-checked only.
- M18: 032_income_codes_perms: tables money_codes and other_income; log_expense gets p_category (old 3-arg signature dropped); log_income, void_income (admin), money_code_save (codes_edit); shift_income_json and shift_totals (expected cash + other income); dashboard adds income and category breakdowns and checks reports_view; cancelled_tabs checks reports_view; room_rates writes need rates_edit; rooms updates need rooms_edit and the trigger rooms_cashier_guard limits a cashier to name/code; stock_moves/stock_counts reads need stock_reports; set_cashier_perms accepts income, rates_edit, rooms_edit, reports_view, stock_reports, codes_edit. Needs 014, 017, 024, 025, 031 first. Syntax-checked only. Old reports and frozen shift reports keep working (new fields are optional).
- M19: 033_export_all_complete: export_all redefined with all tables (see README M19). Needs 017. Syntax-checked only. After a restore into an empty DB, identity sequences are not advanced: run `select setval(pg_get_serial_sequence('public.<table>','id'), (select max(id) from public.<table>))` for tables with identity ids (expenses, other_income, table_tabs, table_tab_items, money_codes, sales, sale_items...) before using the app.
  (M20: restore-sql.js now advances the identity sequences itself, no manual setval needed.)
- M21: 034_security_hardening (staff-only reads of orders/session_audit/session_items, create_order size and flood limits, EXECUTE revoked from public/anon on all functions except the five customer ones, direct INSERT policy on session_items dropped). Webhook now requires TELEGRAM_WEBHOOK_SECRET, edits only TELEGRAM_CHAT_ID messages. Cutover checklist rewritten (section 8). See docs/SECURITY.md.
- M22: 035_shift_carry_over (close_shift(p_carry) can carry every open room session to the next shift at close; adds room_sessions.carried_from_shift/carry_count; report gets handed_over (running total, deposit, paused) and carried_in; audit row shift_carry). Needs 027. Apply after 034; it grants its own function.
- M23: 036_white_label (bootstrap_admin(email), no hard-coded admin in 006/007; EVO menu/config/admin moved to optional supabase/seed/*.sql; brand, contact block, cover, locale and currency read from app_settings.config; menu fallback removed; `npm run new-client`, docs/NEW-CLIENT.md). Migrations 006/007/008/012 were edited (seed lines only); already-applied projects are unaffected.
- Login returns email_not_confirmed if the Auth user is not confirmed (see NEW-CLIENT.md).
- M25: 037_menu_english (`menu_items.name_en`, `descr_en`, optional English display text; orders, stock and sales still key on `name`). The menu editor needs it (saving an item sends the new columns). Settings gets `lang` and `tg_lang` inside `app_settings.config` (no migration; missing = Arabic).
