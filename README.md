# EVO Cafe, Next.js trial copy

Separate rebuild of the EVO Cafe system in Next.js (App Router, TypeScript). It shares nothing with the live system: own repo, own Supabase test project, own test Telegram bot, own preview URL. Live site, live DB and live bot webhook are never touched.

## Architecture (feature-based)
- `src/app/` routes only, thin
- `src/features/<feature>/` components, hooks, services, types, index.ts (menu, cart-orders, rooms-sessions, table-tabs, shifts, receipts, telegram-orders, staff, inventory, attendance-expenses, reports, quick-sale, offline-queue, settings, backups, tables)
- `src/shared/` ui, lib, styles (tokens.css copied from live)
- `supabase/migrations/` copied from live (001..017), apply to the TEST project only

## Done
- [x] M0 scaffold: Next.js + TS, Arabic RTL layout, tokens, feature folders, live migrations copied, env template
- [x] Tables with optional customer name (seeded 1..15, now dynamic since M11)
- [x] M1 customer menu: same look as live (live CSS reused, 170 items, 15 sections, featured strip, Arabic-normalized search, tabs, extras), cart + item sheet + 2-step order, `/api/order` route (Telegram + Supabase create_order), table number validated 1..15, WhatsApp fallback. Unit tests for search, order validation, tables

