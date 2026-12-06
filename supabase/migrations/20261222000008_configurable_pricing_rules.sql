-- OREMITECH: Phase 2 - Configurable pricing rules (KSh 1,000 + 5% of supplier cost)
-- Depends on: 20261112000000_oremitech_schema.sql (business_settings table)
-- Adds pricing configuration keys to business_settings for the target gross profit formula:
--   Target gross profit = base_fee + (margin_pct × total acquisition cost)
--   Selling price = total acquisition cost + target gross profit

-- ---------------------------------------------------------------------------
-- Pricing configuration in business_settings
-- ---------------------------------------------------------------------------

insert into public.business_settings (key, value) values
  ('pricing_base_fee_kes', '1000')
on conflict (key) do nothing;

insert into public.business_settings (key, value) values
  ('pricing_margin_pct', '5')
on conflict (key) do nothing;

insert into public.business_settings (key, value) values
  ('pricing_min_margin_pct', '10')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Notes
-- ---------------------------------------------------------------------------
-- 1. pricing_base_fee_kes: Fixed KSh amount added to every product's profit (default 1,000).
-- 2. pricing_margin_pct: Percentage of total acquisition cost added as profit (default 5%).
-- 3. pricing_min_margin_pct: Minimum gross margin % required for approval (default 10%).
-- 4. These are configurable from the admin dashboard without code changes.
-- 5. Individual product price overrides remain supported via approved_selling_price.
