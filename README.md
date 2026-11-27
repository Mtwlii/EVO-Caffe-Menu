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
