-- Banner manager and name-list import discovery (additive).
create table if not exists public.banners (
  id uuid primary key default gen_random_uuid(),
  placement text not null default 'home',
  title text not null default '',
  subtitle text not null default '',
  button_label text not null default '',
  link text not null default '',
  desktop_url text not null,
  mobile_url text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists banners_placement_idx on public.banners (placement, sort_order);

alter table public.banners enable row level security;
drop policy if exists banners_public_read on public.banners;
create policy banners_public_read on public.banners for select using (
  is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())
);
drop policy if exists banners_manage on public.banners;
create policy banners_manage on public.banners for all using (
  public.current_profile_role() in ('owner','manager')
) with check (public.current_profile_role() in ('owner','manager'));

insert into storage.buckets (id, name, public)
values ('banners','banners', true)
on conflict (id) do nothing;

drop policy if exists banners_storage_read on storage.objects;
create policy banners_storage_read on storage.objects for select using (bucket_id = 'banners');
drop policy if exists banners_storage_write on storage.objects;
create policy banners_storage_write on storage.objects for insert to authenticated with check (
  bucket_id = 'banners' and public.current_profile_role() in ('owner','manager')
);
drop policy if exists banners_storage_update on storage.objects;
create policy banners_storage_update on storage.objects for update to authenticated using (
  bucket_id = 'banners' and public.current_profile_role() in ('owner','manager')
);

-- Name-list discovery status is stored on the existing import row.
alter table public.product_imports add column if not exists discovery_confidence int;
alter table public.product_imports add column if not exists discovery_source text;
grant select on public.banners to anon, authenticated;
grant insert, update, delete on public.banners to authenticated;
