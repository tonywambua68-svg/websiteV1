-- Homepage Section Manager: per-collection colour control.
-- Additive only; safe to apply on top of the existing schema.
alter table public.homepage_sections
  add column if not exists background_color text,
  add column if not exists heading_color text,
  add column if not exists text_color text,
  add column if not exists accent_color text;