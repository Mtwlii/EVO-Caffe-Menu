-- 029 (M14 fix): new Supabase projects have auto-grant OFF, so inserts through the API fail with
-- "permission denied for sequence rooms_id_seq" (42501), same class as 019. Grant every sequence, now and for future ones.
-- Safe to re-run. Anon gets nothing.
grant usage, select on all sequences in schema public to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
