-- Complete OREMITECH Email Infrastructure (Resend + Email Outbox + Templates + Triggers)
-- Additive and idempotent. Safe to run on top of 20261214000000_email_outbox_and_triggers.sql.
-- Email queueing never blocks checkout, payments, returns, or customer enquiries.

-- ---------------------------------------------------------------------------
-- 1. Business setting for admin notification inbox (never uses send-only mail.*)
-- ---------------------------------------------------------------------------
insert into public.business_settings (key, value)
values ('admin_notification_email', 'oremitechsolutions@gmail.com')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- 2. Email templates registry (configuration, grouping, enabled/disabled)
-- ---------------------------------------------------------------------------
create table if not exists public.email_templates (
  key text primary key,
  name text not null,
  group_key text not null check (group_key in ('customer','admin','auth','quotation','newsletter')),
  category text not null check (category in ('customer','admin','order','payment','invoice','shipping','account','quotation','newsletter','system')),
  purpose text not null,
  trigger_event text not null,
  recipient_type text not null,
  sender_identity text not null check (sender_identity in ('orders','support','updates')),
  sender_email text not null,
  config_status text not null default 'skeleton_ready' check (config_status in ('skeleton_ready','configured','auth_smtp_required','disabled')),
  is_enabled boolean not null default true,
  subject_placeholder text not null,
  required_fields jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.email_templates enable row level security;

drop policy if exists email_templates_staff_select on public.email_templates;
create policy email_templates_staff_select on public.email_templates
  for select to authenticated
  using (public.current_profile_role() in ('owner','manager'));

drop policy if exists email_templates_staff_update on public.email_templates;
create policy email_templates_staff_update on public.email_templates
  for update to authenticated
  using (public.current_profile_role() in ('owner','manager'))
  with check (public.current_profile_role() in ('owner','manager'));

grant select, update on public.email_templates to authenticated;

insert into public.email_templates (
  key, name, group_key, category, purpose, trigger_event, recipient_type,
  sender_identity, sender_email, config_status, is_enabled, subject_placeholder, required_fields
) values
  -- A. Customer notifications
  ('order_confirmation', 'Order Successfully Placed', 'customer', 'order',
   'Confirms that the customer order was recorded with itemized summary and payment status.',
   'orders.insert', 'Customer', 'orders', 'orders@mail.oremitech.co.ke', 'skeleton_ready', true,
   'OREMITECH order confirmation {{order_number}}',
   '["order_number","customer_name","created_at","items","subtotal","discount","delivery_fee","total","delivery_location","payment_method","payment_status","tracking_url"]'::jsonb),

  ('mpesa_payment_instructions', 'M-PESA Payment Instructions', 'customer', 'payment',
   'Provides verified PayBill number, account reference, and amount when M-PESA payment is pending.',
   'orders.mpesa_pending', 'Customer', 'orders', 'orders@mail.oremitech.co.ke', 'skeleton_ready', true,
   'M-PESA payment instructions for order {{order_number}}',
   '["order_number","customer_name","total","paybill_number","paybill_business_name","paybill_instructions","tracking_url"]'::jsonb),

  ('payment_confirmation', 'Payment Successfully Verified', 'customer', 'payment',
   'Confirms verified M-PESA or manual payment with official receipt/reference.',
   'payment_records.confirmed', 'Customer', 'orders', 'orders@mail.oremitech.co.ke', 'skeleton_ready', true,
   'OREMITECH payment confirmed {{order_number}}',
   '["order_number","amount","reference","provider","confirmed_at","totals","tracking_url"]'::jsonb),

  ('invoice', 'Invoice Generated', 'customer', 'invoice',
   'Delivers itemized order invoice once payment is confirmed or triggered by staff.',
   'payment_records.confirmed / admin.send_invoice', 'Customer', 'orders', 'orders@mail.oremitech.co.ke', 'skeleton_ready', true,
   'OREMITECH invoice {{order_number}}',
   '["order_number","customer_name","delivery_location","payment_status","payment_reference","items","totals"]'::jsonb),

  ('order_processing', 'Order Processing', 'customer', 'order',
   'Notifies customer that their order is actively being prepared.',
   'orders.status -> processing', 'Customer', 'orders', 'orders@mail.oremitech.co.ke', 'skeleton_ready', true,
   'Order {{order_number}} is now processing',
   '["order_number","customer_name","items","tracking_url"]'::jsonb),

  ('order_packed', 'Order Packed', 'customer', 'shipping',
   'Notifies customer that their order is packed and ready for dispatch.',
   'orders.status -> ready_for_delivery', 'Customer', 'orders', 'orders@mail.oremitech.co.ke', 'skeleton_ready', true,
   'Order {{order_number}} is packed and ready for dispatch',
   '["order_number","customer_name","delivery_location","delivery_method","items","tracking_url"]'::jsonb),

  ('order_dispatched', 'Order Dispatched', 'customer', 'shipping',
   'Notifies customer that their order has been dispatched with recorded courier/waybill details.',
   'orders.status -> dispatched', 'Customer', 'orders', 'orders@mail.oremitech.co.ke', 'skeleton_ready', true,
   'Order {{order_number}} has been dispatched',
   '["order_number","customer_name","delivery_location","shipment_provider","waybill","rider_name","rider_phone","expected_delivery_at","tracking_url"]'::jsonb),

  ('order_delivered', 'Order Delivered', 'customer', 'shipping',
   'Confirms recorded delivery completion and shares support/returns guidance.',
   'orders.status -> delivered', 'Customer', 'orders', 'orders@mail.oremitech.co.ke', 'skeleton_ready', true,
   'Order {{order_number}} has been delivered',
   '["order_number","customer_name","delivered_at","proof_of_delivery_ref","items","returns_url"]'::jsonb),

  ('order_cancelled', 'Order Cancelled', 'customer', 'order',
   'Notifies customer that their order has been cancelled.',
   'orders.status -> cancelled', 'Customer', 'orders', 'orders@mail.oremitech.co.ke', 'skeleton_ready', true,
   'Order {{order_number}} has been cancelled',
   '["order_number","customer_name","cancellation_note","support_email"]'::jsonb),

  ('refund_completed', 'Refund Completed', 'customer', 'payment',
   'Confirms that an authorised refund payment has been completed with transaction reference.',
   'refunds.status -> completed / recorded', 'Customer', 'orders', 'orders@mail.oremitech.co.ke', 'skeleton_ready', true,
   'Refund completed for order {{order_number}}',
   '["order_number","return_reference","refund_amount","payment_method","refund_reference","completed_at"]'::jsonb),

  ('order_status', 'Order Status Update (Other)', 'customer', 'order',
   'General status update for confirmation, supplier check, or awaiting-payment states.',
   'orders.status -> confirmed / awaiting_supplier_confirmation / awaiting_payment', 'Customer', 'orders', 'orders@mail.oremitech.co.ke', 'skeleton_ready', true,
   'OREMITECH order update {{order_number}}',
   '["order_number","status","items","tracking_url"]'::jsonb),

  -- B. Admin notifications
  ('admin_new_order', 'Admin: New Order Alert', 'admin', 'admin',
   'Alerts operations team immediately when a new order is placed.',
   'orders.insert', 'Admin (oremitechsolutions@gmail.com)', 'orders', 'orders@mail.oremitech.co.ke', 'skeleton_ready', true,
   '[Admin] New order {{order_number}}',
   '["order_number","customer_name","customer_phone","customer_email","delivery_location","payment_method","total","items","admin_orders_url"]'::jsonb),

  ('admin_payment_submitted', 'Admin: Payment Details Submitted', 'admin', 'admin',
   'Alerts admin when a customer submits an M-PESA PayBill code requiring manual verification.',
   'payment_records.manual_reference_submitted', 'Admin (oremitechsolutions@gmail.com)', 'orders', 'orders@mail.oremitech.co.ke', 'skeleton_ready', true,
   '[Admin] M-PESA reference submitted for {{order_number}}',
   '["order_number","submitted_reference","expected_total","customer_name","customer_phone","admin_orders_url"]'::jsonb),

  ('admin_payment_verified', 'Admin: Payment Verified', 'admin', 'admin',
   'Confirms to admin when a payment is verified via Daraja callback or staff entry.',
   'payment_records.confirmed', 'Admin (oremitechsolutions@gmail.com)', 'orders', 'orders@mail.oremitech.co.ke', 'skeleton_ready', true,
   '[Admin] Payment verified for {{order_number}}',
   '["order_number","provider","reference","amount","customer_name","admin_orders_url"]'::jsonb),

  ('admin_new_quote_request', 'Admin: New Business Quotation Request', 'admin', 'admin',
   'Alerts admin when an organisation submits a bulk or business quotation request.',
   'bulk_enquiries.insert', 'Admin (oremitechsolutions@gmail.com)', 'support', 'support@mail.oremitech.co.ke', 'skeleton_ready', true,
   '[Admin] New bulk quotation request {{reference}}',
   '["reference","organisation_name","contact_name","business_email","phone","delivery_location","expected_timeline","budget","items","admin_enquiries_url"]'::jsonb),

  ('admin_new_contact_enquiry', 'Admin: New Contact Enquiry', 'admin', 'admin',
   'Alerts admin when a visitor submits the contact or support form.',
   'customer_inquiries.insert', 'Admin (oremitechsolutions@gmail.com)', 'support', 'support@mail.oremitech.co.ke', 'skeleton_ready', true,
   '[Admin] New contact enquiry {{reference}}',
   '["reference","name","email","phone","category","message","admin_support_url"]'::jsonb),

  ('admin_new_return_request', 'Admin: New Return / Refund Request', 'admin', 'admin',
   'Alerts admin when a customer submits a return or refund request.',
   'returns.insert', 'Admin (oremitechsolutions@gmail.com)', 'support', 'support@mail.oremitech.co.ke', 'skeleton_ready', true,
   '[Admin] New return request {{reference}}',
   '["return_reference","order_number","customer_name","customer_email","reason","preferred_resolution","details","admin_returns_url"]'::jsonb),

  ('admin_email_failure', 'Admin: Important Email Delivery Failure', 'admin', 'admin',
   'Alerts admin when an important transactional email fails delivery or bounces.',
   'email_outbox.failed / resend.bounced', 'Admin (oremitechsolutions@gmail.com)', 'support', 'support@mail.oremitech.co.ke', 'skeleton_ready', true,
   '[Admin] Email delivery failure alert',
   '["failed_template","failed_recipient","failed_subject","order_number","last_error","attempts","admin_email_log_url"]'::jsonb),

  -- C. Account and authentication emails
  ('customer_registration', 'Customer Registration Welcome', 'auth', 'account',
   'Welcomes a newly registered customer account (paired with Supabase Auth verification).',
   'profiles.insert (customer) / auth.signup', 'Customer', 'support', 'support@mail.oremitech.co.ke', 'skeleton_ready', true,
   'Welcome to OREMITECH',
   '["full_name","email","account_url","support_email"]'::jsonb),

  ('password_reset', 'Password Reset', 'auth', 'account',
   'Delivers secure password reset link via Supabase Auth SMTP / Send Email Hook.',
   'auth.resetPasswordForEmail', 'Account user', 'support', 'support@mail.oremitech.co.ke', 'auth_smtp_required', true,
   'Reset your OREMITECH password',
   '["email","reset_url","expires_in","support_email"]'::jsonb),

  -- D. Business quotation emails
  ('business_quote_submitted', 'Business Quotation Submitted', 'quotation', 'quotation',
   'Confirms receipt of a business or bulk quotation request to the submitting organisation.',
   'bulk_enquiries.insert', 'Business customer', 'support', 'support@mail.oremitech.co.ke', 'skeleton_ready', true,
   'OREMITECH quotation request received {{reference}}',
   '["reference","organisation_name","contact_name","delivery_location","expected_timeline","items"]'::jsonb),

  ('business_quote_sent', 'Business Quotation Sent', 'quotation', 'quotation',
   'Sends the prepared formal quotation with unit pricing, validity, and terms.',
   'admin.send_quote_email', 'Business customer', 'support', 'support@mail.oremitech.co.ke', 'skeleton_ready', true,
   'OREMITECH quotation {{reference}}',
   '["reference","organisation_name","contact_name","items","subtotal","quoted_amount","quote_valid_until","quote_terms"]'::jsonb),

  -- E. Newsletter and marketing emails
  ('newsletter_subscribed', 'Newsletter Subscription Confirmation', 'newsletter', 'newsletter',
   'Confirms newsletter opt-in with immediate unsubscribe link.',
   'newsletter_subscriptions.active', 'Subscriber', 'updates', 'updates@mail.oremitech.co.ke', 'skeleton_ready', true,
   'You are subscribed to OREMITECH Updates',
   '["email","unsubscribe_url"]'::jsonb),

  ('newsletter_unsubscribed', 'Newsletter Unsubscribe Confirmation', 'newsletter', 'newsletter',
   'Confirms that the email address has been unsubscribed from marketing updates.',
   'newsletter_subscriptions.unsubscribed', 'Subscriber', 'updates', 'updates@mail.oremitech.co.ke', 'skeleton_ready', true,
   'You have unsubscribed from OREMITECH Updates',
   '["email","resubscribe_url"]'::jsonb),

  ('newsletter_campaign', 'Newsletter Campaign Broadcast', 'newsletter', 'newsletter',
   'Sends approved newsletter campaigns exclusively to active, consenting subscribers.',
   'admin.send_newsletter_campaign', 'Active consenting subscribers', 'updates', 'updates@mail.oremitech.co.ke', 'skeleton_ready', true,
   '{{campaign_subject}}',
   '["campaign_subject","campaign_body","unsubscribe_url"]'::jsonb)
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- 3. Expand email_outbox schema for full tracking, filtering, and retries
-- ---------------------------------------------------------------------------
alter table public.email_outbox
  add column if not exists category text not null default 'order',
  add column if not exists order_number text,
  add column if not exists reference_code text,
  add column if not exists trigger_event text,
  add column if not exists sender_identity text not null default 'orders',
  add column if not exists sender_email text not null default 'orders@mail.oremitech.co.ke',
  add column if not exists max_attempts int not null default 5,
  add column if not exists next_retry_at timestamptz,
  add column if not exists delivered_at timestamptz,
  add column if not exists bounced_at timestamptz,
  add column if not exists failure_alert_sent boolean not null default false;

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
    'system_test'
  ));
