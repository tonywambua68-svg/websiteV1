-- OREMITECH: Wipe all order/customer/test data for fresh start
-- Preserves: profiles, auth.users, products, categories, brands, suppliers,
-- business_settings, delivery_zones/rates, product_imports, product_images, etc.
-- Depends on: 20261112000000_oremitech_schema.sql

-- ---------------------------------------------------------------------------
-- 1. Order-related child records (must delete before parents)
-- ---------------------------------------------------------------------------

delete from public.order_item_costs;
delete from public.order_items;
delete from public.payment_records;
delete from public.order_status_history;
delete from public.shipments;
delete from public.returns;
delete from public.refunds;

-- ---------------------------------------------------------------------------
-- 2. Invoices (reference orders with ON DELETE RESTRICT - delete before orders)
-- ---------------------------------------------------------------------------

delete from public.invoice_audit;
delete from public.invoices;

-- ---------------------------------------------------------------------------
-- 3. Orders (now that all children and invoices are gone)
-- ---------------------------------------------------------------------------

delete from public.orders;

-- ---------------------------------------------------------------------------
-- 4. Cart data
-- ---------------------------------------------------------------------------

delete from public.cart_items;
delete from public.carts;

-- ---------------------------------------------------------------------------
-- 5. Customer-related data
-- ---------------------------------------------------------------------------

delete from public.customer_addresses;
delete from public.wishlists;
delete from public.customer_inquiries;
delete from public.customers;

-- ---------------------------------------------------------------------------
-- 6. Reviews and activity
-- ---------------------------------------------------------------------------

delete from public.product_reviews;
delete from public.notifications;
delete from public.activity_logs;

-- ---------------------------------------------------------------------------
-- 7. Coupons (test data)
-- ---------------------------------------------------------------------------

delete from public.coupons;

-- ---------------------------------------------------------------------------
-- 8. Reset stock movements related to orders (optional cleanup)
-- Keep stock_movements that relate to inventory restocking, remove order
-- reservations/releases since the orders they belonged to are gone.
-- ---------------------------------------------------------------------------

delete from public.stock_movements
where reference_type = 'order';

-- ---------------------------------------------------------------------------
-- Notes
-- ---------------------------------------------------------------------------
-- 1. profiles and auth.users are preserved so existing staff/customer logins still work.
-- 2. products, categories, brands, suppliers are preserved (Angeltech catalogue intact).
-- 3. business_settings and delivery configuration are preserved.
-- 4. After this migration, the storefront starts with zero order history.
