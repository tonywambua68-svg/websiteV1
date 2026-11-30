-- Business & Bulk Sales: quotation enquiries and line items.
-- Customers (anon) can submit an enquiry; only staff can read/update.

create table if not exists public.bulk_enquiries (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  organisation_name text not null,
  contact_name text not null,
  business_email text,
  phone text,
  organisation_type text,
  delivery_location text,
  expected_timeline text,
  budget text,
  additional_requirements text,
  consent boolean not null default false,
  status text not null default 'new',
  internal_notes text,
  quoted_amount numeric(12,2),
  quote_valid_until date,
  quote_date date,
  response_sent text,
  quote_terms text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.bulk_enquiry_items (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.bulk_enquiries(id) on delete cascade,
  product text not null,
  specification text,
  quantity integer not null default 1 check (quantity > 0),
  unit_price numeric(12,2),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists bulk_enquiry_items_enquiry_idx on public.bulk_enquiry_items(enquiry_id);
create index if not exists bulk_enquiries_status_idx on public.bulk_enquiries(status);
create index if not exists bulk_enquiries_created_idx on public.bulk_enquiries(created_at desc);

-- updated_at maintenance
create or replace function public.touch_bulk_enquiry()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists bulk_enquiries_touch on public.bulk_enquiries;
create trigger bulk_enquiries_touch before update on public.bulk_enquiries
  for each row execute function public.touch_bulk_enquiry();

-- Row level security
alter table public.bulk_enquiries enable row level security;
alter table public.bulk_enquiry_items enable row level security;

-- Anyone (including anonymous customers) may submit an enquiry.
drop policy if exists bulk_enquiries_insert on public.bulk_enquiries;
create policy bulk_enquiries_insert on public.bulk_enquiries for insert to anon, authenticated
  with check (
    char_length(organisation_name) > 1
    and char_length(contact_name) > 1
    and consent = true
  );

drop policy if exists bulk_enquiry_items_insert on public.bulk_enquiry_items;
create policy bulk_enquiry_items_insert on public.bulk_enquiry_items for insert to anon, authenticated
  with check (char_length(product) > 0 and quantity > 0);

-- Staff only: read and manage enquiries.
drop policy if exists bulk_enquiries_staff_select on public.bulk_enquiries;
create policy bulk_enquiries_staff_select on public.bulk_enquiries for select to authenticated
  using (public.current_profile_role() in ('owner', 'manager', 'sales_assistant'));

drop policy if exists bulk_enquiries_staff_update on public.bulk_enquiries;
create policy bulk_enquiries_staff_update on public.bulk_enquiries for update to authenticated
  using (public.current_profile_role() in ('owner', 'manager', 'sales_assistant'))
  with check (public.current_profile_role() in ('owner', 'manager', 'sales_assistant'));

drop policy if exists bulk_enquiry_items_staff_select on public.bulk_enquiry_items;
create policy bulk_enquiry_items_staff_select on public.bulk_enquiry_items for select to authenticated
  using (public.current_profile_role() in ('owner', 'manager', 'sales_assistant'));

drop policy if exists bulk_enquiry_items_staff_update on public.bulk_enquiry_items;
create policy bulk_enquiry_items_staff_update on public.bulk_enquiry_items for update to authenticated
  using (public.current_profile_role() in ('owner', 'manager', 'sales_assistant'))
  with check (public.current_profile_role() in ('owner', 'manager', 'sales_assistant'));

drop policy if exists bulk_enquiry_items_staff_delete on public.bulk_enquiry_items;
create policy bulk_enquiry_items_staff_delete on public.bulk_enquiry_items for delete to authenticated
  using (public.current_profile_role() in ('owner', 'manager'));

-- Grants
grant insert on public.bulk_enquiries, public.bulk_enquiry_items to anon, authenticated;
grant select, update on public.bulk_enquiries, public.bulk_enquiry_items to authenticated;
grant delete on public.bulk_enquiry_items to authenticated;