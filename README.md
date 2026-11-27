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

## Roadmap
- [ ] M1 customer menu (original look kept, no changes), cart, order to test Telegram bot
- [ ] Shared staff add-order picker: scrollable drink list + search box, used under each room, on tables and in quick sale
- [ ] M2 admin login, settings, staff
- [ ] M3 rooms/sessions, quick sale, receipts (customer name printed when present)
- [ ] M4 shifts, orders board, inventory
- [ ] M5 attendance/expenses, reports
- [ ] M6 offline queue, backups, polish

## Run
    npm install
    npm run dev
    npm run build
    npx tsx src/features/tables/types.test.ts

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
