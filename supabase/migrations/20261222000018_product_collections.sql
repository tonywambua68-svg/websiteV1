-- OREMITECH: Phase 1 - Customer-use collections system
-- Separates product categories (what a product IS) from collections (who it's for / what it's used for)
-- Depends on: 20261112000000_oremitech_schema.sql, 20261222000017_add_extra_specs_column.sql

-- ---------------------------------------------------------------------------
-- 1. product_collections table
-- Customer-use collections describe WHO a product is suitable for or WHAT
-- the customer wants to accomplish. A product can belong to multiple collections.
-- ---------------------------------------------------------------------------

create table if not exists public.product_collections (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  image_url text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  seo_title text,
  seo_description text,
  seo_focus_keyword text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2. product_collection_links table
-- Junction table linking products to collections using product ID references.
-- No product duplication — one product record, many collection assignments.
-- ---------------------------------------------------------------------------

create table if not exists public.product_collection_links (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  collection_id uuid not null references public.product_collections (id) on delete cascade,
  assigned_at timestamptz not null default now(),
  assigned_by uuid references public.profiles (id),
  unique (product_id, collection_id)
);

-- ---------------------------------------------------------------------------
-- 3. Indexes for performance
-- ---------------------------------------------------------------------------

create index if not exists idx_product_collection_links_product_id
  on public.product_collection_links (product_id);

create index if not exists idx_product_collection_links_collection_id
  on public.product_collection_links (collection_id);

-- ---------------------------------------------------------------------------
-- 4. Enable RLS
-- ---------------------------------------------------------------------------

alter table public.product_collections enable row level security;
alter table public.product_collection_links enable row level security;

-- ---------------------------------------------------------------------------
-- 5. RLS policies
-- Public can read active collections and links; only staff can manage
-- ---------------------------------------------------------------------------

create policy if not exists product_collections_public_read
  on public.product_collections
  for select
  to anon, authenticated
  using (is_active = true);

create policy if not exists product_collection_links_public_read
  on public.product_collection_links
  for select
  to anon, authenticated;

-- Staff write policies (using profiles.role check via auth.uid)
create policy if not exists product_collections_staff_manage
  on public.product_collections
  for all
  to authenticated
  using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid()
        and profiles.role in ('owner', 'manager')
        and profiles.account_status = 'active'
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid()
        and profiles.role in ('owner', 'manager')
        and profiles.account_status = 'active'
    )
  );

create policy if not exists product_collection_links_staff_manage
  on public.product_collection_links
  for all
  to authenticated
  using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid()
        and profiles.role in ('owner', 'manager')
        and profiles.account_status = 'active'
    )
  )
  with check (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid()
        and profiles.role in ('owner', 'manager')
        and profiles.account_status = 'active'
    )
  );

-- ---------------------------------------------------------------------------
-- 6. Update catalogue_products view to include collections
-- ---------------------------------------------------------------------------

create or replace view public.catalogue_products as
select
  p.id,
  p.slug,
  p.name,
  p.model,
  p.description,
  p.selling_price,
  p.comparison_price,
  p.featured,
  p.laptop_condition,
  p.warranty,
  p.processor_manufacturer,
  p.processor_model,
  p.processor_generation,
  p.ram,
  p.ram_type,
  p.storage_capacity,
  p.storage_type,
  p.screen_size,
  p.screen_resolution,
  p.graphics,
  p.operating_system,
  p.keyboard_layout,
  p.battery_condition,
  p.weight,
  p.colour,
  p.seo_title,
  p.seo_description,
  p.seo_focus_keyword,
  p.seo_secondary_keywords,
  p.seo_social_title,
  p.seo_social_description,
  p.published_at,
  p.created_at,
  p.extra_specs,
  b.name as brand_name,
  b.slug as brand_slug,
  c.name as category_name,
  c.slug as category_slug,
  c.menu_group,
  greatest(i.owned_qty - i.reserved_qty, 0) as owned_available,
  greatest(i.supplier_qty - i.supplier_reserved_qty, 0) as supplier_available,
  case
    when greatest(i.owned_qty - i.reserved_qty, 0) > 0 then 'in_stock'
    when greatest(i.supplier_qty - i.supplier_reserved_qty, 0) > 0 then 'supplier'
    else 'unavailable'
  end as availability,
  (
    select im.url from public.product_images im
    where im.product_id = p.id
    order by im.is_primary desc, im.sort_order, im.created_at
    limit 1
  ) as image_url,
  (
    select coalesce(
      jsonb_agg(jsonb_build_object('url', im.url, 'alt', coalesce(im.alt, p.name)) order by im.is_primary desc, im.sort_order),
      '[]'::jsonb
    )
    from public.product_images im
    where im.product_id = p.id
  ) as images,
  (
    select coalesce(
      jsonb_agg(jsonb_build_object(
        'id', v.id, 'label', v.label, 'selling_price', v.selling_price,
        'ram', v.ram, 'storage_capacity', v.storage_capacity
      ) order by v.selling_price),
      '[]'::jsonb
    )
    from public.product_variants v
    where v.product_id = p.id and v.is_active
  ) as variants,
  (
    select coalesce(jsonb_object_agg(s.spec_key, s.spec_value), '{}'::jsonb)
    from public.product_specifications s
    where s.product_id = p.id
  ) as extra_specs,
  (
    select coalesce(
      jsonb_agg(distinct pc.name) filter (where pc.name is not null),
      '[]'::jsonb
    )
    from public.product_collection_links pcl
    join public.product_collections pc on pc.id = pcl.collection_id and pc.is_active = true
    where pcl.product_id = p.id
  ) as collections,
  lower(concat_ws(' ',
    p.name, p.model, p.processor_manufacturer, p.processor_model, p.processor_generation,
    p.ram, p.storage_capacity, p.storage_type, b.name, c.name, p.colour
  )) as search_text
from public.products p
join public.categories c on c.id = p.category_id
left join public.brands b on b.id = p.brand_id
join public.inventory_balances i on i.product_id = p.id
where p.publication_status = 'published'
  and p.deleted_at is null
  and c.is_active = true;

alter view public.catalogue_products set (security_barrier = true, security_invoker = false);
grant select on public.catalogue_products to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 7. Seed customer-use collections
-- ---------------------------------------------------------------------------

insert into public.product_collections (name, slug, description, sort_order, is_active) values
  ('Student Laptops', 'student-laptops', 'Affordable and portable laptops for school and university study', 1, true),
  ('Business Laptops', 'business-laptops', 'Durable, secure and reliable computers for the office', 2, true),
  ('Gaming Laptops', 'gaming-laptops', 'High performance laptops with dedicated graphics for gaming', 3, true),
  ('Workstations', 'workstations', 'Powerful machines for creators, engineers and professionals', 4, true),
  ('Programming & Development', 'programming-development', 'Laptops with sufficient RAM and processor for software development', 5, true),
  ('Everyday Computing', 'everyday-computing', 'General-purpose laptops for home and daily use', 6, true)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- Notes
-- ---------------------------------------------------------------------------
-- 1. product_collections stores customer-use collections (Student Laptops, Business Laptops, etc.)
-- 2. product_collection_links links products to collections via product_id references
-- 3. catalogue_products view now includes collections as a JSONB array of collection names
-- 4. One product can belong to multiple collections — no product duplication
-- 5. RLS policies allow public read access; staff (owner/manager) can manage
