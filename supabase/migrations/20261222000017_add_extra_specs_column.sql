-- OREMITECH: Add extra_specs column to products table
-- Allows storing additional hardware specifications not covered by category spec templates.
-- Depends on: 20261112000000_oremitech_schema.sql

alter table public.products
add column if not exists extra_specs jsonb default '{}'::jsonb;

-- ---------------------------------------------------------------------------
-- Notes
-- ---------------------------------------------------------------------------
-- 1. extra_specs stores arbitrary key-value specification pairs as JSONB.
-- 2. Defaults to empty object '{}' for existing products.
-- 3. Used by the product admin form to preserve hardware specs (processor,
--    RAM, storage, screen size, graphics, OS, battery, keyboard, warranty,
--    weight, colour, etc.) across edit sessions.
