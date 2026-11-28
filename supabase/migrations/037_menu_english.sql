-- 037: optional English text for menu items (display only). Run after 036. Safe to re-run.
-- Orders, stock, recipes and sales keep keying on menu_items.name (the canonical name); name_en / descr_en are only what an English screen shows.
-- menu_categories already has name_en (012).
alter table public.menu_items add column if not exists name_en text not null default '' check (length(name_en) <= 120);
alter table public.menu_items add column if not exists descr_en text not null default '' check (length(descr_en) <= 400);
