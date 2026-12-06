-- OREMITECH: Remove physical verification requirement for product approval/publication
-- Allows staff to update and publish products directly without a verified physical check.
-- Depends on: 20261112000000_oremitech_schema.sql

-- Replace tg_guard_product() without the physical verification check (lines 789-797)
-- All other checks remain intact: only owner can approve/publish, approve before publish, etc.

create or replace function public.tg_guard_product()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor public.app_role;
begin
  if tg_op = 'INSERT' then
    new.publication_status := 'draft';
    new.approved_by := null;
    new.approved_at := null;
    new.published_at := null;
    new.created_by := coalesce(new.created_by, auth.uid());
    new.updated_at := now();
    return new;
  end if;

  if auth.uid() is null or public.is_service_role() then
    new.updated_at := now();
    return new;
  end if;

  actor := public.current_profile_role();

  if new.deleted_at is distinct from old.deleted_at and actor is distinct from 'owner' then
    raise exception 'Only the owner can archive products';
  end if;

  if new.publication_status is distinct from old.publication_status
     and new.publication_status not in ('draft', 'pending_approval')
     and actor is distinct from 'owner' then
    raise exception 'Only the owner can approve or publish products';
  end if;

  if actor is distinct from 'owner' then
    new.approved_by := old.approved_by;
    new.approved_at := old.approved_at;
    new.published_at := old.published_at;
    if old.publication_status = 'published' then
      new.publication_status := 'draft';
      new.published_at := null;
    end if;
  end if;

  -- REMOVED: physical verification check before approval/publication
  -- Staff can now approve and publish products directly.

  if new.publication_status = 'published'
     and old.publication_status is distinct from 'published'
     and old.publication_status is distinct from 'approved' then
    raise exception 'Approve the product before publishing';
  end if;

  if new.publication_status = 'approved' and old.publication_status is distinct from 'approved' then
    new.approved_by := auth.uid();
    new.approved_at := now();
  end if;

  if new.publication_status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;

  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Notes
-- ---------------------------------------------------------------------------
-- 1. Removed the check that required a verified product_verifications record
--    before a product could be approved or published.
-- 2. Staff can now update products and publish them directly (subject to owner
--    approval workflow still being enforced by remaining checks).
-- 3. The "Approve before publishing" check remains: products must be approved
--    before they can be published.
