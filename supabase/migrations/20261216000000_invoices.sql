-- OREMITECH Invoice System (master reusable invoice, immutable snapshots, audit)
-- Additive and idempotent. Safe on top of 20261215000000_complete_email_infrastructure.sql.

-- 1. Numbering -----------------------------------------------------------------
create sequence if not exists public.invoice_number_seq start 1;

create or replace function public.allocate_invoice_number()
returns text
language plpgsql
as $$
declare
  v_year text := to_char(now(), 'YYYY');
  v_seq bigint;
begin
  v_seq := nextval('public.invoice_number_seq');
  return 'INV-' || v_year || '-' || lpad(v_seq::text, 6, '0');
end;
$$;

-- 2. Invoices ------------------------------------------------------------------
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique,
  order_id uuid not null references public.orders(id) on delete restrict,
  customer_id uuid,
  guest_name text not null,
  guest_email text,
  guest_phone text not null,
  status text not null default 'issued' check (status in ('issued','paid','void')),
  payment_status text not null default 'pending' check (payment_status in ('pending','paid','refunded')),
  currency text not null default 'KES',
  subtotal numeric not null,
  discount numeric not null default 0,
  delivery_fee numeric not null default 0,
  tax numeric not null default 0,
  total numeric not null,
  amount_paid numeric not null default 0,
  balance numeric not null default 0,
  payment_method text,
  payment_reference text,
  paid_at timestamptz,
  issued_at timestamptz not null default now(),
  pdf_path text,
  snapshot jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint invoices_order_unique unique (order_id)
);

create index if not exists invoices_order_idx on public.invoices (order_id);
create index if not exists invoices_customer_idx on public.invoices (customer_id);
create index if not exists invoices_issued_idx on public.invoices (issued_at desc);
create index if not exists invoices_status_idx on public.invoices (payment_status);

-- 3. Audit ---------------------------------------------------------------------
create table if not exists public.invoice_audit (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid references public.invoices(id) on delete cascade,
  action text not null,
  actor uuid,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists invoice_audit_invoice_idx on public.invoice_audit (invoice_id, created_at desc);

-- 4. RLS -----------------------------------------------------------------------
alter table public.invoices enable row level security;
alter table public.invoice_audit enable row level security;

drop policy if exists invoices_staff_select on public.invoices;
create policy invoices_staff_select on public.invoices
  for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('owner','manager')));

drop policy if exists invoices_staff_update on public.invoices;
create policy invoices_staff_update on public.invoices
  for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('owner','manager')))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('owner','manager')));

drop policy if exists invoices_customer_select on public.invoices;
create policy invoices_customer_select on public.invoices
  for select to authenticated
  using (
    customer_id = auth.uid()
    or (guest_email is not null and guest_email = (select p.email from public.profiles p where p.id = auth.uid()))
  );

drop policy if exists invoice_audit_staff_select on public.invoice_audit;
create policy invoice_audit_staff_select on public.invoice_audit
  for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('owner','manager')));

-- 5. Customer self-service list (logged-in customers only) ---------------------
create or replace function public.get_my_invoices()
returns table (
  id uuid, invoice_number text, order_id uuid, order_number text,
  status text, payment_status text, currency text, total numeric,
  amount_paid numeric, balance numeric, issued_at timestamptz, paid_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select i.id, i.invoice_number, i.order_id, o.order_number, i.status, i.payment_status,
         i.currency, i.total, i.amount_paid, i.balance, i.issued_at, i.paid_at
  from public.invoices i
  join public.orders o on o.id = i.order_id
  where auth.uid() is not null and (
    i.customer_id = auth.uid()
    or (i.guest_email is not null and i.guest_email = (select p.email from public.profiles p where p.id = auth.uid()))
  )
  order by i.issued_at desc;
$$;

-- 6. Private storage bucket for generated PDFs --------------------------------
insert into storage.buckets (id, name, public)
values ('invoices', 'invoices', false)
on conflict (id) do nothing;

drop policy if exists invoices_bucket_staff_select on storage.objects;
create policy invoices_bucket_staff_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'invoices'
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('owner','manager'))
  );