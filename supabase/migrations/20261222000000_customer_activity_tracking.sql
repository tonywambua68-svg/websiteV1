-- Phase 1: Customer activity tracking
-- Records every customer touchpoint (product views, cart events, checkout, orders, support, email engagement).
-- Additive and idempotent.

create table if not exists public.customer_activities (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers (id) on delete cascade,
  session_id text not null,
  event_type text not null check (event_type in (
    'product_viewed',
    'product_added_to_cart',
    'cart_updated',
    'cart_removed_from_cart',
    'checkout_started',
    'order_placed',
    'order_cancelled',
    'order_paid',
    'support_contacted',
    'email_opened',
    'email_clicked',
    'cart_abandoned'
  )),
  event_source text not null default 'storefront' check (event_source in ('storefront','admin','email','support')),
  product_id uuid references public.products (id) on delete set null,
  order_id uuid references public.orders (id) on delete set null,
  cart_id uuid references public.carts (id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.customer_activities enable row level security;

drop policy if exists customer_activities_staff_all on public.customer_activities;
create policy customer_activities_staff_all on public.customer_activities
  for all to authenticated
  using (public.current_profile_role() in ('owner','manager','sales_assistant'))
  with check (public.current_profile_role() in ('owner','manager','sales_assistant'));

drop policy if exists customer_activities_own_select on public.customer_activities;
create policy customer_activities_own_select on public.customer_activities
  for select to authenticated
  using (
    customer_id in (
      select id from public.customers where user_id = auth.uid()
    )
  );

grant select, insert, update, delete on public.customer_activities to authenticated;

create index if not exists customer_activities_customer_idx on public.customer_activities (customer_id, created_at desc);
create index if not exists customer_activities_event_idx on public.customer_activities (event_type, created_at desc);
create index if not exists customer_activities_session_idx on public.customer_activities (session_id);
create index if not exists customer_activities_order_idx on public.customer_activities (order_id);

-- Helper: record a customer activity from the frontend (best-effort, never throws).
create or replace function public.record_customer_activity(
  p_customer_id uuid,
  p_session_id text,
  p_event_type text,
  p_event_source text default 'storefront',
  p_product_id uuid default null,
  p_order_id uuid default null,
  p_cart_id uuid default null,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.customer_activities
    (customer_id, session_id, event_type, event_source, product_id, order_id, cart_id, metadata, created_at)
  values
    (p_customer_id, p_session_id, p_event_type, p_event_source, p_product_id, p_order_id, p_cart_id, p_metadata, now());
exception when others then null;
end;
$$;

grant execute on function public.record_customer_activity to authenticated, anon;
