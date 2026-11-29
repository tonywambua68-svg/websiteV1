-- Add a representative image URL to categories (used on the public /categories page).
alter table public.categories add column if not exists image_url text;