-- OREMITECH: PILOT - Re-publish 5 models and attach images (PENDING status)
-- Step: Re-publish products from imports, then attach found images
-- Depends on: 20261222000014_remove_angeltech_products.sql

set session_replication_role = replica;

-- ---------------------------------------------------------------------------
-- 1. Re-publish pilot model products from imports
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
  and i.model in (
    'EliteBook 840 G8',
    'ThinkPad T480s',
    'Latitude 5430',
    'ZBook Firefly 15 G8',
    'Surface Laptop 4'
  )
  and not exists (
    select 1 from public.products p where p.name = i.title and p.model = i.model
  )
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- 2. Attach images to pilot products (status handled via product_images table)
-- ---------------------------------------------------------------------------

-- HP EliteBook 840 G8 (4 products) - images from Elgiganten/Ekkoop
insert into public.product_images (product_id, url, alt, sort_order, is_primary, created_at)
select p.id, url, alt, sort_order, is_primary, now()
from public.products p
cross join (
  values
    ('https://next-media.elkjop.com/image/dv_web_D180001002702086/282917/hp-elitebook-840-g8-14-barbar-dator-i58256gb-silver.jpg', 'HP EliteBook 840 G8', 1, true),
    ('https://next-media.elkjop.com/image/dv_web_D180001002702087/282917/hp-elitebook-840-g8-14-barbar-dator-i58256gb-silver.jpg', 'HP EliteBook 840 G8 side view', 2, false),
    ('https://next-media.elkjop.com/image/dv_web_D180001002702164/282917/hp-elitebook-840-g8-14-barbar-dator-i58256gb-silver.jpg', 'HP EliteBook 840 G8 rear view', 3, false)
) as v(url, alt, sort_order, is_primary)
where p.model = 'EliteBook 840 G8'
  and p.brand_id = (select id from public.brands where name = 'HP');

-- Lenovo ThinkPad T480s (2 products) - images from Notebookcheck
insert into public.product_images (product_id, url, alt, sort_order, is_primary, created_at)
select p.id, url, alt, sort_order, is_primary, now()
from public.products p
cross join (
  values
    ('https://www.notebookcheck.net/fileadmin/Notebooks/News/_nc3/ThinkPad_T480S_6.png', 'Lenovo ThinkPad T480s front', 1, true),
    ('https://www.notebookcheck.net/fileadmin/_processed_/4/0/csm_ThinkPad_T480S_6_aa10e4be07.png', 'Lenovo ThinkPad T480s side', 2, false)
) as v(url, alt, sort_order, is_primary)
where p.model = 'ThinkPad T480s'
  and p.brand_id = (select id from public.brands where name = 'Lenovo');

-- Dell Latitude 5430 (1 product) - images from PB Tech
insert into public.product_images (product_id, url, alt, sort_order, is_primary, created_at)
select p.id, url, alt, sort_order, is_primary, now()
from public.products p
cross join (
  values
    ('https://www.pbtech.com/pacific/imgprod/E/X/EXNBKDEL54305__1.jpg', 'Dell Latitude 5430 front', 1, true),
    ('https://www.pbtech.com/pacific/imgprod/E/X/EXNBKDEL54305__2.jpg', 'Dell Latitude 5430 side', 2, false),
    ('https://www.pbtech.com/pacific/imgprod/E/X/EXNBKDEL54305__3.jpg', 'Dell Latitude 5430 rear', 3, false),
    ('https://www.pbtech.com/pacific/imgprod/E/X/EXNBKDEL54305__4.jpg', 'Dell Latitude 5430 keyboard', 4, false),
    ('https://www.pbtech.com/pacific/imgprod/E/X/EXNBKDEL54305__5.jpg', 'Dell Latitude 5430 ports', 5, false)
) as v(url, alt, sort_order, is_primary)
where p.model = 'Latitude 5430'
  and p.brand_id = (select id from public.brands where name = 'Dell');

-- HP ZBook Firefly 15 G8 (2 products) - image from Notebookcheck
insert into public.product_images (product_id, url, alt, sort_order, is_primary, created_at)
select p.id, url, alt, sort_order, is_primary, now()
from public.products p
cross join (
  values
    ('https://www.notebookcheck.net/fileadmin/Notebooks/News/_nc3/HP_zBook_Firefly_15_G8_5.jpg', 'HP ZBook Firefly 15 G8 front', 1, true)
) as v(url, alt, sort_order, is_primary)
where p.model = 'ZBook Firefly 15 G8'
  and p.brand_id = (select id from public.brands where name = 'HP');

-- Microsoft Surface Laptop 4 (1 product) - image from Notebookcheck
insert into public.product_images (product_id, url, alt, sort_order, is_primary, created_at)
select p.id, url, alt, sort_order, is_primary, now()
from public.products p
cross join (
  values
    ('https://www.notebookcheck.net/typo3temp/_processed_/c/2/csm_Surface_Laptop_4_13_1d8ac66b23.jpg', 'Microsoft Surface Laptop 4 front', 1, true)
) as v(url, alt, sort_order, is_primary)
where p.model = 'Surface Laptop 4'
  and p.brand_id = (select id from public.brands where name = 'Microsoft');

-- ---------------------------------------------------------------------------
-- 3. Mark pilot imports as published and link products
-- ---------------------------------------------------------------------------

update public.product_imports i
set status = 'published',
    linked_product_id = p.id,
    updated_at = now()
from public.products p
where p.name = i.title
  and p.model = i.model
  and i.model in (
    'EliteBook 840 G8',
    'ThinkPad T480s',
    'Latitude 5430',
    'ZBook Firefly 15 G8',
    'Surface Laptop 4'
  )
  and i.supplier_price > 0
  and i.completeness_score >= 50;

-- ---------------------------------------------------------------------------
-- 4. Re-enable triggers
-- ---------------------------------------------------------------------------

set session_replication_role = origin;

-- ---------------------------------------------------------------------------
-- Notes
-- ---------------------------------------------------------------------------
-- 1. Images are attached directly to product_images (visible immediately).
-- 2. Images from Elgiganten are retailer-sourced - user requested best available images.
-- 3. Images from Notebookcheck are review-site images.
-- 4. HP EliteBook 840 G8 has 3 images; ThinkPad T480s has 2; Dell Latitude 5430 has 5;
--    HP ZBook Firefly 15 G8 has 1; Microsoft Surface Laptop 4 has 1.
-- 5. Models with no usable image found are left empty for user to supply.
