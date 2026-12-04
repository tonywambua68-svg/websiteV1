-- OREMITECH: Delivery management (rider quotation + coordination fee model)
-- Depends on: 20261117000002_delivery_foundation.sql, 20261118000001_fix_place_order_delivery.sql
-- Adds order-level delivery fields and business_settings keys for coordination fee config.

-- ---------------------------------------------------------------------------
-- Order-level delivery fields
-- ---------------------------------------------------------------------------

alter table public.orders
  add column if not exists rider_quotation_kes numeric(12,2) check (rider_quotation_kes >= 0),
  add column if not exists coordination_fee_kes numeric(12,2) not null default 0 check (coordination_fee_kes >= 0),
  add column if not exists delivery_fee_override_kes numeric(12,2) check (delivery_fee_override_kes >= 0),
  add column if not exists delivery_fee_confirmed_by_customer boolean not null default false,
  add column if not exists delivery_confirmed_at timestamptz,
  add column if not exists delivery_notes text,
  add column if not exists delivery_status text,
  add column if not exists is_outside_nairobi boolean not null default false;

-- Index for delivery status lookups
create index if not exists idx_orders_delivery_status on public.orders (delivery_status);
create index if not exists idx_orders_is_outside_nairobi on public.orders (is_outside_nairobi);

-- ---------------------------------------------------------------------------
-- Business settings keys for coordination fee config
-- ---------------------------------------------------------------------------

insert into public.business_settings (key, value) values
  ('delivery_coordination_fee_enabled', 'true')
on conflict (key) do nothing;

insert into public.business_settings (key, value) values
  ('delivery_coordination_fee_default_kes', '50')
on conflict (key) do nothing;

insert into public.business_settings (key, value) values
  ('delivery_outside_nairobi_manual_only', 'true')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- RLS for orders is inherited from existing policies; new columns are covered
-- by the same policies. No new tables created.
