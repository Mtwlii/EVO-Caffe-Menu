-- 025 (M11): dynamic rooms. Rooms are never deleted: "remove" = archive (active=false + archived_at), history keeps the room name.
-- Writes to rooms and room_rates are already admin-only by RLS (007); this adds the guards:
--  * a room with an open session cannot be archived (any path: UI, REST, SQL editor as authenticated)
--  * new room types beyond ps4/ps5 are allowed (the type list lives in Settings > room_types)
--  * a room code (what customers type) is unique among ACTIVE rooms
-- Safe to re-run.

alter table public.rooms add column if not exists archived_at timestamptz;
alter table public.room_rates drop constraint if exists room_rates_room_type_check;
alter table public.room_rates add constraint room_rates_room_type_check check (room_type ~ '^[a-z0-9_-]{1,20}$');

create or replace function public.rooms_archive_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.active and not new.active then
    if exists (select 1 from room_sessions where room_id = old.id and ended_at is null) then
      raise exception 'close the open account first';
    end if;
    new.archived_at := now();
  elsif not old.active and new.active then
    new.archived_at := null;
  end if;
  return new;
end $$;
drop trigger if exists rooms_archive_guard on public.rooms;
create trigger rooms_archive_guard before update on public.rooms for each row execute function public.rooms_archive_guard();

do $$ begin
  create unique index if not exists rooms_code_active on public.rooms (code) where active and code is not null;
exception when unique_violation then
  raise notice 'rooms_code_active not created: two active rooms share a code, fix the codes and re-run';
end $$;
revoke delete, truncate on public.rooms from authenticated;
