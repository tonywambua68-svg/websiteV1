-- Fix: create_admin_notification ON CONFLICT clause mismatch
-- The ON CONFLICT WHERE clause (archived_at is null) is less restrictive than
-- the unique index admin_notifications_dedup_idx predicate
--   (reference_type IS NOT NULL AND reference_id IS NOT NULL AND archived_at IS NULL)
-- PostgreSQL cannot use a partial unique index when the ON CONFLICT predicate
-- covers more rows than the index. This causes "there is no unique or exclusion
-- constraint matching the ON CONFLICT specification" during order placement
-- (triggered via tg_admin_notify_new_order on orders INSERT).
-- Fix: align the ON CONFLICT WHERE clause with the existing unique index predicate.

create or replace function public.create_admin_notification(
  p_category public.admin_notification_category,
  p_priority public.admin_notification_priority,
  p_title text,
  p_body text,
  p_href text,
  p_reference_type text,
  p_reference_id uuid,
  p_reference_code text,
  p_actor_name text,
  p_actor_email text,
  p_actor_phone text,
  p_meta jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_notification_id uuid;
  v_admin_ids uuid[];
begin
  -- Insert notification (deduplicated by unique index)
  insert into public.admin_notifications (
    category, priority, title, body, href,
    reference_type, reference_id, reference_code,
    actor_name, actor_email, actor_phone, meta
  ) values (
    p_category, p_priority, p_title, p_body, p_href,
    p_reference_type, p_reference_id, p_reference_code,
    p_actor_name, p_actor_email, p_actor_phone, p_meta
  )
  on conflict (reference_type, reference_id, category)
    where (reference_type IS NOT NULL AND reference_id IS NOT NULL AND archived_at is null)
  do nothing
  returning id into v_notification_id;

  -- If deduplicated, fetch existing
  if v_notification_id is null then
    select id into v_notification_id
    from public.admin_notifications
    where reference_type = p_reference_type
      and reference_id = p_reference_id
      and category = p_category
      and archived_at is null
    limit 1;
  end if;

  -- Notify admins in real-time via pg_notify (for Supabase Realtime)
  -- Channel: admin_notifications
  perform pg_notify('admin_notifications', jsonb_build_object(
    'id', v_notification_id,
    'category', p_category,
    'priority', p_priority,
    'title', p_title,
    'body', p_body,
    'href', p_href,
    'reference_type', p_reference_type,
    'reference_id', p_reference_id,
    'reference_code', p_reference_code,
    'actor_name', p_actor_name,
    'actor_email', p_actor_email,
    'actor_phone', p_actor_phone,
    'meta', p_meta,
    'created_at', now()
  )::text);

  return v_notification_id;
end;
$$;
