-- OREMITECH: Remove all Angeltech-published products from live catalogue
-- Deletes products created by migration 20261222000013 and resets imports.
-- Depends on: 20261222000013_publish_angeltech_products.sql

-- Disable triggers temporarily for clean deletion
set session_replication_role = replica;

-- ---------------------------------------------------------------------------
-- 1. Delete child records of Angeltech-published products
-- ---------------------------------------------------------------------------

delete from public.product_images
where product_id in (
  select linked_product_id
  from public.product_imports
  where status = 'published'
    and linked_product_id is not null
);

delete from public.product_costs
where product_id in (
  select linked_product_id
  from public.product_imports
  where status = 'published'
    and linked_product_id is not null
);

delete from public.stock_movements
where product_id in (
  select linked_product_id
  from public.product_imports
  where status = 'published'
    and linked_product_id is not null
);

delete from public.product_verifications
where product_id in (
  select linked_product_id
  from public.product_imports
  where status = 'published'
    and linked_product_id is not null
);

delete from public.product_tag_links
where product_id in (
  select linked_product_id
  from public.product_imports
  where status = 'published'
    and linked_product_id is not null
);

delete from public.product_specifications
where product_id in (
  select linked_product_id
  from public.product_imports
  where status = 'published'
    and linked_product_id is not null
);

delete from public.product_variants
where product_id in (
  select linked_product_id
  from public.product_imports
  where status = 'published'
    and linked_product_id is not null
);

-- ---------------------------------------------------------------------------
-- 2. Delete the Angeltech-published products themselves
-- ---------------------------------------------------------------------------

delete from public.products
where id in (
  select linked_product_id
  from public.product_imports
  where status = 'published'
    and linked_product_id is not null
);

-- ---------------------------------------------------------------------------
-- 3. Reset product_imports back to extracted/images_pending
-- ---------------------------------------------------------------------------

update public.product_imports
set status = case
  when completeness_score >= 50 then 'extracted'
  else 'images_pending'
end,
  linked_product_id = null,
  updated_at = now()
where status = 'published';

-- ---------------------------------------------------------------------------
-- 4. Re-enable triggers
-- ---------------------------------------------------------------------------

set session_replication_role = origin;

-- ---------------------------------------------------------------------------
-- Notes
-- ---------------------------------------------------------------------------
-- 1. Removes all products published by migration 20261222000013 (Angeltech imports).
-- 2. Related images, costs, stock movements, verifications, tags, specs, variants are also removed.
-- 3. Import records are reset back to extracted/images_pending for re-review.
-- 4. Products NOT from Angeltech imports are untouched.
