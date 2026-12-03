-- ---------------------------------------------------------------------------
-- Phase 4: Web Push / PWA notifications (additive, non-destructive)
-- Adds push_subscriptions table + RLS. Reuses business_settings for owner
-- notification preferences (no new settings table). No existing object altered.
-- ---------------------------------------------------------------------------

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  is_active boolean not null default true,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists push_subscriptions_user_idx on public.push_subscriptions(user_id) where is_active;
create index if not exists push_subscriptions_last_seen_idx on public.push_subscriptions(last_seen_at);

alter table public.push_subscriptions enable row level security;

-- Owner/manager staff can read their own subscriptions; service role manages all.
drop policy if exists push_subscriptions_staff_select on public.push_subscriptions;
create policy push_subscriptions_staff_select on public.push_subscriptions
  for select to authenticated
  using (user_id = auth.uid() and public.current_profile_role() in ('owner','manager'));

drop policy if exists push_subscriptions_service_all on public.push_subscriptions;
create policy push_subscriptions_service_all on public.push_subscriptions
  for all to authenticated
  using (public.is_service_role())
  with check (public.is_service_role());

-- Self-service insert/update/delete for the authenticated owner/manager row.
drop policy if exists push_subscriptions_self_write on public.push_subscriptions;
create policy push_subscriptions_self_write on public.push_subscriptions
  for insert to authenticated
  with check (user_id = auth.uid() and public.current_profile_role() in ('owner','manager'));

drop policy if exists push_subscriptions_self_update on public.push_subscriptions;
create policy push_subscriptions_self_update on public.push_subscriptions
  for update to authenticated
  using (user_id = auth.uid() and public.current_profile_role() in ('owner','manager'))
  with check (user_id = auth.uid() and public.current_profile_role() in ('owner','manager'));

drop policy if exists push_subscriptions_self_delete on public.push_subscriptions;
create policy push_subscriptions_self_delete on public.push_subscriptions
  for delete to authenticated
  using (user_id = auth.uid() and public.current_profile_role() in ('owner','manager'));

grant select, insert, update, delete on public.push_subscriptions to authenticated;

-- ---------------------------------------------------------------------------
-- Expired subscription cleanup helper (service role / scheduled invocation).
-- Deactivates stale endpoints (not seen in 90 days) and hard-deletes >180 days.
-- ---------------------------------------------------------------------------
create or replace function public.prune_push_subscriptions()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  update public.push_subscriptions
    set is_active = false
    where is_active and last_seen_at < now() - interval '90 days';
  get diagnostics v_count = row_count;

  delete from public.push_subscriptions
    where last_seen_at < now() - interval '180 days';

  return v_count;
end;
$$;

revoke all on function public.prune_push_subscriptions() from public;
grant execute on function public.prune_push_subscriptions() to service_role;