exception when others then null; end $$;

do $$ begin
  alter table public.email_outbox drop constraint if exists email_outbox_status_check;
  alter table public.email_outbox add constraint email_outbox_status_check check (status in (
    'queued','sending','sent','delivered','bounced','complained','failed','skipped'
  ));
exception when others then null; end $$;

create index if not exists email_outbox_created_idx on public.email_outbox (created_at desc);
create index if not exists email_outbox_category_idx on public.email_outbox (category, created_at desc);
create index if not exists email_outbox_retry_idx on public.email_outbox (status, next_retry_at, scheduled_at);
create index if not exists email_outbox_provider_id_idx on public.email_outbox (provider_message_id) where provider_message_id is not null;

-- Backfill any pre-existing email_outbox rows cleanly.
update public.email_outbox eo
set
  order_number = coalesce(eo.order_number, (select o.order_number from public.orders o where o.id::text = eo.meta->>'order_id')),
  category = case
    when eo.template = 'payment_confirmation' then 'payment'
    when eo.template = 'invoice' then 'invoice'
    else eo.category
  end,
  trigger_event = coalesce(eo.trigger_event, eo.template)
where eo.order_number is null or eo.trigger_event is null;

-- ---------------------------------------------------------------------------
-- 4. Helper functions for recipients and safe, idempotent enqueueing
-- ---------------------------------------------------------------------------
create or replace function public.get_admin_notification_email()
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_email text;
begin
  select nullif(trim(value), '') into v_email
  from public.business_settings
  where key = 'admin_notification_email';

  -- Never treat send-only mail.oremitech.co.ke addresses as an inbox.
  if v_email is null or v_email ilike '%@mail.oremitech.co.ke' then
    return 'oremitechsolutions@gmail.com';
  end if;
  return v_email;
