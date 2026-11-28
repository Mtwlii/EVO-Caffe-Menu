-- 033 (M19): export_all covers EVERY business table (it missed dining_tables, table_tabs, table_tab_items, other_income, money_codes, menu_overrides).
-- Admin only, as before. Left out on purpose: app_secrets (password hashes, no API access) and orders.edit_key (per-order secret, restore-sql.js makes fresh ones).
-- A unit test (src/features/backups/lib/export-coverage.test.ts) fails when a migration creates a table that is neither in this list nor in its EXCLUDED list.
-- Needs 017. Safe to re-run.
create or replace function public.export_all() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare t text; res jsonb := jsonb_build_object('exported_at', now(), 'tz', public.biz_tz()); q jsonb;
begin
  if not public.is_admin() then raise exception 'not authorized' using errcode = '42501'; end if;
  foreach t in array array['rooms','room_rates','shifts','room_sessions','room_session_segments','session_items','session_audit','expenses','advances','attendance',
    'stock_items','stock_moves','stock_counts','recipes','menu_costs','sales','sale_items','menu_categories','menu_items','menu_overrides','app_settings','staff_emails','ops_audit','settings_audit',
    'dining_tables','table_tabs','table_tab_items','other_income','money_codes'] loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from public.%I x', t) into q;
    res := res || jsonb_build_object(t, q);
  end loop;
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'status', status, 'summary', summary, 'created_at', created_at)), '[]'::jsonb) into q from orders;
  return res || jsonb_build_object('orders', q);
end $$;
revoke all on function public.export_all() from public, anon;
grant execute on function public.export_all() to authenticated;
