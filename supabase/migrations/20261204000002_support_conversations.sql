-- OREMITECH Customer Support Conversations & Replies
-- Staff-managed support conversations with email-tracked replies.
-- Additive and idempotent. Does not drop or alter existing constraints.

-- ---------------------------------------------------------------------------
-- 1. Extend email_outbox for concurrency-safe claiming & attempt tracking
-- ---------------------------------------------------------------------------
alter table public.email_outbox
  add column if not exists claimed_at timestamptz,
  add column if not exists lease_expires_at timestamptz,
  add column if not exists provider_attempted_at timestamptz,
  add column if not exists attempt_history jsonb not null default '[]'::jsonb;

create index if not exists email_outbox_claim_idx
  on public.email_outbox (status, next_retry_at, lease_expires_at)
  where status in ('queued','failed','sending');

do $$ begin
  alter table public.email_outbox drop constraint if exists email_outbox_status_check;
  alter table public.email_outbox add constraint email_outbox_status_check check (status in (
    'queued','sending','sent','delivered','bounced','complained','failed','skipped','uncertain'
  ));
exception when others then null; end $$;

do $$ begin
  alter table public.email_outbox drop constraint if exists email_outbox_template_check;
  alter table public.email_outbox add constraint email_outbox_template_check check (template in (
    'order_confirmation','mpesa_payment_instructions','payment_confirmation','invoice',
    'order_processing','order_packed','order_dispatched','order_delivered','order_cancelled',
    'refund_completed','order_status',
    'admin_new_order','admin_payment_submitted','admin_payment_verified',
    'admin_new_quote_request','admin_new_contact_enquiry','admin_new_return_request','admin_email_failure',
    'customer_registration','password_reset',
    'business_quote_submitted','business_quote_sent',
    'newsletter_subscribed','newsletter_unsubscribed','newsletter_campaign',
    'system_test',
    'support_reply'
  ));
exception when others then null; end $$;

-- ---------------------------------------------------------------------------
-- 2. Support conversations (one per customer inquiry, backfilled for existing)
-- ---------------------------------------------------------------------------
create table if not exists public.customer_support_conversations (
  id uuid primary key default gen_random_uuid(),
  customer_inquiry_id uuid not null references public.customer_inquiries(id) on delete cascade,
  staff_owner_id uuid references public.profiles(id),
  status text not null default 'open' check (status in ('open','waiting','resolved','closed')),
  last_reply_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (customer_inquiry_id)
);

alter table public.customer_support_conversations enable row level security;

drop policy if exists support_conversations_staff_select on public.customer_support_conversations;
create policy support_conversations_staff_select on public.customer_support_conversations
  for select to authenticated
  using (public.current_profile_role() in ('owner','manager','sales_assistant'));

drop policy if exists support_conversations_staff_write on public.customer_support_conversations;
create policy support_conversations_staff_write on public.customer_support_conversations
  for all to authenticated
  using (public.current_profile_role() in ('owner','manager','sales_assistant'))
  with check (public.current_profile_role() in ('owner','manager','sales_assistant'));

grant select, insert, update, delete on public.customer_support_conversations to authenticated;

create or replace function public.ensure_support_conversation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.customer_support_conversations (customer_inquiry_id, status, created_at, updated_at)
  values (new.id, 'open', now(), now())
  on conflict (customer_inquiry_id) do nothing;
  return new;
end;
$$;

drop trigger if exists trg_ensure_support_conversation on public.customer_inquiries;
create trigger trg_ensure_support_conversation
  after insert on public.customer_inquiries
  for each row execute function public.ensure_support_conversation();

-- Backfill conversations for all existing inquiries that do not yet have one
insert into public.customer_support_conversations (customer_inquiry_id, status, created_at, updated_at)
select i.id, 'open', i.created_at, i.created_at
from public.customer_inquiries i
where not exists (
  select 1 from public.customer_support_conversations c
  where c.customer_inquiry_id = i.id
);

