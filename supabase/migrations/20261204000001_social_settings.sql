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
    'social_facebook_url', coalesce((select nullif(value, '') from public.business_settings where key = 'social_facebook_url'), '')
  )
$$;