-- Customer menu in the database. Run after 011. Safe to re-run (seeds only when empty).
create table if not exists public.menu_categories (
  id text primary key check (id ~ '^[a-z0-9_-]{1,40}$'),
  name_ar text not null, name_en text not null default '',
  sort int not null default 0, hidden boolean not null default false
);
create table if not exists public.menu_items (
  id bigint generated always as identity primary key,
  category_id text not null references public.menu_categories(id) on update cascade on delete cascade,
  kind text not null default 'item' check (kind in ('item','sub','extra')),
  name text not null check (length(name) between 1 and 120),
  descr text not null default '',
  prices int[] not null default '{}' check (cardinality(prices) <= 4),
  image_url text not null default '',
  sort int not null default 0,
  hidden boolean not null default false,
  out_of_stock boolean not null default false,
  highlight boolean not null default false,
  updated_at timestamptz not null default now()
);
create index if not exists menu_items_cat on public.menu_items(category_id, sort);
alter table public.menu_categories enable row level security;
alter table public.menu_items enable row level security;
drop policy if exists "menu cat read" on public.menu_categories;
drop policy if exists "menu cat admin" on public.menu_categories;
drop policy if exists "menu item read" on public.menu_items;
drop policy if exists "menu item admin" on public.menu_items;
create policy "menu cat read" on public.menu_categories for select to anon, authenticated using (true);
create policy "menu cat admin" on public.menu_categories for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "menu item read" on public.menu_items for select to anon, authenticated using (true);
create policy "menu item admin" on public.menu_items for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.menu_categories, public.menu_items to anon, authenticated;
grant insert, update, delete on public.menu_categories, public.menu_items to authenticated;

-- M23: the EVO menu seed moved to supabase/seed/evo_menu.sql (optional). A fresh project starts with an empty menu.

-- carry over price/hidden/out-of-stock edits already made in the old overrides table (first run only)
update public.menu_items m set
  prices = coalesce((select o.prices::int[] from public.menu_overrides o where o.item_key = m.name || '|' || array_to_string(m.prices,'/') and o.prices is not null), m.prices),
  hidden = coalesce((select o.hidden from public.menu_overrides o where o.item_key = m.name || '|' || array_to_string(m.prices,'/')), m.hidden),
  out_of_stock = coalesce((select o.out_of_stock from public.menu_overrides o where o.item_key = m.name || '|' || array_to_string(m.prices,'/')), m.out_of_stock)
where m.kind in ('item','extra') and m.updated_at > now() - interval '1 minute';

-- short names for the category tabs (the tab label differs from the section heading in the original page)
alter table public.menu_categories add column if not exists nav_ar text not null default '';
update public.menu_categories set nav_ar = 'قهوة ساخنة' where id = 'hot-coffee' and nav_ar = '';
update public.menu_categories set nav_ar = 'إسبريسو' where id = 'espresso' and nav_ar = '';
update public.menu_categories set nav_ar = 'مشروبات ساخنة' where id = 'hot-drinks' and nav_ar = '';
update public.menu_categories set nav_ar = 'حليب ساخن' where id = 'hot-milk' and nav_ar = '';
update public.menu_categories set nav_ar = 'قهوة باردة' where id = 'ice-coffee' and nav_ar = '';
update public.menu_categories set nav_ar = 'فرابيه' where id = 'frappe' and nav_ar = '';
update public.menu_categories set nav_ar = 'ماتشا' where id = 'matcha' and nav_ar = '';
update public.menu_categories set nav_ar = 'عصائر' where id = 'juice' and nav_ar = '';
update public.menu_categories set nav_ar = 'ميكس صودا' where id = 'soda' and nav_ar = '';
update public.menu_categories set nav_ar = 'سموزي' where id = 'smoothie' and nav_ar = '';
update public.menu_categories set nav_ar = 'ميلك شيك' where id = 'milkshake' and nav_ar = '';
update public.menu_categories set nav_ar = 'وافل' where id = 'waffle' and nav_ar = '';
update public.menu_categories set nav_ar = 'حلويات' where id = 'desserts' and nav_ar = '';
update public.menu_categories set nav_ar = 'غازية' where id = 'soft' and nav_ar = '';
update public.menu_categories set nav_ar = 'زبادي' where id = 'yogurt' and nav_ar = '';