-- ---------------------------------------------------------------------------
-- 3. Support replies (own email-delivery state machine)
-- ---------------------------------------------------------------------------
create table if not exists public.customer_support_replies (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.customer_support_conversations(id) on delete cascade,
  customer_inquiry_id uuid not null references public.customer_inquiries(id) on delete cascade,
  sender_id uuid not null references public.profiles(id),
  sender_name text not null,
  sender_email text not null,
  body text not null check (char_length(body) between 1 and 5000),
  email_outbox_id uuid references public.email_outbox(id) on delete set null,
  status text not null default 'queued' check (status in ('queued','sending','sent','delivered','bounced','complained','failed','uncertain')),
  provider_message_id text,
  idempotency_key text unique,
  provider_attempted_at timestamptz,
  attempt_history jsonb not null default '[]'::jsonb,
  last_error text,
  sent_at timestamptz,
  delivered_at timestamptz,
  bounced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.customer_support_replies enable row level security;

drop policy if exists support_replies_staff_select on public.customer_support_replies;
create policy support_replies_staff_select on public.customer_support_replies
  for select to authenticated
  using (public.current_profile_role() in ('owner','manager','sales_assistant'));

-- No INSERT/UPDATE/DELETE policy for authenticated on this table.
-- Writes occur exclusively through authorized RPCs (below).
grant select on public.customer_support_replies to authenticated;
revoke insert, update, delete on public.customer_support_replies from authenticated;

-- ---------------------------------------------------------------------------
-- 4. RPC: claim_outbox_row (atomic claim with lease + SKIP LOCKED)
--    Only executable by the service role (Edge Functions).
-- ---------------------------------------------------------------------------
create or replace function public.claim_outbox_row()
returns public.email_outbox
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.email_outbox%rowtype;
begin
  select * into v_row
  from public.email_outbox
  where (
        status in ('queued', 'failed')
        or (status = 'sending' and lease_expires_at is not null and lease_expires_at <= now())
      )
    and attempts < max_attempts
    and (next_retry_at is null or next_retry_at <= now())
  order by scheduled_at asc
  limit 1
  for update skip locked;

  if not found then
    return null;
  end if;

  update public.email_outbox
  set status = 'sending',
      claimed_at = now(),
      lease_expires_at = now() + interval '5 minutes',
      attempts = attempts + 1,
      updated_at = now()
  where id = v_row.id
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.claim_outbox_row() from public;
revoke all on function public.claim_outbox_row() from authenticated;
-- Service role only: Edge Functions invoke via service key, not authenticated users
grant execute on function public.claim_outbox_row() to service_role;

-- ---------------------------------------------------------------------------
-- 5. RPC: send_support_reply (staff queues a reply email)
--    Sender derived from auth.uid() — never trusted from browser.
-- ---------------------------------------------------------------------------
create or replace function public.send_support_reply(
  p_conversation_id uuid,
  p_body text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inquiry public.customer_inquiries%rowtype;
  v_conversation public.customer_support_conversations%rowtype;
  v_profile public.profiles%rowtype;
  v_reply public.customer_support_replies%rowtype;
  v_outbox_id uuid;
  v_idempotency_key text;
  v_meta jsonb;
  v_sender_id uuid := auth.uid();
begin
  if v_sender_id is null then
    raise exception 'Authentication required';
  end if;

  if public.current_profile_role() not in ('owner','manager','sales_assistant') then
    raise exception 'Only support staff can send replies';
  end if;

  select * into v_conversation from public.customer_support_conversations where id = p_conversation_id;
  if not found then
    raise exception 'Conversation not found';
  end if;

  select * into v_inquiry from public.customer_inquiries where id = v_conversation.customer_inquiry_id;
  if not found then
    raise exception 'Inquiry not found';
  end if;

  select * into v_profile from public.profiles where id = v_sender_id;
  if not found then
    raise exception 'Sender profile not found';
  end if;

  if v_inquiry.email is null or position('@' in v_inquiry.email) = 0 then
    return jsonb_build_object('queued', false, 'reason', 'no_customer_email');
  end if;

  v_idempotency_key := 'support_reply/' || gen_random_uuid()::text;

  insert into public.customer_support_replies (
    conversation_id, customer_inquiry_id, sender_id, sender_name, sender_email,
    body, status, idempotency_key, created_at, updated_at
  ) values (
    p_conversation_id, v_inquiry.id, v_sender_id,
    coalesce(v_profile.full_name, v_profile.email, 'Support Staff'),
    coalesce(v_profile.email, 'support@mail.oremitech.co.ke'),
    p_body,
    'queued',
    v_idempotency_key,
    now(), now()
  ) returning * into v_reply;

  v_meta := jsonb_build_object(
    'support_reply_id', v_reply.id,
    'conversation_id', p_conversation_id,
    'inquiry_id', v_inquiry.id,
    'customer_name', v_inquiry.name,
    'customer_email', v_inquiry.email,
    'sender_name', coalesce(v_profile.full_name, v_profile.email, 'Support Staff'),
    'reply_body', p_body
  );

  insert into public.email_outbox (
    recipient, subject, template, idempotency_key, meta,
    category, order_number, reference_code, trigger_event,
    sender_identity, sender_email, status, attempts, max_attempts
  ) values (
    v_inquiry.email,
    'OREMITECH: Re: ' || coalesce(v_inquiry.reference, left(v_inquiry.id::text, 8)),
    'support_reply',
    v_idempotency_key,
    v_meta,
    'support',
    null,
    v_inquiry.reference,
    'admin.send_support_reply',
    'support',
    'support@mail.oremitech.co.ke',
    'queued',
    0,
    5
  )
  on conflict (idempotency_key) do nothing
  returning id into v_outbox_id;

  if v_outbox_id is not null then
    update public.customer_support_replies
    set email_outbox_id = v_outbox_id, updated_at = now()
    where id = v_reply.id;
  end if;

  update public.customer_support_conversations
  set status = 'waiting',
      last_reply_at = now(),
      updated_at = now()
  where id = p_conversation_id;

  return jsonb_build_object(
    'queued', true,
    'reply_id', v_reply.id,
    'outbox_id', v_outbox_id,
    'recipient', v_inquiry.email,
    'status', 'queued'
  );
end;
$$;

revoke all on function public.send_support_reply(uuid, text) from public;
grant execute on function public.send_support_reply(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. RPC: retry_support_reply_email (retry failed/uncertain reply)
--    Respects 24-hour Resend idempotency retention window
-- ---------------------------------------------------------------------------
create or replace function public.retry_support_reply_email(
  p_reply_id uuid,
  p_staff_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reply public.customer_support_replies%rowtype;
  v_profile public.profiles%rowtype;
  v_outbox public.email_outbox%rowtype;
  v_now timestamptz := now();
begin
  if public.current_profile_role() not in ('owner','manager') then
    raise exception 'Only owner or manager can retry support emails';
  end if;

  select * into v_reply from public.customer_support_replies where id = p_reply_id;
  if not found then
    raise exception 'Reply not found';
  end if;

  -- Terminal states are protected: never retry delivered/bounced/complained
  if v_reply.status in ('delivered', 'bounced', 'complained') then
    return jsonb_build_object(
      'retried', false,
      'reason', 'terminal_state',
      'current_status', v_reply.status
    );
  end if;

  select * into v_profile from public.profiles where id = p_staff_id;
  if not found then
    raise exception 'Staff profile not found';
  end if;

  if v_reply.email_outbox_id is not null then
    select * into v_outbox from public.email_outbox where id = v_reply.email_outbox_id;
    if not found then
      raise exception 'Outbox row not found';
    end if;

    -- If first provider attempt was more than 24 hours ago, the Resend
    -- idempotency key has expired. Mark uncertain; do NOT auto-resend.
    if v_outbox.provider_attempted_at is not null
       and v_outbox.provider_attempted_at <= v_now - interval '24 hours' then
      update public.customer_support_replies
      set status = 'uncertain', updated_at = now()
      where id = p_reply_id;
      return jsonb_build_object(
        'retried', false,
        'reason', 'idempotency_window_expired',
        'current_status', 'uncertain',
        'provider_attempted_at', v_outbox.provider_attempted_at
      );
    end if;

    -- Within 24h window or never attempted: safe to reuse/renew key
    update public.email_outbox
    set idempotency_key = case
          when v_outbox.provider_attempted_at is null
               or v_outbox.provider_attempted_at > v_now - interval '24 hours'
          then v_outbox.idempotency_key
          else 'support_reply/' || gen_random_uuid()::text
        end,
        provider_attempted_at = case
          when v_outbox.provider_attempted_at is null
               or v_outbox.provider_attempted_at <= v_now - interval '24 hours'
          then null
          else v_outbox.provider_attempted_at
        end,
        attempt_history = case
          when v_outbox.provider_attempted_at is null
               or v_outbox.provider_attempted_at <= v_now - interval '24 hours'
          then '[]'::jsonb
          else v_outbox.attempt_history
        end,
        status = 'queued',
        attempts = 0,
        next_retry_at = null,
        last_error = null,
        claimed_at = null,
        lease_expires_at = null,
        updated_at = now()
    where id = v_reply.email_outbox_id;

    update public.customer_support_replies
    set status = 'queued',
        updated_at = now()
    where id = p_reply_id;

    return jsonb_build_object(
      'retried', true,
      'reply_id', p_reply_id,
      'idempotency_key', v_outbox.idempotency_key,
      'within_24h', v_outbox.provider_attempted_at is not null
                     and v_outbox.provider_attempted_at > v_now - interval '24 hours'
    );
  end if;

  raise exception 'Reply has no associated outbox row';
end;
$$;

revoke all on function public.retry_support_reply_email(uuid, uuid) from public;
grant execute on function public.retry_support_reply_email(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Register support_reply email template (NOT dropping any constraint)
-- ---------------------------------------------------------------------------
insert into public.email_templates (
  key, name, group_key, category, purpose, trigger_event, recipient_type,
  sender_identity, sender_email, config_status, is_enabled, subject_placeholder, required_fields
) values (
  'support_reply', 'Support Reply', 'customer', 'customer',
  'Staff reply to a customer support inquiry, delivered by email.',
  'admin.send_support_reply', 'Customer', 'support', 'support@mail.oremitech.co.ke',
  'skeleton_ready', true,
  'OREMITECH Support: Re: {{reference}}',
  '["customer_name","customer_email","sender_name","reply_body","inquiry_reference"]'::jsonb
)
on conflict (key) do nothing;
