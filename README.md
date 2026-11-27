# EVO Cafe, Next.js trial copy

Separate rebuild of the EVO Cafe system in Next.js (App Router, TypeScript). It shares nothing with the live system: own repo, own Supabase test project, own test Telegram bot, own preview URL. Live site, live DB and live bot webhook are never touched.

## Architecture (feature-based)
- `src/app/` routes only, thin
- `src/features/<feature>/` components, hooks, services, types, index.ts (menu, cart-orders, rooms-sessions, shifts, receipts, telegram-orders, staff, inventory, attendance-expenses, reports, quick-sale, offline-queue, settings, backups, tables)
- `src/shared/` ui, lib, styles (tokens.css copied from live)
- `supabase/migrations/` copied from live (001..017), apply to the TEST project only

## Done
- [x] M0 scaffold: Next.js + TS, Arabic RTL layout, tokens, feature folders, live migrations copied, env template
- [x] Fixed 15 tables with optional customer name (types + test)
- [x] M1 customer menu: same look as live (live CSS reused, 170 items, 15 sections, featured strip, Arabic-normalized search, tabs, extras), cart + item sheet + 2-step order, `/api/order` route (Telegram + Supabase create_order), table number validated 1..15, WhatsApp fallback. Unit tests for search, order validation, tables

- [x] M2 admin shell `/admin`: login (admin email or cashier username), role via `staff_role`, tabs like live, account (change password), staff (create/reset/pause/delete via live RPCs), settings (identity, currency, receipt, room types, shifts, tz, day start, expense cap, audited cashier permissions). Other tabs show a placeholder with their milestone
- [x] M3a rooms/sessions: hourly + VIP rates editor, start/stop sessions, controllers switch, pause/resume, deposit, carry-over, VIP, discount/service, drinks via searchable scrollable picker (DrinkPicker), void with reason, bill + receipt (prints customer name when set), shifts open/close with report and audit log. Unit tests for billing and shift report
- [x] M3b quick sale (takeaway or one of the 15 fixed tables, optional customer name printed on the receipt, searchable drink picker, custom item, discount, void, shift sales list), orders tab (recent orders + receipt). New migration `018_tables.sql` (sales.customer_name, create_sale takes p_customer and enforces table 1..15). Apply 018 to the TEST project before using the customer name. Unit tests for cart math
- [x] M4 menu editor (categories/items CRUD, order, hide, out-of-stock, highlight, images), customer menu now reads menu_categories/menu_items (cached in localStorage, static menu as fallback, out-of-stock badge), inventory (stock in/out/waste, low-stock alert, blind physical count, recipes and cost, moves log + CSV), `/order` tracking page (polls get_order_status every 15s). Order status changes still come from Telegram buttons like live. Unit tests for prices, DB-to-sections, stock math, tracking links
- [x] M5 attendance (check in/out, admin monthly view, edit/add records, CSV), shift expenses (cap shown, void), advances and repayments with balances, reports/dashboard (revenue, item cost, expenses, profit, per day/item/hour/room/cashier, CSV, full JSON backup via export_all). Unit tests for ops and dashboard math
- [x] M6 offline queue (sales, expenses, drinks, closing a room are saved on the device when there is no network and replayed in order; server refusals shown as conflicts; rooms shown from the last saved copy), backups (scripts/backup.js, scripts/restore-sql.js, in-app JSON export, docs/BACKUPS.md), theme colors + presets (admin and customer menu), receipt logo (black and white, upload), final docs. Unit tests for queue and theme
- [x] Text overrides: Settings > متقدم, one `old=>new` per line, stored in app_settings.value.labels, applied in the admin pages only (hook features/admin-shell/hooks/useLabelSwap.ts, logic in features/settings/lib/labels.ts, unit test). The word 'جنيه' is swapped for the configured currency

## Roadmap
- [ ] M1 leftover: test `/api/order` with the real test bot (needs TEST token + group id)
- [ ] Real-login verification of every RPC against the TEST project (all UI tested with mocked responses so far)

## Run
    npm install
    npm run dev
    npm run build
    npx tsx src/features/tables/types.test.ts   # also: menu/lib/normalize.test.ts, telegram-orders/services/orderPayload.test.ts

Copy `.env.example` to `.env.local` and add TELEGRAM_* for the TEST bot.

## Hosting portability (Vercel now, Hostinger later)
- Standard Next.js, `output: 'standalone'`. No Vercel-only features (no Edge Config, KV, Blob, Vercel cron, `@vercel/*` packages). Rule: do not add them.
- Server code lives in route handlers/server actions and reads only `process.env`.
- Move to a Node host:
  1. `npm ci && npm run build`
  2. Run `node .next/standalone/server.js` (set `PORT`, `HOSTNAME=0.0.0.0`); copy `public/` and `.next/static/` next to it as the Next.js standalone docs describe.
  3. Set the env vars from `.env.example` in the host panel.
  4. Point the domain, use HTTPS, then set the Telegram webhook to the new URL (only for the new bot).
