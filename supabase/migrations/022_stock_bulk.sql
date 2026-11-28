-- 022 (M7): bulk stock entry / opening balance ("أدخل البضاعة اللي عندي كلها وأبدأ أتابع الاستهلاك").
-- p_lines: [{name, qty, unit?, min?, cost?}]  (the admin UI sends one object per pasted line)
-- p_mode 'add' adds qty to what is there (وارد), 'set' makes qty the actual balance (adjust to a count).
-- Items are matched by name (case-insensitive) and created when missing.
create or replace function public.stock_bulk(p_lines jsonb, p_mode text default 'add')
returns jsonb language plpgsql security definer set search_path = public as $$
declare it jsonb; n int; done int := 0; skipped int := 0; nm text; u text; q numeric; mn numeric; c numeric; iid bigint; cur numeric; d numeric;
begin
  if not public.staff_can('stock_move') then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_mode not in ('add', 'set') then raise exception 'bad mode'; end if;
  select count(*) into n from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb));
  if n < 1 or n > 200 then raise exception 'lines 1 to 200'; end if;
  for it in select * from jsonb_array_elements(p_lines) loop
    nm := left(btrim(coalesce(it->>'name', '')), 80);
    if nm = '' then skipped := skipped + 1; continue; end if;
    u := left(btrim(coalesce(it->>'unit', '')), 20);
    q := coalesce((it->>'qty')::numeric, 0);
    if q < 0 or q > 1000000 then raise exception 'bad quantity for %', nm; end if;
    mn := nullif(it->>'min', '')::numeric; c := nullif(it->>'cost', '')::numeric;
    select id, stock_items.qty into iid, cur from stock_items where lower(btrim(name)) = lower(nm) limit 1;
    if iid is null then
      insert into stock_items (name, unit, qty, min_level, cost)
        values (nm, coalesce(nullif(u, ''), 'قطعة'), 0, greatest(coalesce(mn, 0), 0), greatest(coalesce(c, 0), 0))
        returning id into iid;
      cur := 0;
    else
      update stock_items
         set unit = coalesce(nullif(u, ''), unit),
             min_level = coalesce(mn, min_level),
             cost = coalesce(c, cost)
       where id = iid;
    end if;
    d := case when p_mode = 'set' then q - cur else q end;
    if d <> 0 then
      update stock_items set qty = qty + d where id = iid;
      insert into stock_moves (item_id, delta, kind, note, actor)
        values (iid, d, case when p_mode = 'set' then 'adjust' else 'in' end, 'رصيد افتتاحي', coalesce(auth.jwt()->>'email', 'staff'));
    end if;
    done := done + 1;
  end loop;
  perform public.ops_log('stock_bulk', jsonb_build_object('mode', p_mode, 'items', done, 'skipped', skipped));
  return jsonb_build_object('items', done, 'skipped', skipped, 'mode', p_mode);
end $$;
revoke all on function public.stock_bulk(jsonb, text) from public, anon;
grant execute on function public.stock_bulk(jsonb, text) to authenticated;
