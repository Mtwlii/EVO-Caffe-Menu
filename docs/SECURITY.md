# Security review (M21, pre-production)

Scope: this repo (code + migrations 001-034). What was RUN: the static scans below, unit tests (51 files), `npm audit`, a production build served locally and probed with curl and a headless browser. What was NOT run: any migration on a real database (SQL is syntax-checked only), the Telegram bot, a real Supabase Auth project. Treat every "fixed (SQL)" row as unverified until the pusher has applied 034 and re-run the e2e.

## Findings

| # | Severity | Finding | Status |
|---|---|---|---|
| S1 | High | Telegram webhook accepted forged updates when `TELEGRAM_WEBHOOK_SECRET` was unset, and edited whatever chat/message the update named | Fixed: refuses (503) without the secret, constant-time compare, edits only messages of `TELEGRAM_CHAT_ID`, `set-webhook.mjs` refuses a short secret and subscribes to `callback_query` only. Unit tests added and run |
| S2 | Medium | `orders`, `session_audit`, `session_items` had `using (true)` read policies for ANY signed-in user (a self-signed-up account would read customer orders and the audit trail) | Fixed in SQL (034, `is_staff()`); also turn Auth signups OFF (checklist). Not run on a DB |
| S3 | Medium | `create_order` is callable by anon straight through the REST API (the `/api/order` limiter does not cover it); no size limit, no flood limit | Fixed in SQL (034: key 12-64 chars, summary 8 KB, 120 new orders per minute). Not run on a DB |
| S4 | Medium | Function EXECUTE depended on each migration remembering `revoke ... from anon` (static scan: only 5 customer functions and trigger functions lacked it) | Fixed in SQL: 034 revokes PUBLIC/anon on every public function except `create_order, get_order_status, set_order_status, attach_order_to_room, attach_order_to_table`. Re-run that block after adding functions. Not run on a DB |
| S5 | Medium | A cashier could INSERT into `session_items` directly via REST (closed sessions, bypassing the RPC checks and op id). The app never does this | Fixed in SQL (034 drops the policy; add_session_item stays). Not run on a DB |
| S6 | Medium | Offline queue replayed any stored RPC name, under whoever was signed in later, however old | Fixed: replay allow-list (6 RPCs, all idempotent by `p_op`), items are bound to the user who queued them, items older than 12 h become a visible conflict. Unit tests added and run |
| S7 | Medium | Order rate limit keyed on the FIRST `x-forwarded-for` entry (client-controlled) and its map never shrank | Fixed: last entry (set by our proxy), per-IP and global caps, bounded map. Unit tests run; 25 rapid requests returned 429 after the 20th on a local server |
| S8 | Low | `/api/order` did not require a JSON content type (cross-site form POST possible) | Fixed: 415 otherwise (checked with curl) |
| S9 | Medium | No security headers | Fixed: CSP (self + Supabase origin, fonts.googleapis/gstatic, no framing, no plugins), X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, HSTS, `no-store` on admin and API. Checked: headers present on a production build; `/`, `/order`, `/admin` load with zero CSP violations in a headless browser (mock backend) |
| S10 | Info | Dependencies | `npm audit`: 0 vulnerabilities (run, includes dev) |
| S11 | Info | Secrets | No tokens or keys in the repo or in `.next/static` (pattern grep run). The publishable key in `.env.example` is the TEST project's public key. `service_role` is never used |
| S12 | Info | XSS | No user-controlled HTML anywhere: `dangerouslySetInnerHTML` is used only for constant SVG strings; Telegram text is sent without parse_mode; receipts and WhatsApp links are built with React and `encodeURIComponent` |
| S13 | Low | Backup/export | `export_all` is admin-only (checked in SQL, EXECUTE revoked from anon) and now covers every table (M19, with a test) |
| S14 | Medium | Auth tokens live in `localStorage` (readable by any XSS), same as live | Not fixed. Mitigated by the CSP and by S12. Moving to httpOnly cookies needs a server-side auth proxy: roadmap |
| S15 | Low | `app_settings` is readable by anon (the public menu needs brand and theme). It holds brand, tz, expense cap, permission switches, no secrets | Accepted |
| S16 | Low | `set_order_status` / `get_order_status` are guarded only by the order's edit key, which the customer holds: a customer can mark their own order "ready". Same as live. No money effect | Accepted |
| S17 | Low | CSP keeps `'unsafe-inline'` for scripts (Next.js bootstrap without nonces) | Not fixed |
| S18 | Low | Request limiter is in memory per server instance (several instances multiply the limit); the DB cap in S3 still bounds creation | Accepted for a single Node instance |
| S19 | Low | `attach_order_to_*` is not idempotent per order id; only our server holds the secret that can call it | Not fixed |
| S20 | Low | Receipt reprint permission hides the screen; it is not a data lock (staff can read those tables by design) | Documented since M17 |
| S21 | Low | `orders` table has no purge job | Roadmap |
| S22 | Info | Migration 006/007 promoted one hard-coded admin email | Fixed in M23: removed; first admin comes from `bootstrap_admin(email)` (036), EXECUTE revoked from anon and authenticated, so it only runs from the SQL editor. Not run on a DB |
| S24 | Low | White-label contact links and image URLs come from app_settings and end up in `href`/`src` | Sanitised on read and on save: https only, digits-only phone numbers, same-site paths without `//` or `..`, no data: or javascript: URLs (unit tests run). CSP unchanged |
| S25 | Info | Staff usernames still map to `@staff.evo.invalid` (internal, non-routable) and some localStorage keys start with `evo-` | Left as is: renaming would lock out existing staff. Not visible to customers |
| S23 | Info | Login brute force limits come from Supabase Auth, not from this app | Checklist item (keep the default Auth rate limits) |

## Static scans used (repeatable)
- Every table has RLS enabled, no policy for anon except menu, categories, menu_overrides, app_settings (read-only).
- Every `security definer` function sets `search_path`; only `_staff_email` is `security invoker`.
- Every function that writes or reads business data checks `is_staff/is_admin/staff_can/staff_can_opt`, or is internal (EXECUTE revoked) or is one of the five customer functions guarded by an edit key or the `room_attach` hash.
- Direct table writes from the client are limited to: rooms, room_rates, menu tables, app_settings. Each has an RLS policy tied to admin or a cashier permission key.
