-- OREMITECH transactional email outbox, newsletter send tracking, and queue
-- triggers. Additive and idempotent. Email delivery is decoupled from order and
-- payment writes: a failure to send mail can never roll back an order/payment.

create table if not exists public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  recipient text not null,
  subject text not null,
  template text not null check (template in ('payment_confirmation','order_status','invoice')),
  status text not null default 'queued' check (status in ('queued','sending','sent','failed')),
  attempts int not null default 0,
  last_error text,
  provider_message_id text,
  idempotency_key text unique,
  meta jsonb not null default '{}'::jsonb,
  scheduled_at timestamptz not null default now(),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists email_outbox_status_idx on public.email_outbox (status, scheduled_at);

alter table public.email_outbox enable row level security;

drop policy if exists email_outbox_staff on public.email_outbox;
create policy email_outbox_staff on public.email_outbox
  for select to authenticated
  using (public.current_profile_role() in ('owner','manager','staff'));

-- Writes happen only through the service role inside edge functions.

create table if not exists public.newsletter_sends (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.newsletter_campaigns(id) on delete cascade,
  subscriber_id uuid references public.newsletter_subscriptions(id) on delete set null,
  email text not null,
  status text not null default 'queued' check (status in ('queued','sending','sent','failed')),
  provider_message_id text,
  error text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (campaign_id, email)
);

alter table public.newsletter_sends enable row level security;

drop policy if exists newsletter_sends_staff on public.newsletter_sends;
create policy newsletter_sends_staff on public.newsletter_sends
  for select to authenticated
  using (public.current_profile_role() in ('owner','manager'));

grant select on public.email_outbox to authenticated;
grant select on public.newsletter_sends to authenticated;

-- Queue a payment confirmation email once a payment is confirmed. The trigger
-- only inserts into the outbox; it never touches the payment record.
create or replace function public.queue_payment_confirmation_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_email text;
begin
  if new.status = 'confirmed' and (old.status is distinct from 'confirmed') then
    select * into v_order from public.orders where id = new.order_id;
    v_email := coalesce(v_order.guest_email, '');
    if v_email <> '' then
      insert into public.email_outbox (recipient, subject, template, idempotency_key, meta)
      values (
        v_email,
        'OREMITECH payment confirmed ' || v_order.order_number,
        'payment_confirmation',
        'payment/' || new.order_id || '/' || new.id,
        jsonb_build_object('order_id', new.order_id, 'payment_id', new.id, 'amount', new.amount, 'reference', new.reference)
      )
      on conflict (idempotency_key) do nothing;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_queue_payment_confirmation on public.payment_records;
create trigger trg_queue_payment_confirmation
after update on public.payment_records
for each row when (new.status = 'confirmed')
execute function public.queue_payment_confirmation_email();

-- Queue an order status update email whenever the status changes.
create or replace function public.queue_order_status_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text;
begin
  if new.status is distinct from old.status then
    v_email := coalesce(new.guest_email, '');
    if v_email <> '' then
      insert into public.email_outbox (recipient, subject, template, idempotency_key, meta)
      values (
        v_email,
        'OREMITECH order update ' || new.order_number,
        'order_status',
        'status/' || new.id || '/' || new.status,
        jsonb_build_object('order_id', new.id, 'status', new.status)
      )
      on conflict (idempotency_key) do nothing;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_queue_order_status on public.orders;
create trigger trg_queue_order_status
after update on public.orders
for each row when (new.status is distinct from old.status)
execute function public.queue_order_status_email();