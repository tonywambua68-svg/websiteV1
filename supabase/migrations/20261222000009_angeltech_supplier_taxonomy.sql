-- OREMITECH: Phase 3a - Angeltech Computers supplier + taxonomy
-- Adds the Angeltech Computers supplier and any categories/brands referenced
-- by the Angeltech supplier list that are not already seeded.
-- Depends on: 20261112000000_oremitech_schema.sql

-- ---------------------------------------------------------------------------
-- 1. Angeltech Computers supplier
-- ---------------------------------------------------------------------------

insert into public.suppliers (
  id, supplier_name, shop_name, contact_person, phone, email,
  physical_location, nairobi_area, website_url, supplier_type,
  reliability_rating, verification_status, notes, created_by
) values (
  '11111111-1111-1111-1111-111111111101',
  'Angeltech Computers',
  'Angeltech Computers',
  null,
  null,
  null,
  'Nairobi, Kenya',
  null,
  null,
  'retailer',
  4,
  'verified',
  'Primary supplier for OREMITECH computer catalogue. Bulk import via CSV.',
  null
)
on conflict (id) do nothing;

update public.suppliers
set country = 'Kenya', currency = 'KES', source_kind = 'nairobi_cbd'
where id = '11111111-1111-1111-1111-111111111101';

-- ---------------------------------------------------------------------------
-- 2. Missing categories (not already seeded in oremitech_schema.sql)
-- Already seeded: Laptops, Computer accessories, Business laptops, Gaming laptops,
-- Student laptops, Workstations, Keyboards, Mice, Monitors, Storage devices,
-- Chargers, Networking equipment
-- ---------------------------------------------------------------------------

insert into public.categories (name, slug, description, menu_group, sort_order) values
  ('Desktops', 'desktops', 'Desktop computers', 'use', 15),
  ('Printers', 'printers', 'Printers and printing supplies', 'use', 16),
  ('Audio', 'audio', 'Audio equipment and accessories', 'accessories', 27),
  ('Gaming', 'gaming', 'Gaming gear and accessories', 'use', 17),
  ('Power', 'power', 'Power supplies and UPS', 'accessories', 28),
  ('Projectors', 'projectors', 'Projectors and display equipment', 'use', 18),
  ('Tablets & Smartphones', 'tablets-smartphones', 'Tablets and smartphones', 'use', 19),
  ('Security & Smart Home', 'security-smart-home', 'Security cameras and smart home devices', 'accessories', 29),
  ('Cameras', 'cameras', 'Digital cameras and accessories', 'use', 20),
  ('Servers & Components', 'servers-components', 'Servers and computer components', 'use', 21),
  ('Software & Spare Parts', 'software-spare-parts', 'Software licenses and spare parts', 'accessories', 30)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- 3. Missing brands (not already seeded in oremitech_schema.sql)
-- Already seeded: HP, Dell, Lenovo, Apple, Acer, ASUS
-- ---------------------------------------------------------------------------

insert into public.brands (name, slug, sort_order) values
  ('Samsung', 'samsung', 7),
  ('LG', 'lg', 8),
  ('AOC', 'aoc', 9),
  ('Epson', 'epson', 10),
  ('Canon', 'canon', 11),
  ('Brother', 'brother', 12),
  ('Zebra', 'zebra', 13),
  ('Kingston', 'kingston', 14),
  ('Crucial', 'crucial', 15),
  ('WD', 'wd', 16),
  ('Seagate', 'seagate', 17),
  ('SanDisk', 'sandisk', 18),
  ('Corsair', 'corsair', 19),
  ('Logitech', 'logitech', 20),
  ('Microsoft', 'microsoft', 21),
  ('Anker', 'anker', 22),
  ('UGREEN', 'ugreen', 23),
  ('TP-Link', 'tp-link', 24),
  ('Ubiquiti', 'ubiquiti', 25),
  ('MikroTik', 'mikrotik', 26),
  ('D-Link', 'd-link', 27),
  ('JBL', 'jbl', 28),
  ('Sony', 'sony', 29),
  ('HyperX', 'hyperx', 30),
  ('Razer', 'razer', 31),
  ('Blue', 'blue', 32),
  ('FIFINE', 'fifine', 33),
  ('Maono', 'maono', 34),
  ('Nintendo', 'nintendo', 35),
  ('APC', 'apc', 36),
  ('Eaton', 'eaton', 37),
  ('CyberPower', 'cyberpower', 38),
  ('Belkin', 'belkin', 39),
  ('Synology', 'synology', 40),
  ('QNAP', 'qnap', 41),
  ('AMD', 'amd', 42),
  ('NVIDIA', 'nvidia', 43),
  ('MSI', 'msi', 44),
  ('Gigabyte', 'gigabyte', 45),
  ('Cooler Master', 'cooler-master', 46),
  ('DeepCool', 'deepcool', 47),
  ('NZXT', 'nzxt', 48),
  ('Intel', 'intel', 49),
  ('Beelink', 'beelink', 50)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- Notes
-- ---------------------------------------------------------------------------
-- 1. Angeltech Computers uses a fixed UUID for cross-migration references.
-- 2. Categories and brands use ON CONFLICT DO NOTHING for idempotency.
-- 3. Products with empty brand in the CSV will have brand_name = NULL.
