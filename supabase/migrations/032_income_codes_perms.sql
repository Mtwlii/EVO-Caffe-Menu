-- 032 (M18): other income + expense/income codes + the new cashier permission keys (owner 29963785).
-- Needs 014 (expenses), 017 (dashboard, shift_totals, log_expense), 024, 025, 031 (staff_can_opt). Safe to re-run.
-- Permission keys added: income (ON by default, like expense), rates_edit, rooms_edit, reports_view, stock_reports, codes_edit (all OFF by default, staff_can_opt).

-- ---- codes: the admin's list of expense categories and other-income categories ----
create table if not exists public.money_codes (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('expense', 'income')),
  name text not null check (length(btrim(name)) between 1 and 40),
  active boolean not null default true, created_at timestamptz not null default now(),
  unique (kind, name));
alter table public.money_codes enable row level security;
drop policy if exists "money_codes read" on public.money_codes;
create policy "money_codes read" on public.money_codes for select to authenticated using (public.is_staff());
grant select on public.money_codes to authenticated;
create or replace function public.money_code_save(p_id bigint, p_kind text, p_name text, p_active boolean default true) returns bigint
language plpgsql security definer set search_path = public as $$
declare nid bigint;
begin
  if not public.staff_can_opt('codes_edit') then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_kind not in ('expense', 'income') then raise exception 'bad kind'; end if;
  if length(btrim(coalesce(p_name, ''))) < 1 then raise exception 'name required'; end if;
  if p_id is null then
    insert into money_codes (kind, name) values (p_kind, btrim(p_name)) on conflict (kind, name) do update set active = true returning id into nid;
  else
    update money_codes set name = btrim(p_name), active = coalesce(p_active, true) where id = p_id returning id into nid;
  end if;
  perform ops_log('money_code', jsonb_build_object('id', nid, 'kind', p_kind, 'name', btrim(p_name), 'active', coalesce(p_active, true)));
  return nid;
end $$;
revoke all on function public.money_code_save(bigint, text, text, boolean) from public, anon;
grant execute on function public.money_code_save(bigint, text, text, boolean) to authenticated;

-- ---- expenses get an optional category (a snapshot of the code name, so renaming a code never rewrites old rows) ----
alter table public.expenses add column if not exists category text;
drop function if exists public.log_expense(int, text, uuid);
create or replace function public.log_expense(p_amount int, p_reason text, p_op uuid default null, p_category text default null) returns bigint
language plpgsql security definer set search_path = public as $$
declare sid smallint; cap int; nid bigint; cat text := nullif(btrim(coalesce(p_category, '')), '');
begin
  if not public.staff_can('expense') then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_op is not null then select id into nid from expenses where op_id = p_op; if nid is not null then return nid; end if; end if;
  select id into sid from shifts where closed_at is null order by id desc limit 1;
  if sid is null then raise exception 'no open shift'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'bad amount'; end if;
  if cat is not null and not exists (select 1 from money_codes where kind = 'expense' and name = cat and active) then raise exception 'unknown category'; end if;
  select coalesce((value->>'expense_cap')::int, 500) into cap from app_settings where key = 'config';
  if not public.is_admin() and cap > 0 and p_amount > cap then raise exception 'above the cashier limit of %', cap; end if;
  insert into expenses (shift_id, amount, reason, actor, op_id, category) values (sid, p_amount, btrim(p_reason), auth.jwt()->>'email', p_op, cat) returning id into nid;
  perform ops_log('expense', jsonb_build_object('id', nid, 'shift', sid, 'amount', p_amount, 'reason', btrim(p_reason), 'category', cat));
  return nid;
end $$;
revoke all on function public.log_expense(int, text, uuid, text) from public, anon;
grant execute on function public.log_expense(int, text, uuid, text) to authenticated;
create or replace function public.shift_expenses_json(p_shift_id smallint) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'expenses', coalesce((select sum(amount) from expenses where shift_id = p_shift_id and voided_at is null), 0),
    'expenses_list', coalesce((select jsonb_agg(jsonb_build_object('amount', amount, 'reason', reason, 'category', category, 'by', actor, 'at', at) order by id)
                               from expenses where shift_id = p_shift_id and voided_at is null), '[]'::jsonb))
$$;