- [x] M2 admin shell `/admin`: login (admin email or cashier username), role via `staff_role`, tabs like live, account (change password), staff (create/reset/pause/delete via live RPCs), settings (identity, currency, receipt, room types, shifts, tz, day start, expense cap, audited cashier permissions). Other tabs show a placeholder with their milestone
- [x] M3a rooms/sessions: hourly + VIP rates editor, start/stop sessions, controllers switch, pause/resume, deposit, carry-over, VIP, discount/service, drinks via searchable scrollable picker (DrinkPicker), void with reason, bill + receipt (prints customer name when set), shifts open/close with report and audit log. Unit tests for billing and shift report
- [x] M3b quick sale (takeaway or one of the active tables, optional customer name printed on the receipt, searchable drink picker, custom item, discount, void, shift sales list), orders tab (recent orders + receipt). New migration `018_tables.sql` (sales.customer_name, create_sale takes p_customer and enforces table 1..15). Apply 018 to the TEST project before using the customer name. Unit tests for cart math
- [x] M4 menu editor (categories/items CRUD, order, hide, out-of-stock, highlight, images), customer menu now reads menu_categories/menu_items (cached in localStorage, static menu as fallback, out-of-stock badge), inventory (stock in/out/waste, low-stock alert, blind physical count, recipes and cost, moves log + CSV), `/order` tracking page (polls get_order_status every 15s). Order status changes still come from Telegram buttons like live. Unit tests for prices, DB-to-sections, stock math, tracking links
- [x] M5 attendance (check in/out, admin monthly view, edit/add records, CSV), shift expenses (cap shown, void), advances and repayments with balances, reports/dashboard (revenue, item cost, expenses, profit, per day/item/hour/room/cashier, CSV, full JSON backup via export_all). Unit tests for ops and dashboard math
- [x] M6 offline queue (sales, expenses, drinks, closing a room are saved on the device when there is no network and replayed in order; server refusals shown as conflicts; rooms shown from the last saved copy), backups (scripts/backup.js, scripts/restore-sql.js, in-app JSON export, docs/BACKUPS.md), theme colors + presets (admin and customer menu), receipt logo (black and white, upload), final docs. Unit tests for queue and theme
- [x] M7 (owner change request, Nov 28): **9 PS rooms** (`020_rooms_nine.sql`, adds any missing room codes 1..9, backfills a price for every type/tier/VIP), **table tickets** (`features/table-tabs`, `021_table_tabs.sql`): a menu order for "طاولة N" opens that table and lands on its bill automatically, a menu order for a room code opens the room session (2 controllers) and lands on it; staff close a table ticket and it becomes a normal sale. **Bulk stock entry** (`022_stock_bulk.sql`, Inventory > إدخال البضاعة كلها مرة واحدة): paste name/qty/unit/min/cost lines, "set" = opening balance, "add" = more stock. **WhatsApp bill** (optional, `features/receipts/lib/wa.ts`): type the customer number on any receipt and open a wa.me chat with the bill + a thanks line; no API, nothing stored, toggle + message in Settings. **Grants** (`019_grants.sql`): explicit SELECT (and rooms/rates writes) for projects with "auto-grant API access" off, which made the Rooms tab 403 and hang. UX from the real-login pass: tapping a drink now opens qty + أضف right under it, and the rate editor shows the 40/60 defaults instead of blank inputs. Unit tests for table tickets, bulk parsing and phone/bill text
- [x] M8 Telegram webhook (`/api/telegram`, `features/telegram-orders/lib/callback.ts` + `services/webhook.ts`): the مقبول / بيتحضّر / جاهز buttons under a group order message now work. POST only, checks the `X-Telegram-Bot-Api-Secret-Token` header against `TELEGRAM_WEBHOOK_SECRET`, parses `s:<order id>:<edit key>:<a|p|r>`, calls `set_order_status`, answers the tap (`answerCallbackQuery`) and rewrites the group message with the new "الحالة: ..." line (it replaces the old line, never stacks). Unknown orders get an alert and the message is left alone; junk updates and non-POST calls are acknowledged so Telegram never retries. `scripts/set-webhook.mjs` (`npm run webhook`) registers/inspects/deletes the webhook with the secret. Unit tests for the callback parsing and a simulated callback payload through the handler
- [x] M9 (owner decision 29742968): an order-opened room no longer assumes the controller count. `023_room_controllers_pending.sql` adds `room_sessions.pending_controllers`; the order opens the room on the cheapest tier (2) and flags it, the room card shows a yellow prompt "الغرفة اتفتحت من طلب عميل — الكاشير يحدد عدد الأيادي" with فردي/زوجي (component in RoomCard, `needsControllerConfirm` in billing.ts; M9b added the UI that M9 first only had in the DB), and `confirm_session_controllers` reprices the running segment from its start before clearing the flag. `switch_session_controllers` clears it too. Closing without confirming bills the time as فردي (stated in the prompt).
- [x] M10 (owner question 29763184): **receipt history + reprint** (admin tab «سجل الإيصالات», `features/receipt-history`): guided choices only, no typing (owner voice notes 29777009, 29780233): pick the day (today / yesterday / day before / date picker, optional hour range), then the type (table 1..15, room from the rooms table, takeaway, app orders, closed shifts), then the number, then reprint any past receipt (quick sales, table tickets, app orders, closed room sessions). Receipts are rebuilt from stored rows (read-only, no migration), capped at 500 per type per query. Reports got presets: last 7 days, last month, this year, last 12 months (the `dashboard` RPC allows up to 366 days). Nothing is ever auto-deleted. Read-only by owner decision (29777009): filters by date AND time, reprints carry a printed «نسخة (إعادة طباعة) · مش الأصل» banner (`ReceiptData.copy`), and closed shifts can be viewed/printed from the same tab but never reopened, edited or re-closed.
- [x] M11 (owner voice notes 29790798, 29809391, 29816149): **dynamic tables and rooms**. Admin tab «الغرف والترابيزات» (`features/venue-admin`): add, edit, archive, restore tables and rooms; nothing is deleted, so history keeps old numbers/names, and an archived table or room with an open account is refused («اقفل الحساب المفتوح الأول»). `024_dynamic_tables.sql` (dining_tables seeded 1..15, replaces the 1..15 checks in create_sale / open_table_tab / attach_order_to_table, add/archive/restore RPCs admin-only, `cancel_table_tab`, `cancelled_tabs`), `025_room_admin.sql` (archive trigger on rooms, room types beyond ps4/ps5, unique active room code, no delete), `026_manual_charges.sql` (manual add line with mandatory reason on a room session or table ticket). Cashier can open and settle a table, or close it WITHOUT payment but only with a reason (stored, audited, listed in Reports > «ترابيزات اتقفلت من غير دفع»). Room receipts now print one row per tier (فردي / زوجي / VIP) with minutes, rate and amount, then total time (`rooms-sessions/lib/receipt.ts`, also used by the history reprint). History pickers list current + archived tables and rooms. Manual add lines print as «إضافة: reason». Room types and their names (فور/فايف) stay in Settings, hourly rates per type/tier/VIP in the Rooms tab.
- [x] M12 (owner 29843253): **busy indicators + shift-close guard**. `features/busy-status`: one provider reads open table tickets and open room sessions (refreshes on every RPC write via the `evo:changed` event, on tab change and every 15 s). Header badge on every tab («٣ مشغول», red dot, green «كله فاضي»), red «مشغولة» / green «فاضية» on the tables and rooms boards, red/green dots on the staff table picker (quick sale). Shift close: `027_shift_close_guard.sql` makes `close_shift` refuse while any table ticket is open or any room session is open and not carried over, with the list in the error; the UI disables the button and shows the same list (tables and rooms by name). Rooms marked «نقل للوردية الجاية» still pass (existing hand-over). The customer menu page does not show busy status on purpose (anonymous users cannot read tickets).
- [x] M13 (owner message 29853495, from his desktop PS software): **shift report** (cashier-visible tab «تقرير الوردية», `features/shift-report`, read-only, no migration): scope (all PS = room sessions / cafe only = sales), device type (from settings room types, so new types appear), report by bill OPEN or CLOSE time, from/to date + hour:minute AM/PM, employee, optional section for temporary/emergency bills (open tickets, open sessions, tickets cancelled without payment with reason; not in totals). OK builds it, «طباعة التقرير» prints it (`body.print-report` CSS in `shared/styles/live/admin.css`). Logic is pure in `lib/report.ts` (tested), reads in `services/load.ts` via staff-read REST. Cafe open time comes from the linked table ticket's opened_at (quick sales open = close). Employee list is built from the actors present in the loaded data.
- [x] M14 (from his desktop software, 29872095): rooms board **type tabs** (الكل / PS4 / PS5 / any type from settings, with busy/total counts); **clients counter** per room session (+/- and optional client name, migration 028 `set_session_clients`, default 1, 1..50, needs the `start` permission) printed on the receipt and shown in the shift report; **reprint by device type** (history, room step: pick the device type, then the room). Not built yet, waiting on the owner: loyalty card points, moving items between rooms.
- [x] M15 (29898213, old room card compared field by field): room card now has **عداد النهارده** (sessions started today per room, cancelled ones excluded), a **حساب الجهاز / حساب الأصناف / الإجمالي** box row (his PS Pay / Food Pay / Total), and **إلغاء الجلسة بدون دفع** with a mandatory reason (migration 030 `cancel_room_session`, `close` permission, amount 0, never a sale, counts as closed for the shift-close guard). Cancelled sessions show in history as cancelled and in the shift report's unsettled section. Loyalty points dropped by the owner (29886546). Left out, waiting for his call: discount % on PS time only, prepaid Hours, shuffle/move.
- [x] M16: shift-close block is now a neutral yellow hint («فيه حسابات مفتوحة ... لازم تتقفل قبل قفل الوردية») while accounts are open; the red refusal shows only after the cashier presses «قفل الوردية» (the button stays pressable; the server guard 027 still enforces it).
- [x] M17 (29923127, 29925557, 29929216 + bug report): discount on a room bill applies to the PS TIME only (DB 031 + client); **move room** (cashier, free room only, same session, items/charges/clients move, each segment keeps its own room/type/frozen rate, receipt shows both parts); **اطبع حساب مبدئي** (preview receipt, nothing saved); cashier **receipt history** behind the `reprint` permission; new cashier permission keys `reprint, move, cancel, charge, discount` (ON by default) and `menu_edit, menu_delete, stock_edit` (OFF by default; menu writes behind RLS `staff_can_opt`, cashier stock edit = name/unit/min level only, cost, recipes and quantities stay admin-only); receipt tier rates are the configured/frozen rate per segment (`room_session_segments.rate`), never derived from a rounded amount. Permission defaults live in `settings/lib/perms.ts` (OFF_BY_DEFAULT) and `staff_can_opt` (031).
- [x] Text overrides: Settings > متقدم, one `old=>new` per line, stored in app_settings.value.labels, applied in the admin pages only (hook features/admin-shell/hooks/useLabelSwap.ts, logic in features/settings/lib/labels.ts, unit test). The word 'جنيه' is swapped for the configured currency

