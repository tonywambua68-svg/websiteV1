-- Phase 2: Abandoned cart tracking
-- Detects carts with items that have not converted to an order within a configurable window.
-- Additive and idempotent.

create table if not exists public.abandoned_carts (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references public.carts (id) on delete cascade,
  customer_id uuid references public.customers (id) on delete set null,
  session_id text not null,
  subtotal numeric(12,2) not null check (subtotal >= 0),
  item_count int not null check (item_count > 0),
  status text not null default 'active' check (status in ('active','recovered','converted','expired')),
  recovered_at timestamptz,
  recovery_email_sent boolean not null default false,
  recovery_email_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists abandoned_carts_one_active_per_cart
  on public.abandoned_carts (cart_id, status)
  where status = 'active';

alter table public.abandoned_carts enable row level security;

drop policy if exists abandoned_carts_staff_all on public.abandoned_carts;
create policy abandoned_carts_staff_all on public.abandoned_carts
  for all to authenticated
  using (public.current_profile_role() in ('owner','manager','sales_assistant'))
  with check (public.current_profile_role() in ('owner','manager','sales_assistant'));

drop policy if exists abandoned_carts_own_select on public.abandoned_carts;
create policy abandoned_carts_own_select on public.abandoned_carts
  for select to authenticated
  using (
    customer_id in (
      select id from public.customers where user_id = auth.uid()
    )
  );

grant select, insert, update, delete on public.abandoned_carts to authenticated;

create index if not exists abandoned_carts_status_idx on public.abandoned_carts (status, created_at desc);
create index if not exists abandoned_carts_customer_idx on public.abandoned_carts (customer_id);
create index if not exists abandoned_carts_cart_idx on public.abandoned_carts (cart_id);

-- Helper: detect carts that have been idle past the threshold (default 24h) and have no
-- matching order placed after the cart's last update. Marks them active in abandoned_carts.
create or replace function public.detect_abandoned_carts(p_threshold_hours int default 24)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int := 0;
begin
  insert into public.abandoned_carts
    (cart_id, customer_id, session_id, subtotal, item_count, status, created_at, updated_at)
  select
    c.id,
    c.user_id,
    coalesce(ci.session_id, c.user_id::text),
    coalesce(sub.total, 0),
    coalesce(sub.item_count, 0),
    'active',
    now(),
    now()
  from public.carts c
  left join lateral (
    select sum(oi.quantity * p.selling_price) as total, sum(oi.quantity) as item_count
    from public.cart_items ci2
    join public.products p on p.id = ci2.product_id
    where ci2.cart_id = c.id
  ) sub on true
  left join lateral (
    select ci.session_id
    from public.cart_items ci
    where ci.cart_id = c.id
    limit 1
  ) ci on true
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

  -- Expire abandoned carts that have since been converted (an order placed after cart update)
  update public.abandoned_carts ac
  set status = 'converted', updated_at = now()
  where ac.status = 'active'
    and exists (
      select 1 from public.carts c
      join public.orders o on o.user_id = c.user_id
      where c.id = ac.cart_id and o.created_at > c.updated_at
    );

  -- Expire abandoned carts older than 30 days that were never recovered
  update public.abandoned_carts ac
  set status = 'expired', updated_at = now()
  where ac.status = 'active'
    and ac.created_at <= now() - interval '30 days';

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

grant execute on function public.detect_abandoned_carts to authenticated;
