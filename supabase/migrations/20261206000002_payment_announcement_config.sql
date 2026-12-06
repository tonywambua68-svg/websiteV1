-- OREMITECH — Temporary payment announcement configuration
--
-- Additive, non-destructive change only. No existing tables, rows, or policies
-- are modified or removed. Customer data (products, orders, carts, profiles) is
-- completely untouched.
--
-- PURPOSE
--   Exposes a single admin-controlled switch for the temporary "Secure Payment
--   Options Coming Soon" announcement through the public settings function, so
--   the storefront can show/hide it without code changes or a redeploy.
--
-- HOW TO APPLY
--   Run this against the shared OREMITECH Supabase project (production). It is
--   safe to run alongside all existing migrations — it only inserts default
--   rows into public.business_settings (upsert, no-op if present) and recreates
--   the public.public_business_settings() security-definer function with three
--   additional fields.
--
--   After applying, an admin opens Admin → Payment Settings, uses the
--   "Temporary payment announcement" toggle, and clicks Save. Setting
--   payment_announcement_enabled = 'false' hides the announcement site-wide
--   immediately. Setting it back to 'true' shows it again.
--
-- DISABLE TOMORROW (after payment integration is ready)
--   Admin → Payment Settings → uncheck "Show ... on the storefront" → Save.
--   Alternatively set public.business_settings value for key
--   'payment_announcement_enabled' to 'false'.

-- 1. Default announcement rows (insert only, no-op if key already exists).
insert into public.business_settings (key, value, updated_at) values
  ('payment_announcement_enabled', 'true', now()),
  ('payment_announcement_title', 'Secure Payment Options Coming Soon', now()),
  ('payment_announcement_body', 'We''re putting the finishing touches on our payment options to make shopping with OREMITECH even more convenient. In the meantime, you can explore our products and add your favourites to your shopping cart. Your cart will remain saved so you can continue when checkout becomes available.', now())
on conflict (key) do nothing;

-- 2. Recreate the public settings function so the storefront can read the
--    announcement config anonymously (security definer, granted to anon).
create or replace function public.public_business_settings()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'business_name', coalesce((select value from public.business_settings where key = 'business_name'), 'OREMITECH'),
    'tagline', coalesce((select value from public.business_settings where key = 'tagline'), 'Verified laptops and computer accessories in Kenya'),
    'currency', coalesce((select value from public.business_settings where key = 'currency'), 'KES'),
    'timezone', coalesce((select value from public.business_settings where key = 'timezone'), 'Africa/Nairobi'),
    'whatsapp_e164', coalesce((select value from public.business_settings where key = 'whatsapp_e164'), ''),
    'store_email', coalesce((select value from public.business_settings where key = 'store_email'), ''),
    'store_location', coalesce((select value from public.business_settings where key = 'store_location'), ''),
    'ga_measurement_id', coalesce((select nullif(value, '') from public.business_settings where key = 'ga_measurement_id'), ''),
    'gsc_verification', coalesce((select nullif(value, '') from public.business_settings where key = 'gsc_verification'), ''),
    'social_x_url', coalesce((select nullif(value, '') from public.business_settings where key = 'social_x_url'), ''),
    'social_facebook_url', coalesce((select nullif(value, '') from public.business_settings where key = 'social_facebook_url'), ''),
    'payment_announcement_enabled', coalesce((select value from public.business_settings where key = 'payment_announcement_enabled'), 'true'),
    'payment_announcement_title', coalesce((select value from public.business_settings where key = 'payment_announcement_title'), 'Secure Payment Options Coming Soon'),
    'payment_announcement_body', coalesce((select value from public.business_settings where key = 'payment_announcement_body'), '')
  )
$$;

-- Re-grant execute so the public (anon) storefront can read it.
grant execute on function public.public_business_settings() to anon, authenticated;
