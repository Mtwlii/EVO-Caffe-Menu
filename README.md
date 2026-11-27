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

## Roadmap
- [ ] M1 leftovers: live menu overrides from Supabase `menu_items` (prices, out-of-stock), order tracking page `/order`, test with the real test bot
- [ ] Shared staff add-order picker: scrollable drink list + search box, used under each room, on tables and in quick sale
- [ ] M2 leftovers: theme colors + receipt logo + text overrides in settings
- [ ] M3 rooms/sessions, quick sale, receipts (customer name printed when present)
- [ ] M4 shifts, orders board, inventory
- [ ] M5 attendance/expenses, reports
- [ ] M6 offline queue, backups, polish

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
