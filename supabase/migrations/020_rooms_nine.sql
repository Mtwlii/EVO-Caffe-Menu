-- 020 (M7): nine PS rooms (owner request: "خليهم ٩ غرف").
-- Idempotent: adds whichever room codes 1..9 are missing, leaves existing rooms untouched.
-- Names, type (ps4/ps5) and rates are edited in the admin (rates live in room_rates, 004).
insert into public.rooms (name, rate_per_hour, sort, room_type, code, active)
select 'غرفة ' || n, 40, n, 'ps4', n::text, true
  from generate_series(1, 9) n
 where not exists (select 1 from public.rooms r where r.code = n::text);

-- make sure every room type x controllers x VIP combination has a price row
-- (falls back to the live seed: 40 for 2 controllers, 60 for 4) so the admin never shows a blank price.
insert into public.room_rates (room_type, controllers, vip, hourly_price)
select t.room_type, c.controllers, v.vip,
       coalesce((select r.hourly_price from public.room_rates r
                  where r.room_type = t.room_type and r.controllers = c.controllers and r.vip = v.vip),
                case c.controllers when 2 then 40 else 60 end)
  from (select distinct room_type from public.room_rates union select 'ps4' union select 'ps5') t
  cross join (values (2::smallint), (4::smallint)) c(controllers)
  cross join (values (false), (true)) v(vip)
 where not exists (select 1 from public.room_rates r
                    where r.room_type = t.room_type and r.controllers = c.controllers and r.vip = v.vip);
