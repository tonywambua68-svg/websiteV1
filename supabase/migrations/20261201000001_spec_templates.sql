-- Category-aware specification templates (reusable, admin-manageable).
-- Values live in existing product_specifications (extra_specs); templates only
-- define which fields each category shows. No duplicate spec storage.

create table if not exists public.spec_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  category_id uuid references public.categories(id) on delete cascade,
  fields jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.spec_templates enable row level security;

drop policy if exists spec_templates_read on public.spec_templates;
create policy spec_templates_read on public.spec_templates for select to anon, authenticated using (is_active or public.current_profile_role() in ('owner','manager'));

drop policy if exists spec_templates_manage on public.spec_templates;
create policy spec_templates_manage on public.spec_templates for all to authenticated
  using (public.current_profile_role() in ('owner','manager'))
  with check (public.current_profile_role() in ('owner','manager'));

grant select on public.spec_templates to anon, authenticated;
grant select, insert, update, delete on public.spec_templates to authenticated;

insert into public.spec_templates (name, category_id, fields)
select v.name, c.id, v.fields::jsonb
from (values
  ('Laptop specifications', 'laptops', '[{"key":"processor_model","label":"CPU"},{"key":"ram","label":"RAM"},{"key":"storage_capacity","label":"Storage"},{"key":"screen_size","label":"Display"},{"key":"graphics","label":"Graphics"},{"key":"operating_system","label":"Operating System"},{"key":"battery_condition","label":"Battery"},{"key":"keyboard_layout","label":"Keyboard"},{"key":"weight","label":"Weight"},{"key":"warranty","label":"Warranty"}]'),
  ('Smartphone specifications', 'smartphones', '[{"key":"processor_model","label":"Chipset"},{"key":"ram","label":"RAM"},{"key":"storage_capacity","label":"Storage"},{"key":"screen_size","label":"Display"},{"key":"graphics","label":"GPU"},{"key":"operating_system","label":"Operating System"},{"key":"battery_condition","label":"Battery"},{"key":"colour","label":"Colour"},{"key":"warranty","label":"Warranty"}]'),
  ('Monitor specifications', 'monitors', '[{"key":"screen_size","label":"Screen Size"},{"key":"screen_resolution","label":"Resolution"},{"key":"colour","label":"Colour"},{"key":"warranty","label":"Warranty"}]'),
  ('Desktop specifications', 'desktops', '[{"key":"processor_model","label":"CPU"},{"key":"ram","label":"RAM"},{"key":"storage_capacity","label":"Storage"},{"key":"graphics","label":"Graphics"},{"key":"operating_system","label":"Operating System"},{"key":"warranty","label":"Warranty"}]'),
  ('Tablet specifications', 'tablets', '[{"key":"screen_size","label":"Display"},{"key":"ram","label":"RAM"},{"key":"storage_capacity","label":"Storage"},{"key":"operating_system","label":"Operating System"},{"key":"battery_condition","label":"Battery"},{"key":"warranty","label":"Warranty"}]'),
  ('Printer specifications', 'printers', '[{"key":"colour","label":"Colour"},{"key":"warranty","label":"Warranty"}]'),
  ('Camera specifications', 'cameras', '[{"key":"screen_size","label":"Display"},{"key":"storage_capacity","label":"Storage"},{"key":"colour","label":"Colour"},{"key":"warranty","label":"Warranty"}]'),
  ('Storage specifications', 'storage-devices', '[{"key":"storage_capacity","label":"Capacity"},{"key":"colour","label":"Colour"},{"key":"warranty","label":"Warranty"}]')
) as v(name, slug, fields)
left join public.categories c on c.slug = v.slug
on conflict (name) do nothing;