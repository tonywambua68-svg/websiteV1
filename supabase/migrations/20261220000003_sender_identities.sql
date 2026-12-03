-- Sender identities table for email routing
-- Referenced by email_templates and admin email triggers
-- Additive and idempotent

create table if not exists public.sender_identities (
  key text primary key,
  name text not null,
  email text not null,
  formatted text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.sender_identities (key, name, email, formatted) values
  ('orders', 'OREMITECH Orders', 'orders@mail.oremitech.co.ke', 'OREMITECH Orders <orders@mail.oremitech.co.ke>'),
  ('support', 'OREMITECH Support', 'support@mail.oremitech.co.ke', 'OREMITECH Support <support@mail.oremitech.co.ke>'),
  ('updates', 'OREMITECH Updates', 'updates@mail.oremitech.co.ke', 'OREMITECH Updates <updates@mail.oremitech.co.ke>')
on conflict (key) do update set
  name = excluded.name,
  email = excluded.email,
  formatted = excluded.formatted,
  updated_at = now();

alter table public.sender_identities enable row level security;

drop policy if exists sender_identities_staff on public.sender_identities;
create policy sender_identities_staff on public.sender_identities
  for select to authenticated
  using (public.current_profile_role() in ('owner', 'manager'));

grant select on public.sender_identities to authenticated;