## Roadmap
- [ ] Apply migrations 019-027 to the TEST project (grants, 9 rooms, table tickets, bulk stock, pending controllers, dynamic tables, room admin guards, manual charges, shift close guard)
- [ ] Register the test bot webhook against the preview URL (`npm run webhook https://<preview>` with TELEGRAM_WEBHOOK_SECRET) and tap the three buttons on a real order
- [ ] M1 leftover: test `/api/order` with the real test bot (needs TEST token + group id); then check a table order really opens the table and a room order really opens the session
- [ ] Real-login verification of every RPC against the TEST project (the M7 pass covered login + rooms; the rest was tested with mocked responses)
- [ ] Owner feedback on M7 (table board wording, whether the room should open with 2 or 4 controllers)
- [ ] Production move (Hostinger) once the owner signs off: see docs/MIGRATION.md

## Run
    npm install
    npm run dev
    npm run build
    npm test        # npx tsx --test "src/**/*.test.ts" (all pure logic: billing, tables, stock, wa, queue, labels...)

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
| Orders | features/cart-orders, telegram-orders, app/api/order | RPC create_order, attach_order_to_table, attach_order_to_room | needs TELEGRAM_* env; a table/room order opens it when free (needs 021) |
| Admin shell/auth | features/admin-shell, auth | /auth/v1/token, RPC staff_role | role = admin or cashier |
| Settings | features/settings | app_settings key=config, settings_audit | cfg feeds room types, tiers, permissions |
| Staff | features/staff | RPC staff_* | cashier email is name@staff.evo.invalid |
| Rooms/sessions | features/rooms-sessions (lib/billing.ts is pure math) | rooms, room_rates, room_sessions (pending_controllers), segments, session_items, RPCs start/close/pause/resume/switch/confirm/deposit/carry/vip/add_item/void | bill = time by segment rate + items - discount + service; an order-opened room waits for the cashier's tier |
| Shifts | features/shifts (lib/report.ts) | shifts, RPC open_shift/close_shift/shift_stock_json | one open shift at a time |
| Quick sale / tables | features/quick-sale (lib/sale.ts cart math), features/tables | sales, sale_items, RPC create_sale (needs 018), void_sale | table must be 1..15; name optional |
| Table tickets | features/table-tabs (lib/tab.ts) | table_tabs, table_tab_items, RPC open_table_tab / add_table_item / void_table_item / close_table_tab (needs 021) | one open ticket per table; closing it writes a normal sale |
| Menu editor | features/menu-editor | menu_categories, menu_items | customer menu reads the same tables (features/menu/services/liveMenu.ts) |
| Inventory | features/inventory (lib/stock.ts) | stock_items, stock_moves, recipes, menu_costs, RPC stock_* , stock_bulk (022), recipe_set, menu_cost_set | cashiers count blind; bulk entry = opening balance |
| Attendance, expenses, advances | features/attendance-expenses (lib/ops.ts) | attendance, expenses, advances, RPC check_in/out, attendance_set, log_expense, void_expense, give_advance, void_advance, staff_names | cashier perms: attendance, expense, advance (off by default) |
| Reports | features/reports (lib/dash.ts) | RPC dashboard, export_all | admin only; numbers computed in the DB |
| Offline queue | features/offline-queue (lib/queue.ts is pure) | none (replays RPC calls) | localStorage keys evo-queue, evo-conflicts, evo-rooms-cache |
| Backups | features/backups, scripts/ | RPC export_all | see docs/BACKUPS.md |
| Order tracking | features/order-tracking, route /order | RPC get_order_status (anon) | link comes from /api/order |
| Orders tab | features/orders-board | orders | status actions in M4 |
| Telegram webhook | app/api/telegram, features/telegram-orders (lib/callback.ts, services/webhook.ts) | RPC set_order_status (anon, key-gated) | POST only; needs TELEGRAM_BOT_TOKEN + TELEGRAM_WEBHOOK_SECRET; register with `npm run webhook https://<deployment>` |
| Receipts | features/receipts (lib/wa.ts) | none (render only) | prints optional customer name; optional WhatsApp send (wa.me link, no API) |

