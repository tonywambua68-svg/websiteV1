-- Phase 7: Automatic abandoned cart detection scheduler
-- Installs pg_cron, logs detection runs, and schedules detect_abandoned_carts()
-- to run every 15 minutes. Additive and idempotent.

-- Install pg_cron extension (available on Supabase, not yet installed)
create extension if not exists pg_cron;

-- Log table for abandoned cart detection runs
create table if not exists public.abandoned_cart_detection_log (
  id bigint primary key generated always as identity,
  run_at timestamptz not null default now(),
  threshold_hours int not null default 24,
  new_detections int not null default 0,
  converted_expired int not null default 0,
  thirty_day_expired int not null default 0,
  error_message text,
  status text not null check (status in ('success','error')) default 'success'
);

alter table public.abandoned_cart_detection_log enable row level security;

drop policy if exists abandoned_cart_detection_log_staff_select on public.abandoned_cart_detection_log;
create policy abandoned_cart_detection_log_staff_select on public.abandoned_cart_detection_log
  for select to authenticated
  using (public.current_profile_role() in ('owner','manager','sales_assistant'));

grant select on public.abandoned_cart_detection_log to authenticated;

-- Update detect_abandoned_carts to log results
create or replace function public.detect_abandoned_carts(p_threshold_hours int default 24)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int := 0;
  v_converted int := 0;
  v_expired int := 0;
  v_err text;
begin
  -- Insert new abandoned carts (idempotent via unique partial index)
  insert into public.abandoned_carts
    (cart_id, customer_id, session_id, subtotal, item_count, status, created_at, updated_at)
  select
    c.id,
    cust.id,
    c.user_id::text,
    coalesce(sub.total, 0),
    coalesce(sub.item_count, 0),
    'active',
    now(),
    now()
  from public.carts c
  left join public.customers cust on cust.user_id = c.user_id
  left join lateral (
    select sum(ci2.quantity * p.selling_price) as total, sum(ci2.quantity) as item_count
    from public.cart_items ci2
    join public.products p on p.id = ci2.product_id
    where ci2.cart_id = c.id
  ) sub on true
  where c.updated_at <= now() - (p_threshold_hours || ' hours')::interval
    and sub.item_count > 0
    and not exists (
      select 1 from public.orders o
      where o.user_id = c.user_id
        and o.created_at > c.updated_at
    )
    and not exists (
      select 1 from public.abandoned_carts ac
      where ac.cart_id = c.id and ac.status = 'active'
    )
  on conflict do nothing;

  get diagnostics v_count = row_count;

  -- Expire abandoned carts that have since been converted (order placed after cart update)
  update public.abandoned_carts ac
  set status = 'converted', updated_at = now()
  where ac.status = 'active'
    and exists (
      select 1 from public.carts c
      join public.orders o on o.user_id = c.user_id
      where c.id = ac.cart_id and o.created_at > c.updated_at
    );

  get diagnostics v_converted = row_count;

  -- Expire abandoned carts older than 30 days that were never recovered
  update public.abandoned_carts ac
  set status = 'expired', updated_at = now()
  where ac.status = 'active'
    and ac.created_at <= now() - interval '30 days';

  get diagnostics v_expired = row_count;

  -- Log the run
  insert into public.abandoned_cart_detection_log
    (run_at, threshold_hours, new_detections, converted_expired, thirty_day_expired, status)
  values
    (now(), p_threshold_hours, v_count, v_converted, v_expired, 'success');

  return v_count;
exception when others then
  v_err := sqlerrm;
  insert into public.abandoned_cart_detection_log
    (run_at, threshold_hours, new_detections, converted_expired, thirty_day_expired, error_message, status)
  values
    (now(), p_threshold_hours, 0, 0, 0, v_err, 'error');
  return 0;
end;
$$;

grant execute on function public.detect_abandoned_carts to authenticated;
revoke execute on function public.detect_abandoned_carts(int) from public;

-- Schedule detect_abandoned_carts to run every 15 minutes (idempotent)
do $$
begin
  if not exists (
    select 1 from cron.job where jobname = 'detect-abandoned-carts-15min'
  ) then
    perform cron.schedule(
      'detect-abandoned-carts-15min',
      '*/15 * * * *',
      'select public.detect_abandoned_carts(24);'
    );
  end if;
end $$;
