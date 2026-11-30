-- Phase 5: connect customer engagement to admin (additive, idempotent).
alter table public.newsletter_subscriptions add column if not exists status text not null default 'active';
alter table public.newsletter_subscriptions add column if not exists consent boolean not null default true;
alter table public.newsletter_subscriptions add column if not exists unsubscribed_at timestamptz;

create table if not exists public.newsletter_campaigns (
  id uuid primary key default gen_random_uuid(),
  subject text not null check (char_length(subject) between 1 and 200),
  body text not null,
  status text not null default 'draft' check (status in ('draft','scheduled','sent')),
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

alter table public.newsletter_subscriptions enable row level security;
alter table public.newsletter_campaigns enable row level security;

-- Customers may unsubscribe any address (low-risk, no data exposure).
drop policy if exists newsletter_unsubscribe on public.newsletter_subscriptions;
create policy newsletter_unsubscribe on public.newsletter_subscriptions
  for update to anon, authenticated using (true) with check (status = 'unsubscribed');

-- Owner/manager full control over subscribers.
drop policy if exists newsletter_staff_all on public.newsletter_subscriptions;
create policy newsletter_staff_all on public.newsletter_subscriptions
  for all to authenticated
  using (public.current_profile_role() in ('owner','manager'))
  with check (public.current_profile_role() in ('owner','manager'));

drop policy if exists newsletter_campaigns_staff on public.newsletter_campaigns;
create policy newsletter_campaigns_staff on public.newsletter_campaigns
  for all to authenticated
  using (public.current_profile_role() in ('owner','manager'))
  with check (public.current_profile_role() in ('owner','manager'));

-- Support requests: reference, category, internal notes, updated_at.
alter table public.customer_inquiries add column if not exists reference text;
alter table public.customer_inquiries add column if not exists category text;
alter table public.customer_inquiries add column if not exists internal_notes text;
alter table public.customer_inquiries add column if not exists updated_at timestamptz not null default now();

grant select, update on public.newsletter_subscriptions to anon, authenticated;
grant select, insert, update, delete on public.newsletter_campaigns to authenticated;
grant update on public.customer_inquiries to authenticated;