-- 018: fixed 15 tables + optional customer name on a sale (new in the Next.js copy, not in live yet)
alter table public.sales add column if not exists customer_name text;
drop function if exists public.create_sale(uuid, text, text, jsonb, text, numeric, text);
create or replace function public.create_sale(p_op uuid, p_kind text, p_label text, p_items jsonb, p_disc_kind text, p_disc_val numeric, p_note text, p_customer text default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare sid smallint; nid bigint; it jsonb; n int; base int := 0; disc int := 0; m record; nm text; pr int; q int; sz smallint;
begin
  if not public.staff_can('sale') then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_op is not null then select id into nid from sales where op_id = p_op; if nid is not null then return nid; end if; end if;
  if p_kind not in ('takeaway','table') then raise exception 'bad kind'; end if;
  if p_kind = 'table' and (coalesce(p_label, '') !~ '^[0-9]{1,2}$' or p_label::int not between 1 and 15) then raise exception 'table 1 to 15'; end if;
  select id into sid from shifts where closed_at is null order by id desc limit 1;
  if sid is null then raise exception 'no open shift'; end if;
  select count(*) into n from jsonb_array_elements(coalesce(p_items, '[]'::jsonb));
  if n < 1 or n > 40 then raise exception 'items 1 to 40'; end if;
  insert into sales (shift_id, actor, kind, label, customer_name, total, note, op_id)
    values (sid, auth.jwt()->>'email', p_kind, left(btrim(coalesce(p_label, '')), 40), nullif(left(btrim(coalesce(p_customer, '')), 40), ''), 0, left(btrim(coalesce(p_note, '')), 120), p_op) returning id into nid;
  for it in select * from jsonb_array_elements(p_items) loop
    q := (it->>'qty')::int; if q is null or q < 1 or q > 50 then raise exception 'bad quantity'; end if;
    if it ? 'menu_item_id' and (it->>'menu_item_id') is not null then
      select * into m from menu_items where id = (it->>'menu_item_id')::bigint;
      if m.id is null or m.hidden or cardinality(m.prices) = 0 then raise exception 'unknown menu item'; end if;
      sz := nullif(it->>'size_idx', '')::smallint;
      if sz is null and cardinality(m.prices) > 1 then raise exception 'size required'; end if;
      if sz is not null and (sz < 1 or sz > cardinality(m.prices)) then raise exception 'bad size'; end if;
      nm := m.name || case when cardinality(m.prices) > 1 then ' (' || sz || ')' else '' end;
      pr := m.prices[coalesce(sz, 1)];
      insert into sale_items (sale_id, name, menu_item_id, size_idx, price, qty) values (nid, left(nm, 60), m.id, sz, pr, q);
    else
      if not public.staff_can('add_items') then raise exception 'not authorized' using errcode = '42501'; end if;
      nm := left(btrim(coalesce(it->>'name', '')), 60); pr := (it->>'price')::int;
      if length(nm) < 1 or pr is null or pr < 0 or pr > 2000 then raise exception 'bad custom item'; end if;
      insert into sale_items (sale_id, name, price, qty) values (nid, nm, pr, q);
    end if;
    base := base + pr * q;
  end loop;
  disc := case when p_disc_kind = 'percent' then round(base * least(greatest(coalesce(p_disc_val, 0), 0), 100) / 100.0)
               when p_disc_kind = 'amount' then least(greatest(coalesce(p_disc_val, 0), 0), base) else 0 end;
  update sales set total = base - disc, discount_amount = disc where id = nid;
  perform ops_log('sale', jsonb_build_object('id', nid, 'shift', sid, 'total', base - disc, 'kind', p_kind));
  return nid;
end $$;
revoke all on function public.create_sale(uuid, text, text, jsonb, text, numeric, text, text) from public, anon;
grant execute on function public.create_sale(uuid, text, text, jsonb, text, numeric, text, text) to authenticated;
