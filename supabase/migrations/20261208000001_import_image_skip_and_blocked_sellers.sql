-- Step 2/3 of the importer hardening.
-- 1. Store the reason an image was skipped so the importer can show a
--    collapsed "Skipped by importer" list and let the admin Restore it.
-- 2. Seed the owner-managed list of blocked seller / store names that the
--    worker strips from imported titles, descriptions and alt text.

alter table public.product_import_images
  add column if not exists skipped_reason text;

alter table public.product_import_images
  drop constraint if exists product_import_images_relevance_check;
alter table public.product_import_images
  add constraint product_import_images_relevance_check
  check (relevance in ('exact', 'likely', 'unverified', 'rejected'));

-- Blocked seller names live in business_settings so the public RPC
-- (public_business_settings) never exposes them to storefront visitors.
insert into public.business_settings (key, value)
values ('blocked_seller_names', '')
on conflict (key) do nothing;