end;
$$;

create or replace function public.resolve_order_email(p_order public.orders)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_email text;
begin
  v_email := nullif(trim(coalesce(p_order.guest_email, '')), '');
  if v_email is not null then return v_email; end if;

  if p_order.customer_id is not null then
    select nullif(trim(email), '') into v_email from public.customers where id = p_order.customer_id;
    if v_email is not null then return v_email; end if;
  end if;

  if p_order.user_id is not null then
    select nullif(trim(email), '') into v_email from public.profiles where id = p_order.user_id;
    if v_email is not null then return v_email; end if;
  end if;

  return '';
end;
$$;

create or replace function public.enqueue_email(
  p_recipient text,
  p_subject text,
  p_template text,
  p_idempotency_key text,
  p_meta jsonb default '{}'::jsonb,
  p_category text default null,
  p_order_number text default null,
  p_reference_code text default null,
  p_trigger_event text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tpl public.email_templates%rowtype;
  v_recipient text := nullif(trim(coalesce(p_recipient, '')), '');
begin
  if v_recipient is null or position('@' in v_recipient) = 0 then
    return;
  end if;

  select * into v_tpl from public.email_templates where key = p_template;
  if found and not v_tpl.is_enabled then
    return;
  end if;

  insert into public.email_outbox (
    recipient, subject, template, idempotency_key, meta,
    category, order_number, reference_code, trigger_event,
    sender_identity, sender_email
  ) values (
    v_recipient,
    p_subject,
    p_template,
    p_idempotency_key,
    coalesce(p_meta, '{}'::jsonb),
    coalesce(p_category, v_tpl.category, 'order'),
    p_order_number,
    p_reference_code,
    coalesce(p_trigger_event, v_tpl.trigger_event, p_template),
    coalesce(v_tpl.sender_identity, 'orders'),
    coalesce(v_tpl.sender_email, 'orders@mail.oremitech.co.ke')
  )
  on conflict (idempotency_key) do nothing;
exception when others then
  -- Never block checkout, payments, returns, or enquiries on email queueing errors.
  null;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Triggers for ALL Customer & Admin Events
-- ---------------------------------------------------------------------------

-- 5a. Orders: INSERT -> order_confirmation, mpesa_payment_instructions (if paybill & ready), admin_new_order
create or replace function public.queue_order_created_emails()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_customer_email text;
  v_admin_email text;
begin
  v_customer_email := public.resolve_order_email(new);
  v_admin_email := public.get_admin_notification_email();

  if v_customer_email <> '' then
    perform public.enqueue_email(
      v_customer_email,
      'OREMITECH order confirmation ' || new.order_number,
      'order_confirmation',
      'order_confirmation/' || new.id,
      jsonb_build_object('order_id', new.id),
      'order',
      new.order_number,
      new.order_number,
      'orders.insert'
    );

    if new.payment_method = 'mpesa_paybill'
       and new.status in ('pending', 'confirmed', 'awaiting_payment') then
      perform public.enqueue_email(
        v_customer_email,
        'M-PESA payment instructions for order ' || new.order_number,
        'mpesa_payment_instructions',
        'mpesa_instructions/' || new.id,
        jsonb_build_object('order_id', new.id),
        'payment',
        new.order_number,
        new.order_number,
        'orders.mpesa_pending'
      );
    end if;
  end if;

  perform public.enqueue_email(
    v_admin_email,
    '[Admin] New order ' || new.order_number,
    'admin_new_order',
    'admin_new_order/' || new.id,
    jsonb_build_object('order_id', new.id),
    'admin',
    new.order_number,
    new.order_number,
    'orders.insert'
  );

  return new;
end;
$$;

drop trigger if exists trg_orders_email_insert on public.orders;
create trigger trg_orders_email_insert
after insert on public.orders
for each row execute function public.queue_order_created_emails();

-- 5b. Orders: UPDATE status -> processing, packed, dispatched, delivered, cancelled, etc.
create or replace function public.queue_order_status_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text;
  v_template text;
  v_subject text;
  v_category text := 'order';
  v_paid boolean := false;
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  v_email := public.resolve_order_email(new);
  if v_email = '' then
    return new;
  end if;

  -- If an order moves off supplier confirmation and uses M-PESA PayBill without payment yet, send PayBill instructions once.
  if old.status = 'awaiting_supplier_confirmation'
     and new.status in ('confirmed', 'awaiting_payment')
     and new.payment_method = 'mpesa_paybill' then
    select exists(select 1 from public.payment_records pr where pr.order_id = new.id and pr.status = 'confirmed') into v_paid;
    if not v_paid then
      perform public.enqueue_email(
        v_email,
        'M-PESA payment instructions for order ' || new.order_number,
        'mpesa_payment_instructions',
        'mpesa_instructions/' || new.id,
        jsonb_build_object('order_id', new.id),
        'payment',
        new.order_number,
        new.order_number,
        'orders.mpesa_pending'
      );
    end if;
  end if;

  -- 'paid' is handled by payment_confirmation + invoice triggers on payment_records.
  if new.status = 'paid' then
    return new;
  end if;

  -- 'refunded' is handled by public.refunds trigger when a refund record exists; fallback if none exists.
  if new.status = 'refunded' then
    if exists (select 1 from public.refunds rf where rf.order_id = new.id and rf.status in ('completed', 'recorded')) then
      return new;
    end if;
    perform public.enqueue_email(
      v_email,
      'Refund completed for order ' || new.order_number,
      'refund_completed',
      'refund_completed/order/' || new.id,
      jsonb_build_object('order_id', new.id),
      'payment',
      new.order_number,
      new.order_number,
      'orders.status.refunded'
    );
    return new;
  end if;

  case new.status
    when 'processing' then
      v_template := 'order_processing';
      v_subject := 'Order ' || new.order_number || ' is now processing';
      v_category := 'order';
    when 'ready_for_delivery' then
      v_template := 'order_packed';
      v_subject := 'Order ' || new.order_number || ' is packed and ready for dispatch';
      v_category := 'shipping';
    when 'dispatched' then
      v_template := 'order_dispatched';
      v_subject := 'Order ' || new.order_number || ' has been dispatched';
      v_category := 'shipping';
    when 'delivered' then
      v_template := 'order_delivered';
      v_subject := 'Order ' || new.order_number || ' has been delivered';
      v_category := 'shipping';
    when 'cancelled' then
      v_template := 'order_cancelled';
      v_subject := 'Order ' || new.order_number || ' has been cancelled';
      v_category := 'order';
    else
      v_template := 'order_status';
      v_subject := 'OREMITECH order update ' || new.order_number;
      v_category := 'order';
  end case;

  perform public.enqueue_email(
    v_email,
    v_subject,
    v_template,
    'status/' || new.id || '/' || new.status,
    jsonb_build_object('order_id', new.id, 'status', new.status),
    v_category,
    new.order_number,
    new.order_number,
    'orders.status.' || new.status
  );

  return new;
end;
$$;

drop trigger if exists trg_queue_order_status on public.orders;
create trigger trg_queue_order_status
after update on public.orders
for each row when (new.status is distinct from old.status)
execute function public.queue_order_status_email();

-- 5c. Payment records: INSERT OR UPDATE -> admin_payment_submitted, payment_confirmation, invoice, admin_payment_verified
create or replace function public.queue_payment_confirmation_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_email text;
  v_admin_email text;
  v_ref text := nullif(upper(trim(coalesce(new.reference, ''))), '');
begin
  select * into v_order from public.orders where id = new.order_id;
  if not found then
    return new;
  end if;

  v_email := public.resolve_order_email(v_order);
  v_admin_email := public.get_admin_notification_email();

  -- 1. Customer submitted manual PayBill reference code
  if new.provider = 'manual'
     and new.status = 'pending'
     and v_ref is not null
     and (tg_op = 'INSERT' or old.reference is distinct from new.reference or old.status is distinct from 'pending') then
    perform public.enqueue_email(
      v_admin_email,
      '[Admin] M-PESA reference submitted for ' || v_order.order_number,
      'admin_payment_submitted',
      'admin_payment_submitted/' || new.order_id || '/' || v_ref,
      jsonb_build_object('order_id', new.order_id, 'payment_id', new.id, 'amount', new.amount, 'reference', v_ref),
      'admin',
      v_order.order_number,
      v_ref,
      'payment_records.manual_reference_submitted'
    );
  end if;

  -- 2. Verified payment ONLY (never unverified!)
  if new.status = 'confirmed' and (tg_op = 'INSERT' or old.status is distinct from 'confirmed') then
    if v_email <> '' then
      perform public.enqueue_email(
        v_email,
        'OREMITECH payment confirmed ' || v_order.order_number,
        'payment_confirmation',
        'payment/' || new.order_id || '/' || new.id,
        jsonb_build_object('order_id', new.order_id, 'payment_id', new.id, 'amount', new.amount, 'reference', v_ref, 'provider', new.provider),
        'payment',
        v_order.order_number,
        coalesce(v_ref, v_order.order_number),
        'payment_records.confirmed'
      );

      perform public.enqueue_email(
        v_email,
        'OREMITECH invoice ' || v_order.order_number,
        'invoice',
        'invoice/' || new.order_id,
        jsonb_build_object('order_id', new.order_id, 'payment_id', new.id, 'reference', v_ref),
        'invoice',
        v_order.order_number,
        v_order.order_number,
        'payment_records.confirmed'
      );
    end if;

    perform public.enqueue_email(
      v_admin_email,
      '[Admin] Payment verified for ' || v_order.order_number,
      'admin_payment_verified',
      'admin_payment_verified/' || new.order_id || '/' || new.id,
      jsonb_build_object('order_id', new.order_id, 'payment_id', new.id, 'amount', new.amount, 'reference', v_ref, 'provider', new.provider),
      'admin',
      v_order.order_number,
      coalesce(v_ref, v_order.order_number),
      'payment_records.confirmed'
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_queue_payment_confirmation on public.payment_records;
create trigger trg_queue_payment_confirmation
after insert or update on public.payment_records
for each row execute function public.queue_payment_confirmation_email();

-- 5d. Refunds: INSERT OR UPDATE -> refund_completed
create or replace function public.queue_refund_completed_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_email text;
begin
  if new.status not in ('completed', 'recorded') then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status is not distinct from new.status then
    return new;
  end if;

  select * into v_order from public.orders where id = new.order_id;
  if not found then
    return new;
  end if;

  v_email := public.resolve_order_email(v_order);
  if v_email <> '' then
    perform public.enqueue_email(
      v_email,
      'Refund completed for order ' || v_order.order_number,
      'refund_completed',
      'refund_completed/' || new.id,
      jsonb_build_object('order_id', new.order_id, 'refund_id', new.id, 'return_id', new.return_id),
      'payment',
      v_order.order_number,
      coalesce(new.reference, v_order.order_number),
      'refunds.' || new.status
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_queue_refund_email on public.refunds;
create trigger trg_queue_refund_email
after insert or update on public.refunds
for each row execute function public.queue_refund_completed_email();

-- 5e. Business quotation requests: INSERT -> customer receipt + admin alert
create or replace function public.queue_quote_request_emails()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_email text := public.get_admin_notification_email();
begin
  if nullif(trim(coalesce(new.business_email, '')), '') is not null and new.consent = true then
    perform public.enqueue_email(
      trim(new.business_email),
      'OREMITECH quotation request received ' || new.reference,
      'business_quote_submitted',
      'quote_submitted/' || new.id,
      jsonb_build_object('enquiry_id', new.id, 'reference', new.reference),
      'quotation',
      null,
      new.reference,
      'bulk_enquiries.insert'
    );
  end if;

  perform public.enqueue_email(
    v_admin_email,
    '[Admin] New bulk quotation request ' || new.reference,
    'admin_new_quote_request',
    'admin_quote_request/' || new.id,
    jsonb_build_object('enquiry_id', new.id, 'reference', new.reference),
    'admin',
    null,
    new.reference,
    'bulk_enquiries.insert'
  );
  return new;
end;
$$;

drop trigger if exists trg_queue_quote_request_email on public.bulk_enquiries;
create trigger trg_queue_quote_request_email
after insert on public.bulk_enquiries
for each row execute function public.queue_quote_request_emails();

-- 5f. Contact enquiries: INSERT -> admin alert
create or replace function public.queue_contact_enquiry_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_email text := public.get_admin_notification_email();
  v_ref text := coalesce(nullif(trim(new.reference), ''), left(new.id::text, 8));
begin
  perform public.enqueue_email(
    v_admin_email,
    '[Admin] New contact enquiry ' || v_ref,
    'admin_new_contact_enquiry',
    'admin_contact_enquiry/' || new.id,
    jsonb_build_object('inquiry_id', new.id),
    'admin',
    null,
    v_ref,
    'customer_inquiries.insert'
  );
  return new;
end;
$$;

drop trigger if exists trg_queue_contact_enquiry_email on public.customer_inquiries;
create trigger trg_queue_contact_enquiry_email
after insert on public.customer_inquiries
for each row execute function public.queue_contact_enquiry_email();

-- 5g. Return requests: INSERT -> admin alert
create or replace function public.queue_return_request_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_email text := public.get_admin_notification_email();
  v_order_number text;
  v_ref text := coalesce(nullif(trim(new.reference), ''), left(new.id::text, 8));
begin
  select order_number into v_order_number from public.orders where id = new.order_id;
  perform public.enqueue_email(
    v_admin_email,
    '[Admin] New return request ' || v_ref,
    'admin_new_return_request',
    'admin_return_request/' || new.id,
    jsonb_build_object('return_id', new.id, 'order_id', new.order_id),
    'admin',
    v_order_number,
    v_ref,
    'returns.insert'
  );
  return new;
end;
$$;

drop trigger if exists trg_queue_return_request_email on public.returns;
create trigger trg_queue_return_request_email
after insert on public.returns
for each row execute function public.queue_return_request_email();

-- 5h. Newsletter subscribe / unsubscribe
create or replace function public.queue_newsletter_subscription_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'active' and new.consent = true then
      perform public.enqueue_email(
        new.email,
        'You are subscribed to OREMITECH Updates',
        'newsletter_subscribed',
        'newsletter_sub/' || new.id || '/' || extract(epoch from coalesce(new.created_at, now()))::bigint,
        jsonb_build_object('subscriber_id', new.id, 'email', new.email),
        'newsletter',
        null,
        null,
        'newsletter_subscriptions.insert'
      );
    end if;
    return new;
  end if;

  if new.status = 'unsubscribed' and old.status is distinct from 'unsubscribed' then
    perform public.enqueue_email(
      new.email,
      'You have unsubscribed from OREMITECH Updates',
      'newsletter_unsubscribed',
      'newsletter_unsub/' || new.id || '/' || extract(epoch from coalesce(new.unsubscribed_at, now()))::bigint,
      jsonb_build_object('subscriber_id', new.id, 'email', new.email),
      'newsletter',
      null,
      null,
      'newsletter_subscriptions.unsubscribed'
    );
  elsif new.status = 'active' and new.consent = true and old.status is distinct from 'active' then
    perform public.enqueue_email(
      new.email,
      'You are subscribed to OREMITECH Updates',
      'newsletter_subscribed',
      'newsletter_resub/' || new.id || '/' || extract(epoch from now())::bigint,
      jsonb_build_object('subscriber_id', new.id, 'email', new.email),
      'newsletter',
      null,
      null,
      'newsletter_subscriptions.reactivated'
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_queue_newsletter_email on public.newsletter_subscriptions;
create trigger trg_queue_newsletter_email
after insert or update on public.newsletter_subscriptions
for each row execute function public.queue_newsletter_subscription_email();

-- 5i. Customer registration welcome email on profiles insert
create or replace function public.queue_customer_registration_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role = 'customer' and nullif(trim(coalesce(new.email, '')), '') is not null then
    perform public.enqueue_email(
      trim(new.email),
      'Welcome to OREMITECH',
      'customer_registration',
      'registration/' || new.id,
      jsonb_build_object('profile_id', new.id, 'full_name', new.full_name, 'email', trim(new.email)),
      'account',
      null,
      null,
      'profiles.insert'
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_queue_registration_email on public.profiles;
create trigger trg_queue_registration_email
after insert on public.profiles
for each row execute function public.queue_customer_registration_email();

-- ---------------------------------------------------------------------------
-- 6. RPCs: Manual invoice trigger & safe newsletter unsubscribe
-- ---------------------------------------------------------------------------
create or replace function public.queue_order_invoice(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_email text;
  v_key text;
begin
  if public.current_profile_role() not in ('owner','manager','sales_assistant') then
    raise exception 'Only authorised staff can send order invoices';
  end if;

  select * into v_order from public.orders where id = p_order_id;
  if not found then raise exception 'Order not found'; end if;

  v_email := public.resolve_order_email(v_order);
  if v_email = '' then
    return jsonb_build_object('queued', false, 'reason', 'no_email');
  end if;

  v_key := 'invoice/' || v_order.id || '/' || to_char(now(), 'YYYYMMDDHH24MISS');
  perform public.enqueue_email(
    v_email,
    'OREMITECH invoice ' || v_order.order_number,
    'invoice',
    v_key,
    jsonb_build_object('order_id', v_order.id),
    'invoice',
    v_order.order_number,
    v_order.order_number,
    'admin.send_invoice'
  );
  return jsonb_build_object('queued', true, 'recipient', v_email);
end;
$$;

revoke all on function public.queue_order_invoice(uuid) from public;
grant execute on function public.queue_order_invoice(uuid) to authenticated;

create or replace function public.unsubscribe_newsletter(p_email text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_updated int := 0;
begin
  if v_email = '' or position('@' in v_email) = 0 then
    raise exception 'Enter a valid email address';
  end if;

  update public.newsletter_subscriptions
  set status = 'unsubscribed',
      unsubscribed_at = coalesce(unsubscribed_at, now())
  where lower(email) = v_email
    and status is distinct from 'unsubscribed';

  get diagnostics v_updated = row_count;
  return jsonb_build_object('unsubscribed', true, 'updated', v_updated > 0);
end;
$$;

revoke all on function public.unsubscribe_newsletter(text) from public;
grant execute on function public.unsubscribe_newsletter(text) to anon, authenticated;
