-- OREMITECH: customer store follows
-- Allows authenticated customers to follow the official OREMITECH store.
-- Additive, idempotent, respects RLS.

create table if not exists public.customer_store_follows (
  customer_id uuid not null references public.profiles (id) on delete cascade,
  store_name text not null default 'OREMITECH SOLUTIONS',
  created_at timestamptz not null default now(),
  primary key (customer_id, store_name)
);

comment on table public.customer_store_follows is 'Customers following the OREMITECH store for updates and notifications.';

-- RLS: customers can only manage their own follows
alter table public.customer_store_follows enable row level security;

create policy "customers can view their own follows"
  on public.customer_store_follows
  for select
  using (auth.uid() = customer_id);

create policy "customers can insert their own follows"
  on public.customer_store_follows
  for insert
  with check (auth.uid() = customer_id);

create policy "customers can delete their own follows"
  on public.customer_store_follows
  for delete
  using (auth.uid() = customer_id);

-- Public read access for follower counts (store-level aggregation)
create policy "public can read follower counts"
  on public.customer_store_follows
  for select
  using (true);

-- Helper function to get follower count for the official store
create or replace function public.get_store_follower_count(p_store_name text default 'OREMITECH SOLUTIONS')
returns bigint
language sql
stable
security invoker
set search_path = public
as $$
  select count(*)::bigint
  from public.customer_store_follows
  where store_name = p_store_name;
$$;

grant execute on function public.get_store_follower_count(text) to anon, authenticated;

-- Helper function to check if current user follows the store
create or replace function public.current_user_follows_store(p_store_name text default 'OREMITECH SOLUTIONS')
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select exists (
    select 1
    from public.customer_store_follows
    where customer_id = auth.uid()
      and store_name = p_store_name
  );
$$;

grant execute on function public.current_user_follows_store(text) to anon, authenticated;

-- Helper function to toggle follow (insert if not exists, delete if exists)
create or replace function public.toggle_store_follow(p_store_name text default 'OREMITECH SOLUTIONS')
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_following boolean;
begin
  -- Check current follow status
  select exists (
    select 1
    from public.customer_store_follows
    where customer_id = auth.uid()
      and store_name = p_store_name
  ) into v_following;

  if v_following then
    -- Unfollow
    delete from public.customer_store_follows
    where customer_id = auth.uid()
      and store_name = p_store_name;
    return false; -- now unfollowed
  else
    -- Follow
    insert into public.customer_store_follows (customer_id, store_name)
    values (auth.uid(), p_store_name)
    on conflict do nothing;
    return true; -- now followed
  end if;
end;
$$;

grant execute on function public.toggle_store_follow(text) to authenticated;