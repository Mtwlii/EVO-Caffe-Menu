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
| TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID | order route, webhook | TEST bot and group here |
| TELEGRAM_WEBHOOK_SECRET | /api/telegram, scripts/set-webhook.mjs | random string; Telegram echoes it in the secret-token header. Unset = no check (only for local tests) |
| PUBLIC_BASE_URL | scripts/set-webhook.mjs | https base used when no URL argument is given |
| BACKUP_EMAIL, BACKUP_PASSWORD | backup script | Live `scripts/backup.js` logs in as a user. Use a dedicated backup user |
Secrets go in the host panel or vault, never in the repo.

## 5. Telegram webhook
Live: `api/order.js` sends new orders to the group; `api/telegram.js` is the webhook (status buttons, calls `set_order_status` with an edit key).

In this copy:
- `src/app/api/order/route.ts` (POST, order goes to the group, attaches table/room orders).
- `src/app/api/telegram/route.ts` (POST only): Telegram calls it when staff tap مقبول / بيتحضّر / جاهز. It checks `X-Telegram-Bot-Api-Secret-Token` against `TELEGRAM_WEBHOOK_SECRET`, parses `s:<order id>:<edit key>:<a|p|r>`, calls `set_order_status` (anon key, key-gated in SQL), then `answerCallbackQuery` and `editMessageText` with the new "الحالة: ..." line. Logic lives in `src/features/telegram-orders/services/webhook.ts` (pure parsing in `lib/callback.ts`), so the route stays thin and the behaviour is unit tested.
- `scripts/set-webhook.mjs` (`npm run webhook`): `npm run webhook https://<deployment>` registers `<deployment>/api/telegram` with `secret_token` = `TELEGRAM_WEBHOOK_SECRET` and `allowed_updates` message+callback_query; `--info` prints `getWebhookInfo`; `--delete` removes it. Nothing is hard-coded: the token comes from the env.

Moving hosts: deploy, run `npm run webhook https://<new deployment>`, tap a button once to confirm. Do this only for the TEST bot until production cutover. At cutover: switch the live bot's webhook last, after the new site works, and keep the old URL ready to switch back (`--info` first to note the current URL).

## 6. Backups
Live: `scripts/backup.js` (JSON export via API) and `scripts/restore-sql.js`. Production on a self-managed Postgres: use `pg_dump` on a cron (daily) plus offsite copy. Do not use Vercel cron. Restore test before cutover.

## 7. Hosting steps (Vercel to Hostinger)
See README "Hosting portability". Short: Node 20+, `npm ci && npm run build`, run `node .next/standalone/server.js`, copy `public/` and `.next/static/`, set env vars, HTTPS, set webhook, point domain. Needs a Node.js capable Hostinger plan.

## 8. Cutover checklist (production)
1. Freeze changes in live. 2. Export live data (pg_dump data-only or backup.js). 3. Create production DB, apply migrations 001..027 (019_grants.sql is part of that range and matters most if the DB is not Supabase). 4. Import data, verify row counts and shift totals against live. 5. Rebuild users (passwords cannot be copied across auth systems unless you export `auth.users` hashes: bcrypt hashes are portable). 6. Deploy app, run smoke test (order, session, close shift, receipt print). 7. Switch DNS and the Telegram webhook. 8. Keep live read-only for a week as fallback.
**Do not forget `room_attach`:** on the production database, re-seed `app_secrets` name `room_attach` from the PRODUCTION bot token (double sha256 of 'room-attach|' + token, recipe in the header of `021_table_tabs.sql`). If it is missing or made from another token, every customer order silently returns `placed:false` and never attaches to tables or rooms.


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
