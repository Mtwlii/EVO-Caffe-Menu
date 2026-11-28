-- 019 (M7): explicit table grants, for projects with "auto-grant API access" turned OFF.
-- The RLS policies existed but the GRANTs did not, so the REST API answered 403 and the
-- Rooms tab hung (found by the real-login pass). Safe to re-run.
-- app_secrets stays ungranted on purpose: it is readable only by the server secret functions.
grant select on public.rooms, public.room_sessions, public.room_session_segments,
                public.room_rates, public.session_items, public.session_audit,
                public.shifts, public.orders, public.staff_emails
  to authenticated;
-- the admin edits rooms and rates straight through the REST API (policies are "for all to authenticated")
grant insert, update on public.rooms, public.room_rates to authenticated;
-- the customer menu reads the text overrides anonymously
grant select on public.menu_overrides to anon, authenticated;
