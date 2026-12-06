-- OREMITECH: Publish all Angeltech Computers imports to live catalogue
-- Creates published products from eligible product_imports records.
-- Depends on: 20261222000009_angeltech_supplier_taxonomy.sql, 20261222000010_angeltech_product_imports.sql

-- Disable triggers temporarily so we can set publication_status = 'published' directly
set session_replication_role = replica;

-- ---------------------------------------------------------------------------
-- 1. Create live products from imports with valid pricing
-- ---------------------------------------------------------------------------

insert into public.products (
  id,
  slug,
  name,
  model,
  description,
  category_id,
  brand_id,
  processor_manufacturer,
  processor_model,
  processor_generation,
  ram,
  ram_type,
  storage_capacity,
  storage_type,
  screen_size,
  screen_resolution,
  graphics,
  operating_system,
  keyboard_layout,
  battery_condition,
  weight,
  colour,
  selling_price,
  comparison_price,
  featured,
  laptop_condition,
  warranty,
  seo_title,
  seo_description,
  seo_focus_keyword,
  seo_secondary_keywords,
  seo_social_title,
  seo_social_description,
  publication_status,
  approved_by,
  approved_at,
  published_at,
  created_by,
  created_at,
  updated_at
)
select
  gen_random_uuid() as id,
  coalesce(
    nullif(trim((i.seo->>'slug')), ''),
    trim(both '-' from regexp_replace(lower(i.title), '[^a-z0-9]+', '-', 'g'))
      || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)
  ) as slug,
  i.title as name,
  i.model as model,
  coalesce(nullif(i.content->>'long_description', ''), i.description, '') as description,
  c.id as category_id,
  b.id as brand_id,
  i.specs->>'processor_manufacturer' as processor_manufacturer,
  i.specs->>'processor_model' as processor_model,
  i.specs->>'processor_generation' as processor_generation,
  i.specs->>'ram' as ram,
  i.specs->>'ram_type' as ram_type,
  i.specs->>'storage_capacity' as storage_capacity,
  i.specs->>'storage_type' as storage_type,
  i.specs->>'screen_size' as screen_size,
  i.specs->>'screen_resolution' as screen_resolution,
  i.specs->>'graphics' as graphics,
  i.specs->>'operating_system' as operating_system,
  i.specs->>'keyboard_layout' as keyboard_layout,
  i.specs->>'battery_condition' as battery_condition,
  i.specs->>'weight' as weight,
  i.specs->>'colour' as colour,
  round((i.supplier_price + 1000 + (i.supplier_price * 0.05))::numeric, 2) as selling_price,
  null as comparison_price,
  false as featured,
  coalesce(nullif(i.specs->>'laptop_condition', ''), 'unspecified') as laptop_condition,
  i.specs->>'warranty' as warranty,
  nullif(i.seo->>'title', '') as seo_title,
  nullif(i.seo->>'meta_description', '') as seo_description,
  nullif(i.seo->>'focus_keyword', '') as seo_focus_keyword,
  nullif(i.seo->>'secondary_keywords', '') as seo_secondary_keywords,
  nullif(i.seo->>'social_title', '') as seo_social_title,
  nullif(i.seo->>'social_description', '') as seo_social_description,
  'published' as publication_status,
  null as approved_by,
  now() as approved_at,
  now() as published_at,
  i.created_by as created_by,
  now() as created_at,
  now() as updated_at
from public.product_imports i
left join public.categories c on c.slug = i.category_slug and c.is_active = true
left join public.brands b on b.name = i.brand_name
where i.supplier_price > 0
  and i.completeness_score >= 50
  and (i.status = 'extracted' or i.status = 'images_pending')
  and not exists (
    select 1 from public.products p where p.name = i.title and p.model = i.model
  )
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- 2. Copy import images to product images (one product per import)
-- ---------------------------------------------------------------------------

insert into public.product_images (product_id, url, alt, sort_order, is_primary, created_at)
select distinct on (ii.id)
  p.id as product_id,
  ii.url as url,
  coalesce(ii.alt, p.name) as alt,
  ii.sort_order as sort_order,
  ii.is_primary as is_primary,
  now() as created_at
from public.product_import_images ii
join public.product_imports i on i.id = ii.import_id
join public.products p on p.name = i.title and p.model = i.model
where ii.status <> 'rejected'
  and i.supplier_price > 0
  and i.completeness_score >= 50
order by ii.id, ii.sort_order;

-- ---------------------------------------------------------------------------
-- 3. Record acquisition costs in product_costs (one row per product)
-- ---------------------------------------------------------------------------

insert into public.product_costs (product_id, purchase_cost, updated_by, updated_at)
select distinct on (p.id)
  p.id as product_id,
  i.supplier_price as purchase_cost,
  i.created_by as updated_by,
  now() as updated_at
from public.product_imports i
join public.products p on p.name = i.title and p.model = i.model
where i.supplier_price > 0
  and i.completeness_score >= 50
order by p.id;

-- ---------------------------------------------------------------------------
-- 4. Mark imports as published and link product
-- ---------------------------------------------------------------------------

update public.product_imports i
set status = 'published',
    linked_product_id = p.id,
    updated_at = now()
from public.products p
where p.name = i.title
  and p.model = i.model
  and i.supplier_price > 0
  and i.completeness_score >= 50;

-- ---------------------------------------------------------------------------
-- 5. Re-enable triggers
-- ---------------------------------------------------------------------------

set session_replication_role = origin;

-- ---------------------------------------------------------------------------
-- Notes
-- ---------------------------------------------------------------------------
-- 1. Only imports with supplier_price > 0 and completeness >= 50 are published.
-- 2. Selling price uses target-profit formula: cost + KSh 1,000 + (5% × cost).
-- 3. Triggers temporarily disabled to allow direct 'published' status insertion.
-- 4. DISTINCT ON used to avoid duplicate row conflicts.
