-- PURPOSE
--   Adds a "menu_links" key to business_settings so the storefront header's
--   promo/service links (Flash Sale, Latest Arrivals, Business & Bulk,
--   Placing Orders, Contact Us) can be managed from Admin without code changes.
--   Stored as a JSON array of { label, icon, link, order, show } objects.
--   Reuses the existing business_settings key/value table and the
--   public_business_settings() security-definer RPC so no new tables or RLS
--   policies are needed.
--
--   Default links match the hardcoded values previously in Header.tsx so the
--   storefront behaviour is unchanged until the admin updates them.

-- Insert default menu_links if not already present.
insert into public.business_settings (key, value, updated_at) values
  ('menu_links', '[
    {"label":"Flash Sale","icon":"Zap","link":"/shop?offers=1","order":1,"show":true},
    {"label":"Latest Arrivals","icon":"Truck","link":"/shop?sort=newest","order":2,"show":true},
    {"label":"Business & Bulk","icon":"Building2","link":"/business-sales","order":3,"show":true},
    {"label":"Placing Orders","icon":"Package","link":"/bulk-orders","order":4,"show":true},
    {"label":"Contact Us","icon":"Phone","link":"/contact","order":5,"show":true}
  ]', now())
on conflict (key) do nothing;

-- Extend public_business_settings() to expose menu_links (JSON value returned as-is).
create or replace function public.public_business_settings()
returns table (
  business_name text,
  tagline text,
  currency text,
  timezone text,
  whatsapp_e164 text,
  store_email text,
  store_location text,
  ga_measurement_id text,
  gsc_verification text,
  social_x_url text,
  social_facebook_url text,
  payment_announcement_enabled text,
  payment_announcement_title text,
  payment_announcement_body text,
  menu_links jsonb
)
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce((select value from public.business_settings where key = 'business_name'), 'OREMITECH'),
    coalesce((select value from public.business_settings where key = 'tagline'), 'Verified laptops and computer accessories in Kenya'),
    coalesce((select value from public.business_settings where key = 'currency'), 'KES'),
    coalesce((select value from public.business_settings where key = 'timezone'), 'Africa/Nairobi'),
    coalesce((select value from public.business_settings where key = 'whatsapp_e164'), ''),
    coalesce((select value from public.business_settings where key = 'store_email'), ''),
    coalesce((select value from public.business_settings where key = 'store_location'), ''),
    coalesce((select nullif(value, '') from public.business_settings where key = 'ga_measurement_id'), ''),
    coalesce((select nullif(value, '') from public.business_settings where key = 'gsc_verification'), ''),
    coalesce((select nullif(value, '') from public.business_settings where key = 'social_x_url'), ''),
    coalesce((select nullif(value, '') from public.business_settings where key = 'social_facebook_url'), ''),
    coalesce((select value from public.business_settings where key = 'payment_announcement_enabled'), 'true'),
    coalesce((select value from public.business_settings where key = 'payment_announcement_title'), 'Payment Services Upgrade in Progress'),
    coalesce((select value from public.business_settings where key = 'payment_announcement_body'), ''),
    coalesce((select value::jsonb from public.business_settings where key = 'menu_links'), '[]'::jsonb)
$$;

grant execute on function public.public_business_settings() to anon, authenticated;
