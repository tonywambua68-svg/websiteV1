-- Admin-configurable payment settings (single row).
-- Paybill (manual) and STK Push are independently toggled here.
-- No secrets are stored in this table; Daraja secrets stay server-side.

create table if not exists public.payment_settings (
  id integer primary key default 1 check (id = 1),
  paybill_enabled boolean not null default false,
  paybill_number text,
  paybill_business_name text,
  paybill_instructions text,
  stk_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

insert into public.payment_settings (id) values (1) on conflict (id) do nothing;

alter table public.payment_settings enable row level security;

drop policy if exists payment_settings_read on public.payment_settings;
create policy payment_settings_read on public.payment_settings for select to anon, authenticated using (true);

drop policy if exists payment_settings_update on public.payment_settings;
create policy payment_settings_update on public.payment_settings for update to authenticated
  using (public.current_profile_role() in ('owner', 'manager'))
  with check (public.current_profile_role() in ('owner', 'manager'));

grant select on public.payment_settings to anon, authenticated;
grant update on public.payment_settings to authenticated;