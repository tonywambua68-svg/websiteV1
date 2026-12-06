-- OREMITECH: Clean Core Category Taxonomy, Product Placement Fix & Admin Notification Permissions
-- Idempotent and non-destructive (deactivates redundant categories instead of deleting).

-- ---------------------------------------------------------------------------
-- 1. Ensure the 11 clean core categories exist at top level with clear order
-- ---------------------------------------------------------------------------
insert into public.categories (name, slug, parent_id, description, menu_group, sort_order, is_active) values
  ('Laptops', 'laptops', null, 'Business, student, ultrabook & gaming laptops', 'catalogue', 10, true),
  ('Desktops & Workstations', 'desktops', null, 'Tower PCs, mini PCs, all-in-ones & workstations', 'catalogue', 20, true),
  ('Monitors & Displays', 'monitors', null, 'Full HD, QHD, 4K monitors & projectors', 'catalogue', 30, true),
  ('Storage & Memory', 'storage-devices', null, 'NVMe SSDs, SATA drives, external HDDs & RAM', 'catalogue', 40, true),
  ('Accessories & Peripherals', 'computer-accessories', null, 'Keyboards, mice, chargers, hubs, bags & webcams', 'catalogue', 50, true),
  ('Networking & Wi-Fi', 'networking-equipment', null, 'Routers, switches, access points & mesh Wi-Fi', 'catalogue', 60, true),
  ('Printers & Scanners', 'printers', null, 'LaserJet, InkTank, multifunction & thermal printers', 'catalogue', 70, true),
  ('Phones & Tablets', 'tablets-smartphones', null, 'Smartphones, iPads, Android tablets & wearables', 'catalogue', 80, true),
  ('Audio & Speakers', 'audio', null, 'Headphones, earbuds, Bluetooth speakers & mics', 'catalogue', 90, true),
  ('Gaming & Consoles', 'gaming', null, 'PlayStation, Xbox, Nintendo & gaming gear', 'catalogue', 100, true),
  ('Power & UPS', 'power', null, 'UPS battery backups, surge protectors & power banks', 'catalogue', 110, true)
on conflict (slug) do update set
  name = excluded.name,
  parent_id = null,
  description = excluded.description,
  menu_group = excluded.menu_group,
  sort_order = excluded.sort_order,
  is_active = true;

-- ---------------------------------------------------------------------------
-- 2. Reassign products from redundant/cluttered categories to core categories
-- ---------------------------------------------------------------------------
do $$
declare
  v_map record;
  v_target_id uuid;
begin
  for v_map in
    select * from (values
      ('business-laptops', 'laptops'),
      ('student-laptops', 'laptops'),
      ('gaming-laptops', 'laptops'),
      ('workstations', 'desktops'),
      ('servers-components', 'desktops'),
      ('projectors', 'monitors'),
      ('keyboards', 'computer-accessories'),
      ('mice', 'computer-accessories'),
      ('chargers', 'computer-accessories'),
      ('security-smart-home', 'computer-accessories'),
      ('cameras', 'computer-accessories'),
      ('software-spare-parts', 'computer-accessories')
    ) as t(old_slug, new_slug)
  loop
    select id into v_target_id from public.categories where slug = v_map.new_slug limit 1;
    if v_target_id is not null then
      -- Preserve use-case collection tag when consolidating laptop sub-buckets
      if v_map.old_slug in ('business-laptops', 'student-laptops', 'gaming-laptops', 'workstations') then
        update public.products p
        set collections = array(select distinct unnest(coalesce(p.collections, '{}'::text[]) || array[v_map.old_slug]))
        from public.categories old_c
        where old_c.slug = v_map.old_slug
          and p.category_id = old_c.id;
      end if;

      update public.products p
      set category_id = v_target_id
      from public.categories old_c
      where old_c.slug = v_map.old_slug
        and p.category_id = old_c.id;

      update public.product_imports
      set category_slug = v_map.new_slug
      where category_slug = v_map.old_slug;
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Fix misplaced products sitting in 'laptops' based on title keywords
-- ---------------------------------------------------------------------------
do $$
declare
  v_laptops uuid;
  v_accessories uuid;
  v_monitors uuid;
  v_storage uuid;
  v_printers uuid;
  v_networking uuid;
  v_audio uuid;
  v_power uuid;
  v_desktops uuid;
  v_phones uuid;