-- ---- other income (money in that is not a room or a sale: tips jar refill, a sold controller, a tournament fee ...) ----
create table if not exists public.other_income (
  id bigint generated always as identity primary key,
  shift_id smallint not null references public.shifts(id),
  amount int not null check (amount > 0 and amount <= 1000000),
  category text, note text not null check (length(btrim(note)) between 2 and 120),
  at timestamptz not null default now(), actor text, op_id uuid,
  voided_at timestamptz, voided_by text, void_reason text);
create index if not exists other_income_shift on public.other_income (shift_id);
create unique index if not exists other_income_op on public.other_income (op_id) where op_id is not null;
alter table public.other_income enable row level security;
drop policy if exists "other_income read" on public.other_income;
create policy "other_income read" on public.other_income for select to authenticated using (public.is_staff());
grant select on public.other_income to authenticated;
create or replace function public.log_income(p_amount int, p_note text, p_category text default null, p_op uuid default null) returns bigint
language plpgsql security definer set search_path = public as $$
declare sid smallint; nid bigint; cat text := nullif(btrim(coalesce(p_category, '')), '');
begin
  if not public.staff_can('income') then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_op is not null then select id into nid from other_income where op_id = p_op; if nid is not null then return nid; end if; end if;
  select id into sid from shifts where closed_at is null order by id desc limit 1;
  if sid is null then raise exception 'no open shift'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'bad amount'; end if;
  if length(btrim(coalesce(p_note, ''))) < 2 then raise exception 'note required'; end if;
  if cat is not null and not exists (select 1 from money_codes where kind = 'income' and name = cat and active) then raise exception 'unknown category'; end if;
  insert into other_income (shift_id, amount, category, note, actor, op_id) values (sid, p_amount, cat, btrim(p_note), auth.jwt()->>'email', p_op) returning id into nid;
  perform ops_log('income', jsonb_build_object('id', nid, 'shift', sid, 'amount', p_amount, 'category', cat, 'note', btrim(p_note)));
  return nid;
end $$;
create or replace function public.void_income(p_id bigint, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not authorized' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_reason, ''))) < 2 then raise exception 'reason required'; end if;
  update other_income set voided_at = now(), voided_by = auth.jwt()->>'email', void_reason = btrim(p_reason) where id = p_id and voided_at is null
    and shift_id in (select id from shifts where closed_at is null);
  if not found then raise exception 'income not found or its shift is closed'; end if;
  perform ops_log('income_void', jsonb_build_object('id', p_id, 'reason', btrim(p_reason)));
end $$;
revoke all on function public.log_income(int, text, text, uuid), public.void_income(bigint, text) from public, anon;
grant execute on function public.log_income(int, text, text, uuid), public.void_income(bigint, text) to authenticated;
create or replace function public.shift_income_json(p_shift_id smallint) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'other_income', coalesce((select sum(amount) from other_income where shift_id = p_shift_id and voided_at is null), 0),
    'income_list', coalesce((select jsonb_agg(jsonb_build_object('amount', amount, 'note', note, 'category', category, 'by', actor, 'at', at) order by id)
                             from other_income where shift_id = p_shift_id and voided_at is null), '[]'::jsonb))
$$;
revoke all on function public.shift_income_json(smallint) from public, anon;
grant execute on function public.shift_income_json(smallint) to authenticated;

-- ---- shift totals: other income is cash in the drawer ----
create or replace function public.shift_totals(p_shift_id smallint)
returns jsonb language sql security definer set search_path = public as $$
  with s as (
    select jsonb_build_object(
      'sessions', count(*),
      'minutes', coalesce(sum(extract(epoch from (ended_at - started_at))/60),0)::int,
      'time_amount', coalesce(sum(time_amount),0),
      'items_amount', coalesce(sum(items_amount),0),
      'discount_amount', coalesce(sum(discount_amount),0),
      'service_amount', coalesce(sum(service_amount),0),
      'total', coalesce(sum(amount),0),
      'collected_at_close', coalesce(sum(amount - deposit_amount),0),
      'deposits_received', (select coalesce(sum(deposit_amount),0) from room_sessions where deposit_shift_id = p_shift_id)) as j
    from room_sessions where ended_at is not null and shift_id = p_shift_id)
  select s.j || public.shift_expenses_json(p_shift_id) || public.shift_sales_json(p_shift_id) || public.shift_stock_json(p_shift_id) || public.shift_income_json(p_shift_id) || jsonb_build_object('expected_cash',
    (s.j->>'collected_at_close')::int + (s.j->>'deposits_received')::int + (public.shift_sales_json(p_shift_id)->>'sales_total')::int + (public.shift_income_json(p_shift_id)->>'other_income')::int - (public.shift_expenses_json(p_shift_id)->>'expenses')::int)
  from s;
