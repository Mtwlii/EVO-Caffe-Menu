# New client in about an hour

One Supabase project + one deployment per client (see the multi-tenant discussion in docs/MIGRATION.md notes: per-client is the supported model). This repo is the template; EVO is just the first client (`supabase/seed/`, `public/brands/evo/`).

## 0. What you need
- The client's details in one JSON file (copy `clients/example-moon-beans.json`): name, owner email, language (`"lang": "ar"` or `"en"`, optional `"tgLang"`), currency, locale, timezone, colors, contact block, rooms/rates, optional menu.
- Node 20+, a Supabase account, a host (Vercel or any Node host, see docs/MIGRATION.md section 7), a Telegram bot for the client (optional, for order alerts).

## 1. Create the client file and generate the setup
1. `cp clients/example-moon-beans.json clients/<client>.json` and edit it. Logo/cover: put image files in `public/brands/<client>/` and use `"logoUrl": "/brands/<client>/logo.png"` (or an https URL).
2. `npm run new-client -- clients/<client>.json` -> `out/<client>/setup.sql` and `out/<client>/env.example` (random webhook secret included). It refuses bad input and says what to fix. `out/` is git-ignored.

## 2. Supabase (about 15 min)
1. New project. Authentication > Providers: **turn signups OFF**. Keep the default rate limits.
2. Authentication > Users > add the owner (the same email as `adminEmail`) with a password. The user must be created AND confirmed: tick "Auto Confirm User" when adding, or confirm the user in the dashboard. An unconfirmed user cannot log in (the login returns `email_not_confirmed`).
3. SQL editor: run `supabase/migrations/001 ... 037` one by one in order, stop at the first error. (Never run `supabase/seed/evo_*.sql` for a client.)
4. SQL editor: run `out/<client>/setup.sql` (it calls `bootstrap_admin(adminEmail)` which inserts the owner into the staff table as admin; you do not add the staff row by hand, and if you run `bootstrap_admin` yourself first the setup.sql call is a harmless re-run; writes settings, replaces the generic default rooms and rates, loads the menu if the file has one). Safe to re-run: rooms/rates/menu are written only while there are no sessions / no menu.

## 3. Deploy (about 20 min)
1. Fill `out/<client>/env.example`: the Supabase URL and anon key (Settings > API), the bot token and chat id if used. Set those as env vars on the host. Never commit them.
2. `npm ci && npm run build`, start with `npm start` (Node, `output: 'standalone'`) or push to Vercel.
3. If using Telegram: `npm run webhook https://<client-domain>` (needs the secret from the env file), then `--info` to check. The group needs the bot as a member.

## 4. Check (about 10 min)
- `/` shows the client's name/logo, contact buttons, currency, and the menu (or "المنيو لسه متضافش").
- `/admin`: log in as the owner, the header shows the client's name; Settings shows everything you set; add cashiers in Staff.
- Open a shift, start a room, close it, close the shift; place a test order from `/` and see it in Telegram and in the Orders tab.
- Backups: `npm run backup` once and keep the file (docs/BACKUPS.md). Restore test on a scratch project before go-live for a big client.

## 5. Hand over
Owner changes in the admin Settings tab, without code: name, logo, colors, currency, number/date language, receipt texts, contact block, room types, shift names, permissions, rooms and rates, menu, staff.

Language: `lang` sets the venue default (receipts, Telegram, a new customer's first visit, LTR/RTL). Every person can still switch on their own device. English clients get English defaults (EGP, Single/Double, Receipt). See `clients/example-harbor-cafe-en.json` and docs/I18N.md.

## What is still NOT per-client (known limits)
- UI text is Arabic and English only (see docs/I18N.md for adding a language).
- Font is Cairo (Google Fonts).
- Staff logins use the internal domain `@staff.evo.invalid` and some localStorage keys start with `evo-` (not visible to customers).
- Updating clients: tag a release of this repo, apply any new migrations on each client's project (safe to re-run), redeploy each one.
- The generated setup SQL and migrations 035/036 have been syntax-checked only (never run on a real database in this build).