## Data flow
Browser -> `src/shared/lib/supabase.ts` (fetch REST + RPC, one swap point) -> Supabase Postgres (RLS). Only `/api/order` runs server side (holds the Telegram token).

## M7 flows (how they work)
1. **Customer orders from the menu**: `/api/order` validates the body (table number, room code), creates the tracked order, then calls `attach_order_to_table` (table) or `attach_order_to_room` (room) with a secret derived from the bot token (`sha256('room-attach|' + TELEGRAM_BOT_TOKEN)`). Both open the table/room when it is free and insert the items as `source='order'`; the Telegram message gets a "✅ اتضاف على ..." line. Switch it off with `app_settings.config.auto_open_from_orders = false` (then it only attaches when something is already open). Both functions check `app_secrets` name `room_attach` (sha256 of the secret the route derives from the bot token); recreate that row after a token change (SQL recipe in the header of `021_table_tabs.sql`).
2. **Tables board** (`/admin` > الترابيزات): the active tables (admin adds/archives them). Staff open one (optional name), add drinks with the picker, void with a reason, discount, then "إنهاء وتحصيل" -> `close_table_tab` builds a sale through `create_sale` (kind `table`, label = the number, customer name kept) and shows the receipt.
3. **Bulk stock**: paste one line per item (name, qty, unit, min, cost; tab/comma/،/| separators). `stock_bulk` matches items by name (case-insensitive), creates the missing ones, and writes one move per item: `adjust` with note "رصيد افتتاحي" in "set" mode, `in` in "add" mode.
4. **WhatsApp bill**: `waPhone` normalises the number (01012345678 -> 201012345678), `billText` builds the text from the same ReceiptData the paper uses, and `waUrl` opens `wa.me/<number>?text=...`. Nothing is sent by the app and nothing is stored; the customer's number is not saved anywhere.