$$;

-- ---- reports: the cashier toggle reports_view opens the dashboard and the cancelled-tables list; other income and categories are included ----
create or replace function public.dashboard(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare tz text := public.biz_tz(); h int := public.biz_day_start(); res jsonb;
begin
  if not public.staff_can_opt('reports_view') then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then raise exception 'bad range'; end if;
  with
  ses as (select s.*, ((s.ended_at at time zone tz) - make_interval(hours => h))::date as d from room_sessions s where s.ended_at is not null),
  sa as (select s.*, ((s.at at time zone tz) - make_interval(hours => h))::date as d from sales s where s.voided_at is null),
  ex as (select e.*, ((e.at at time zone tz) - make_interval(hours => h))::date as d from expenses e where e.voided_at is null),
  oi as (select o.*, ((o.at at time zone tz) - make_interval(hours => h))::date as d from other_income o where o.voided_at is null),
  days as (
    select g::date as day,
      coalesce((select sum(amount) from ses where ses.d = g::date), 0) as rooms,
      coalesce((select count(*) from ses where ses.d = g::date), 0) as sessions,
      coalesce((select sum(total) from sa where sa.d = g::date), 0) as sales,
      coalesce((select sum(e.amount) from ex e where e.d = g::date), 0) as expenses,
      coalesce((select sum(o.amount) from oi o where o.d = g::date), 0) as income,
      coalesce((select sum(i.cost) from session_items i join ses on ses.id = i.session_id where i.voided_at is null and ses.d = g::date), 0)
        + coalesce((select sum(si.cost) from sale_items si join sa on sa.id = si.sale_id where sa.d = g::date), 0) as cost
    from generate_series(p_from, p_to, interval '1 day') g),
  top as (
    select name, sum(qty) qty, sum(price * qty) revenue, sum(cost) cost from (
      select i.name, i.qty, i.price, i.cost from session_items i join ses on ses.id = i.session_id where i.voided_at is null and ses.d between p_from and p_to
      union all select si.name, si.qty, si.price, si.cost from sale_items si join sa on sa.id = si.sale_id where sa.d between p_from and p_to) u
    group by name order by sum(price * qty) desc limit 10),
  hrs as (
    select hr, sum(v) revenue, count(*) n from (
      select extract(hour from (ended_at at time zone tz))::int hr, amount v from ses where ses.d between p_from and p_to
      union all select extract(hour from (sa.at at time zone tz))::int, total from sa where sa.d between p_from and p_to) u group by hr order by hr),
  rms as (
    select r.name, count(*) sessions, coalesce(sum((select sum(extract(epoch from (g.ended_at - g.started_at)) / 60) from room_session_segments g where g.session_id = ses.id)), 0)::int minutes, sum(ses.amount) amount
    from ses join rooms r on r.id = ses.room_id where ses.d between p_from and p_to group by r.name order by sum(ses.amount) desc),
  csh as (
    select who, sum(n) n, sum(amount) amount from (
      select coalesce(closed_by, '?') who, 1 n, amount from ses where ses.d between p_from and p_to
      union all select coalesce(actor, '?'), 1, total from sa where sa.d between p_from and p_to) u group by who order by sum(amount) desc)
  select jsonb_build_object(
    'tz', tz, 'day_start_hour', h,
    'days', (select jsonb_agg(jsonb_build_object('day', day, 'rooms', rooms, 'sessions', sessions, 'sales', sales, 'revenue', rooms + sales, 'expenses', expenses, 'income', income, 'cost', cost, 'profit', rooms + sales + income - expenses - cost) order by day) from days),
    'top_items', coalesce((select jsonb_agg(to_jsonb(top)) from top), '[]'::jsonb),
    'hours', coalesce((select jsonb_agg(to_jsonb(hrs)) from hrs), '[]'::jsonb),
    'rooms', coalesce((select jsonb_agg(to_jsonb(rms)) from rms), '[]'::jsonb),
    'expense_cats', coalesce((select jsonb_agg(jsonb_build_object('cat', coalesce(nullif(category, ''), 'بدون تصنيف'), 'n', n, 'amount', amount) order by amount desc) from (
        select category, count(*) n, sum(amount) amount from ex where ex.d between p_from and p_to group by category) q), '[]'::jsonb),
    'income_cats', coalesce((select jsonb_agg(jsonb_build_object('cat', coalesce(nullif(category, ''), 'بدون تصنيف'), 'n', n, 'amount', amount) order by amount desc) from (
        select category, count(*) n, sum(amount) amount from oi where oi.d between p_from and p_to group by category) q), '[]'::jsonb),
    'cashiers', coalesce((select jsonb_agg(to_jsonb(csh)) from csh), '[]'::jsonb)) into res;
  return res;
end $$;

create or replace function public.cancelled_tabs(p_from date, p_to date) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.staff_can_opt('reports_view') then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then raise exception 'bad range'; end if;
  return coalesce((select jsonb_agg(x order by x->>'closed_at' desc) from (
    select jsonb_build_object('table_no', t.table_no, 'customer', t.customer_name, 'opened_at', t.opened_at, 'closed_at', t.closed_at,
             'closed_by', t.closed_by, 'reason', t.cancel_reason,
             'unpaid_total', coalesce((select sum(i.price * i.qty) from table_tab_items i where i.tab_id = t.id and i.voided_at is null), 0)) x
      from table_tabs t where t.cancelled and public.biz_day(t.closed_at) between p_from and p_to) q), '[]'::jsonb);
end $$;

-- ---- price lists: cashier with rates_edit; rooms: cashier with rooms_edit may only rename (name, code) ----
drop policy if exists "room_rates admin ins" on public.room_rates; drop policy if exists "room_rates admin upd" on public.room_rates;
create policy "room_rates admin ins" on public.room_rates for insert to authenticated with check (public.staff_can_opt('rates_edit'));
create policy "room_rates admin upd" on public.room_rates for update to authenticated using (public.staff_can_opt('rates_edit')) with check (public.staff_can_opt('rates_edit'));
drop policy if exists "rooms admin upd" on public.rooms;
create policy "rooms admin upd" on public.rooms for update to authenticated using (public.staff_can_opt('rooms_edit')) with check (public.staff_can_opt('rooms_edit'));
create or replace function public.rooms_cashier_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() and (to_jsonb(new) - 'name' - 'code') is distinct from (to_jsonb(old) - 'name' - 'code') then
    raise exception 'only the admin can change the type, VIP, order or archive a room' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists rooms_cashier_guard on public.rooms;
create trigger rooms_cashier_guard before update on public.rooms for each row execute function public.rooms_cashier_guard();

-- ---- stock reports: the moves log and count differences ----
drop policy if exists "stock_moves read" on public.stock_moves; drop policy if exists "stock_counts read" on public.stock_counts;
create policy "stock_moves read" on public.stock_moves for select to authenticated using (public.staff_can_opt('stock_reports'));
create policy "stock_counts read" on public.stock_counts for select to authenticated using (public.staff_can_opt('stock_reports'));

-- ---- permission keys ----
create or replace function public.set_cashier_perms(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare k text; clean jsonb := '{}'::jsonb;
begin
  if not public.is_admin() then raise exception 'not authorized' using errcode = '42501'; end if;
  foreach k in array array['start','pause','tier','vip','void','add_items','deposit','carry_over','close','shift','attendance','expense','advance','stock_move','stock_count','sale',
                           'reprint','move','cancel','charge','discount','menu_edit','menu_delete','stock_edit',
                           'income','rates_edit','rooms_edit','reports_view','stock_reports','codes_edit'] loop
    if p ? k then clean := clean || jsonb_build_object(k, (p->>k)::boolean); end if;
  end loop;
  update app_settings set value = jsonb_set(value, '{cashier_perms}', clean, true), updated_at = now() where key = 'config';
end $$;
