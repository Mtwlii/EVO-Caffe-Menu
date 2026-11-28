# Backups and restore

Two ways to get a full copy of the data (all business tables, no secrets):

1. In the app: Reports tab, button "نسخة احتياطية كاملة (JSON)" (admin only, calls RPC `export_all`).
2. Scheduled: `scripts/backup.js` (Node 18+, no packages).

## Scheduled backup
Create a dedicated admin account just for backups, then run daily (cron, or any scheduler your host has):

    SUPABASE_URL=https://<project>.supabase.co \
    SUPABASE_ANON_KEY=<publishable key> \
    BACKUP_EMAIL=<admin email> BACKUP_PASSWORD=<password> \
    node scripts/backup.js ./backups

It writes `backups/evo-backup-YYYY-MM-DD.json` and keeps the last 30 files. Keep the password in the host's secret store, never in the repo. Copy the files off the server (another disk, cloud drive).

Example cron line (Hostinger VPS): `15 3 * * * cd /var/www/evo && env $(cat .backup.env | xargs) node scripts/backup.js /var/backups/evo`

## Restore
Only into an EMPTY database that already has migrations 001-022 applied:

    node scripts/restore-sql.js backups/evo-backup-2026-11-28.json > restore.sql

Paste `restore.sql` into the SQL editor (or `psql -f restore.sql`). Rehearse first on a scratch schema: `node scripts/restore-sql.js file.json scratch`. Restored orders get new tracking keys (old customer tracking links stop working, by design).

## Moving off Supabase
The backup JSON is plain table rows. After creating the schema from `supabase/migrations/*.sql` on any Postgres, `restore.sql` loads it. See docs/MIGRATION.md.

Coverage: export_all lists every business table (migration 033). Not exported by design: app_secrets and orders.edit_key. A unit test keeps the list complete.
restore-sql.js also resets every id sequence after the inserts (M20).
