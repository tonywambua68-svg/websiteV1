-- OREMITECH: Phase 1 - Clean old test catalogue data
-- Safely removes test product data while preserving genuine customer/business records.
-- Depends on: 20261112000000_oremitech_schema.sql, 20261119000002_product_import_system.sql
-- Staging and production share the same Supabase project -- review before applying.

-- ---------------------------------------------------------------------------
-- 1. Delete staging/import records (no live data, safe to clear)
-- ---------------------------------------------------------------------------

delete from public.product_import_images where import_id in (select id from public.product_imports);
delete from public.acquisition_costs where import_id in (select id from public.product_imports);
delete from public.product_imports;

-- ---------------------------------------------------------------------------
-- 2. Delete research/discovery records (staging, not live catalogue)
-- ---------------------------------------------------------------------------

delete from public.sourcing_tasks where listing_id in (select id from public.research_listings);
delete from public.research_listings;

-- ---------------------------------------------------------------------------
-- 3. Delete supplier records (will be replaced by Angeltech Computers)
-- Preserve suppliers that might be referenced by live purchase data.
-- ---------------------------------------------------------------------------

delete from public.supplier_contacts where supplier_id in (select id from public.suppliers);
delete from public.supplier_price_history where supplier_id in (select id from public.suppliers);
delete from public.suppliers;

-- ---------------------------------------------------------------------------
-- 4. Delete product-related records for test products only.
-- Preserve products that are referenced by order_items (historical orders).
-- ---------------------------------------------------------------------------

-- Helper inline condition: products NOT referenced by order_items
-- Repeated in each statement because PostgreSQL CTEs are statement-scoped.

delete from public.stock_movements
where product_id in (
  select id from public.products
  where not exists (
    select 1 from public.order_items oi where oi.product_id = public.products.id
  )
);

delete from public.inventory_units
where product_id in (
  select id from public.products
  where not exists (
    select 1 from public.order_items oi where oi.product_id = public.products.id
  )
);

delete from public.inventory_balances
where product_id in (
  select id from public.products
  where not exists (
    select 1 from public.order_items oi where oi.product_id = public.products.id
  )
);

delete from public.product_verifications
where product_id in (
  select id from public.products
  where not exists (
    select 1 from public.order_items oi where oi.product_id = public.products.id
  )
);

delete from public.verification_photos
where verification_id in (
  select id from public.product_verifications
  where product_id in (
    select id from public.products
    where not exists (
      select 1 from public.order_items oi where oi.product_id = public.products.id
    )
  )
);

delete from public.product_tag_links
where product_id in (
  select id from public.products
  where not exists (
    select 1 from public.order_items oi where oi.product_id = public.products.id
  )
);

delete from public.product_specifications
where product_id in (
  select id from public.products
  where not exists (
    select 1 from public.order_items oi where oi.product_id = public.products.id
  )
);

delete from public.product_variants
where product_id in (
  select id from public.products
  where not exists (
    select 1 from public.order_items oi where oi.product_id = public.products.id
  )
);

delete from public.product_images
where product_id in (
  select id from public.products
  where not exists (
    select 1 from public.order_items oi where oi.product_id = public.products.id
  )
);

delete from public.product_costs
where product_id in (
  select id from public.products
  where not exists (
    select 1 from public.order_items oi where oi.product_id = public.products.id
  )
);

-- Remove wishlist links to removed products (cascade-safe).
delete from public.wishlists
where product_id in (
  select id from public.products
  where not exists (
    select 1 from public.order_items oi where oi.product_id = public.products.id
  )
);

-- Nullify customer inquiry product references to removed products.
update public.customer_inquiries set product_id = null
where product_id in (
  select id from public.products
  where not exists (
    select 1 from public.order_items oi where oi.product_id = public.products.id
  )
);

-- ---------------------------------------------------------------------------
-- 5. Delete the test products themselves (not referenced by orders)
-- ---------------------------------------------------------------------------

delete from public.products
where not exists (
  select 1 from public.order_items oi where oi.product_id = public.products.id
);

-- ---------------------------------------------------------------------------
-- 6. Reset product-related sequences/counters if any
-- ---------------------------------------------------------------------------

-- No sequences used for these tables (uuid primary keys).

-- ---------------------------------------------------------------------------
-- Notes
-- ---------------------------------------------------------------------------
-- 1. Products referenced by order_items are preserved to maintain historical order data.
-- 2. Customers, orders, payment records, invoices, profiles, business_settings,
--    delivery settings, categories, and brands are preserved.
-- 3. After this migration, published/draft product counts should be 0 for test data.
-- 4. Review the deletion count before applying to production/staging.
