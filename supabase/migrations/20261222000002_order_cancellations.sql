-- Phase 3: Order cancellation management
-- Tracks cancellation requests and processed cancellations for orders.
-- Additive and idempotent.

create table if not exists public.order_cancellations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  customer_id uuid references public.customers (id) on delete set null,
  requested_by uuid references public.profiles (id),
  processed_by uuid references public.profiles (id),
  reason text not null check (char_length(reason) between 3 and 1000),
  reason_category text not null default 'other' check (reason_category in (
    'duplicate_order','found_better_price','delivery_delay','changed_mind',
    'stock_unavailable','payment_issue','other'
  )),
  status text not null default 'pending' check (status in ('pending','approved','rejected','completed')),
  refund_amount numeric(12,2) check (refund_amount >= 0),
  refund_status text check (refund_status in ('none','pending','completed','failed')),
  refund_reference text,
  notes text,
  requested_at timestamptz not null default now(),
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.order_cancellations enable row level security;

drop policy if exists order_cancellations_staff_all on public.order_cancellations;
create policy order_cancellations_staff_all on public.order_cancellations
  for all to authenticated
  using (public.current_profile_role() in ('owner','manager','sales_assistant'))
  with check (public.current_profile_role() in ('owner','manager','sales_assistant'));

drop policy if exists order_cancellations_own_select on public.order_cancellations;
create policy order_cancellations_own_select on public.order_cancellations
  for select to authenticated
  using (
    customer_id in (
      select id from public.customers where user_id = auth.uid()
    )
  );

drop policy if exists order_cancellations_own_insert on public.order_cancellations;
create policy order_cancellations_own_insert on public.order_cancellations
  for insert to authenticated
  with check (
    customer_id in (
      select id from public.customers where user_id = auth.uid()
    )
  );

grant select, insert, update, delete on public.order_cancellations to authenticated;

create index if not exists order_cancellations_order_idx on public.order_cancellations (order_id);
create index if not exists order_cancellations_customer_idx on public.order_cancellations (customer_id);
create index if not exists order_cancellations_status_idx on public.order_cancellations (status, created_at desc);
create index if not exists order_cancellations_requested_idx on public.order_cancellations (requested_at desc);

-- Helper: staff approves or rejects a cancellation, optionally marking the order cancelled.
create or replace function public.process_order_cancellation(
  p_cancellation_id uuid,
  p_action text,
  p_processed_by uuid,
  p_refund_amount numeric(12,2) default null,
  p_refund_status text default null,
  p_refund_reference text default null,
  p_notes text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id uuid;
  v_customer_id uuid;
begin
  update public.order_cancellations
  set status = p_action,
      processed_by = p_processed_by,
      processed_at = now(),
      refund_amount = coalesce(p_refund_amount, refund_amount),
      refund_status = coalesce(p_refund_status, refund_status),
      refund_reference = coalesce(p_refund_reference, refund_reference),
      notes = coalesce(p_notes, notes),
      updated_at = now()
  where id = p_cancellation_id
    and status = 'pending'
  returning order_id, customer_id into v_order_id, v_customer_id;

  if p_action = 'completed' and v_order_id is not null then
    update public.orders
    set status = 'cancelled', updated_at = now()
    where id = v_order_id
      and status not in ('cancelled','refunded','delivered');

    insert into public.customer_activities
      (customer_id, session_id, event_type, event_source, order_id, metadata, created_at)
    values
      (v_customer_id, v_customer_id::text, 'order_cancelled', 'admin', v_order_id,
       jsonb_build_object('cancellation_id', p_cancellation_id, 'refund_amount', p_refund_amount), now());
  end if;
exception when others then null;
end;
$$;

grant execute on function public.process_order_cancellation to authenticated;