## Environment variables
See `.env.example` and docs/MIGRATION.md section 4. NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY (public), TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, TELEGRAM_WEBHOOK_SECRET (server only), PUBLIC_BASE_URL (script only).

## Common failures
- Login says "Invalid login credentials": wrong password, or the user is missing in the TEST project.
- Admin shows "not configured": env vars missing, restart after editing .env.local.
- Empty rooms: migrations 001-017 not applied, or no rows in `rooms`.
- Order not reaching Telegram: TELEGRAM_* unset or bot not in the group; check the `/api/order` response body.
- Status buttons in the group do nothing: the webhook is not registered (run `npm run webhook https://<deployment>` then `--info` to check), or the URL points at a deployment that is not the one with the code.
- The webhook answers 401: `TELEGRAM_WEBHOOK_SECRET` on the host does not match the secret_token registered with Telegram. Re-register with the same value (or delete and set again).
- Tapping a button shows "الطلب ده مش متعرف عليه": the order id or edit key in the button does not match the `orders` row (old message from another database, or the order was restored with fresh keys, see docs/BACKUPS.md).
- `/api/telegram` GET is only a deployed-check; the real endpoint needs a POST from Telegram.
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
- Tables board says "تعذر تحميل الترابيزات: relation ... does not exist": migration 021 not applied. Rooms hanging with 403 / empty lists: migration 019 (grants) not applied.
- Bulk entry doubled the stock: it was saved in "add" mode; use "الكمية = الموجود فعلاً" for the opening balance. Every line is in سجل الحركات with its note.
- WhatsApp button opens nothing: the browser blocked the popup (allow it for the admin), or the number is not valid (needs 10-15 digits after normalising).
- A room opened by an order shows "مشغولة" with no tier picked: that is the pending prompt, press فردي or زوجي (migration 023). If the yellow prompt never appears, 023 is not applied.
- A menu order did not land on the table/room: check the number exists (table number is in the active list, room code from الترابيزات/الغرف), that `auto_open_from_orders` is not false, and the `/api/order` response field `placed`.
- Tests: `npm test` (all pure logic) or `npx tsx --test <file>.test.ts` for one file.
