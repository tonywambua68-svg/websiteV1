-- Add missing core categories that don't exist in the DB yet
-- so they are controllable via the Admin Categories page and
-- display images on the storefront.

INSERT INTO categories (name, slug, description, parent_id, menu_group, sort_order, is_active, image_url)
VALUES
  ('Phones & Tablets', 'tablets-smartphones', 'Smartphones, iPads, Android tablets & wearables', NULL, 'catalogue', 80, true, NULL),
  ('Keyboards & Mice', 'input-devices', 'Keyboards, mice & input devices', NULL, 'accessories-root', 55, true, NULL)
ON CONFLICT (slug) DO NOTHING;