- Needs Node 20+ (tested on 22). Hostinger plan must include Node.js hosting (a VPS or its Node.js web apps plan, not basic static hosting).
- Database stays on Supabase, so nothing moves there.
- Scheduled jobs (backups) must use a plain script/cron, not Vercel cron.

## How each feature works (debug map)
| Feature | Where | Data (Supabase) | Notes |
|---|---|---|---|
| Customer menu | features/menu, app/(site) | static menu.json (live overrides in M4) | search is Arabic-normalized |
| Orders | features/cart-orders, telegram-orders, app/api/order | RPC create_order, attach_order_to_room | needs TELEGRAM_* env |
| Admin shell/auth | features/admin-shell, auth | /auth/v1/token, RPC staff_role | role = admin or cashier |
| Settings | features/settings | app_settings key=config, settings_audit | cfg feeds room types, tiers, permissions |
| Staff | features/staff | RPC staff_* | cashier email is name@staff.evo.invalid |
| Rooms/sessions | features/rooms-sessions (lib/billing.ts is pure math) | rooms, room_rates, room_sessions, segments, session_items, RPCs start/close/pause/resume/switch/deposit/carry/vip/add_item/void | bill = time by segment rate + items - discount + service |
| Shifts | features/shifts (lib/report.ts) | shifts, RPC open_shift/close_shift/shift_stock_json | one open shift at a time |
| Quick sale / tables | features/quick-sale (lib/sale.ts cart math), features/tables | sales, sale_items, RPC create_sale (needs 018), void_sale | table must be 1..15; name optional |
| Menu editor | features/menu-editor | menu_categories, menu_items | customer menu reads the same tables (features/menu/services/liveMenu.ts) |
| Inventory | features/inventory (lib/stock.ts) | stock_items, stock_moves, recipes, menu_costs, RPC stock_* , recipe_set, menu_cost_set | cashiers count blind |
| Attendance, expenses, advances | features/attendance-expenses (lib/ops.ts) | attendance, expenses, advances, RPC check_in/out, attendance_set, log_expense, void_expense, give_advance, void_advance, staff_names | cashier perms: attendance, expense, advance (off by default) |
| Reports | features/reports (lib/dash.ts) | RPC dashboard, export_all | admin only; numbers computed in the DB |
| Offline queue | features/offline-queue (lib/queue.ts is pure) | none (replays RPC calls) | localStorage keys evo-queue, evo-conflicts, evo-rooms-cache |
| Backups | features/backups, scripts/ | RPC export_all | see docs/BACKUPS.md |
| Order tracking | features/order-tracking, route /order | RPC get_order_status (anon) | link comes from /api/order |
| Orders tab | features/orders-board | orders | status actions in M4 |
| Receipts | features/receipts | none (render only) | prints optional customer name |

## Data flow
Browser -> `src/shared/lib/supabase.ts` (fetch REST + RPC, one swap point) -> Supabase Postgres (RLS). Only `/api/order` runs server side (holds the Telegram token).

## Environment variables
See `.env.example` and docs/MIGRATION.md section 4. NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY (public), TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID (server only).

## Common failures
- Login says "Invalid login credentials": wrong password, or the user is missing in the TEST project.
- Admin shows "not configured": env vars missing, restart after editing .env.local.
- Empty rooms: migrations 001-017 not applied, or no rows in `rooms`.
- Order not reaching Telegram: TELEGRAM_* unset or bot not in the group; check the `/api/order` response body.
- A button does nothing and the toast shows an RPC name: the RPC is missing or RLS blocks the role; check Supabase logs.
- Sale fails with 'function create_sale ... does not exist' or ignores the name: migration 018 not applied to that Supabase project.
- Sale says 'no open shift': open a shift in the rooms tab first.
- Customer menu shows the old static menu: DB empty or unreachable (by design it falls back); check menu_items has rows and the browser network tab.
- /order says link invalid: id/key missing from the URL.
- Reports empty or error: the `dashboard` RPC is missing (migration 017) or the date range has no sales.
- Advance option missing for a cashier: the 'advance' permission is off (default), turn it on in Settings.
- Banner says operations are waiting: no network, or the server refused them; open the conflict list to see why. Queue is in the browser (localStorage), so clear it only from the banner.
- Colors look wrong on the customer menu: theme is cached in localStorage (evo-next-theme-cache-v1); reset colors in Settings and save.
- A text swap does not apply or hits the wrong text: lines must be `old=>new`, one per line; it only runs on admin pages (not the customer menu); the swap is plain text match, so a short `old` also changes longer phrases.
- Tests: `npx tsx <file>.test.ts` (billing, shift report, choices, tables, normalize, orderPayload, settings).