begin
  select id into v_laptops from public.categories where slug = 'laptops' limit 1;
  select id into v_accessories from public.categories where slug = 'computer-accessories' limit 1;
  select id into v_monitors from public.categories where slug = 'monitors' limit 1;
  select id into v_storage from public.categories where slug = 'storage-devices' limit 1;
  select id into v_printers from public.categories where slug = 'printers' limit 1;
  select id into v_networking from public.categories where slug = 'networking-equipment' limit 1;
  select id into v_audio from public.categories where slug = 'audio' limit 1;
  select id into v_power from public.categories where slug = 'power' limit 1;
  select id into v_desktops from public.categories where slug = 'desktops' limit 1;
  select id into v_phones from public.categories where slug = 'tablets-smartphones' limit 1;

  if v_laptops is not null then
    if v_accessories is not null then
      update public.products set category_id = v_accessories
      where category_id = v_laptops
        and name ~* '\m(bag|backpack|sleeve|charger|adapter|dock|hub|cable|mouse|keyboard|webcam|stand|cooling pad|toner|cartridge)\M';
    end if;
    if v_printers is not null then
      update public.products set category_id = v_printers
      where category_id = v_laptops
        and name ~* '\m(printer|laserjet|inkjet|ink tank|smart tank|ecotank|scanner|mfp)\M';
    end if;
    if v_monitors is not null then
      update public.products set category_id = v_monitors
      where category_id = v_laptops
        and name ~* '\m(monitor|ultrasharp|projector)\M'
        and name !~* '\m(laptop|notebook|elitebook|thinkpad|latitude|macbook|vivobook|zenbook)\M';
    end if;
    if v_storage is not null then
      update public.products set category_id = v_storage
      where category_id = v_laptops
        and name ~* '\m(ssd|nvme|hard drive|external hdd|flash drive|memory card|ram module|ddr4|ddr5)\M'
        and name !~* '\m(laptop|notebook|elitebook|thinkpad|latitude|macbook|vivobook|zenbook)\M';
    end if;
    if v_networking is not null then
      update public.products set category_id = v_networking
      where category_id = v_laptops
        and name ~* '\m(router|switch|access point|mikrotik|unifi|modem)\M';
    end if;
    if v_audio is not null then
      update public.products set category_id = v_audio
      where category_id = v_laptops
        and name ~* '\m(speaker|headphone|headphones|earbud|earbuds|headset|microphone|soundbar)\M';
    end if;
    if v_power is not null then
      update public.products set category_id = v_power
      where category_id = v_laptops
        and name ~* '\m(ups|back-ups|easy ups|surge protector|power bank)\M';
    end if;
    if v_desktops is not null then
      update public.products set category_id = v_desktops
      where category_id = v_laptops
        and name ~* '\m(desktop|prodesk|elitedesk|optiplex|thinkcentre|all-in-one|poweredge|proliant|mini pc)\M';
    end if;
    if v_phones is not null then
      update public.products set category_id = v_phones
      where category_id = v_laptops
        and name ~* '\m(iphone|ipad|tablet|smartphone|galaxy tab)\M';
    end if;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 4. Soft-deactivate redundant/cluttered categories (preserve DB integrity)
-- ---------------------------------------------------------------------------
update public.categories
set is_active = false
where slug in (
  'business-laptops',
  'student-laptops',
  'gaming-laptops',
  'workstations',
  'servers-components',
  'projectors',
  'keyboards',
  'mice',
  'chargers',
  'security-smart-home',
  'cameras',
  'software-spare-parts'
);

-- ---------------------------------------------------------------------------
-- 5. Fix admin_notifications permissions so staff can mark read / archive
-- ---------------------------------------------------------------------------
grant select, update on public.admin_notifications to authenticated;

drop policy if exists admin_notifications_staff_update on public.admin_notifications;
create policy admin_notifications_staff_update on public.admin_notifications
  for update to authenticated
  using (public.current_profile_role() in ('owner', 'manager', 'sales_assistant'))
  with check (public.current_profile_role() in ('owner', 'manager', 'sales_assistant'));
