-- 028 (M14): clients counter and optional client name per room session (his desktop software has "Clients Counter" + "Add/Remove Client").
-- clients defaults to 1; the cashier changes it with the +/- buttons. Printed on the receipt and shown in the shift report. Safe to re-run.
alter table public.room_sessions add column if not exists clients smallint not null default 1;
alter table public.room_sessions add column if not exists client_name text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'room_sessions_clients_chk') then
    alter table public.room_sessions add constraint room_sessions_clients_chk check (clients between 1 and 50);
  end if;
end $$;

create or replace function public.set_session_clients(p_session_id uuid, p_clients int, p_name text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.staff_can('start') then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_clients is null or p_clients < 1 or p_clients > 50 then raise exception 'clients 1 to 50'; end if;
  update room_sessions set clients = p_clients, client_name = nullif(left(btrim(coalesce(p_name, '')), 40), '')
   where id = p_session_id and ended_at is null;
  if not found then raise exception 'session closed'; end if;
end $$;
revoke all on function public.set_session_clients(uuid, int, text) from public, anon;
grant execute on function public.set_session_clients(uuid, int, text) to authenticated;
