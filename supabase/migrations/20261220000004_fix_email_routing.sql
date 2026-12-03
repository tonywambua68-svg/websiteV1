-- Fix email routing: remove duplicate triggers, expand constraint, harden queue_admin_email
-- Addresses critical issues B1, B2, B3, B4 from audit

-- ---------------------------------------------------------------------------
-- 1. Drop duplicate admin email triggers from 20261220000002 that conflict
--    with the canonical triggers in 20261215000000.
--    These fire on the SAME events with DIFFERENT idempotency keys, causing
--    double admin emails and (worse) constraint violations that roll back
--    business DML (contact forms, quotes, returns, failed payments, stock).
-- ---------------------------------------------------------------------------
drop trigger if exists trg_admin_email_new_order on public.orders;
drop trigger if exists trg_admin_email_payment_verified on public.payment_records;
drop trigger if exists trg_admin_email_customer_inquiry on public.customer_inquiries;
drop trigger if exists trg_admin_email_bulk_enquiry on public.bulk_enquiries;
drop trigger if exists trg_admin_email_return_request on public.returns;
drop trigger if exists trg_admin_email_email_failure on public.email_outbox;

-- Keep the NEW triggers that cover events NOT in 20261215000000:
--   trg_admin_email_payment_failed  (payment_records.failed)
--   trg_admin_email_refund_authorised (refunds.approved)
--   trg_admin_email_low_stock       (inventory_balances)
--   trg_admin_email_out_of_stock    (inventory_balances)
-- These are valuable and have no duplicate.

-- ---------------------------------------------------------------------------
-- 2. Expand email_outbox_template_check to include ALL template keys that
--    queue_admin_email can insert. Without this, the CHECK constraint
--    rejects inserts and aborts the triggering business DML.
-- ---------------------------------------------------------------------------
alter table public.email_outbox drop constraint if exists email_outbox_template_check;
alter table public.email_outbox add constraint email_outbox_template_check check (template in (
  'order_confirmation','mpesa_payment_instructions','payment_confirmation','invoice',
  'order_processing','order_packed','order_dispatched','order_delivered','order_cancelled',
  'refund_completed','order_status',
  'admin_new_order','admin_payment_submitted','admin_payment_verified',
  'admin_new_quote_request','admin_new_contact_enquiry','admin_new_return_request','admin_email_failure',
  'admin_payment_failed','admin_new_complaint','admin_new_return','admin_refund_authorised',
  'admin_new_inquiry','admin_low_stock','admin_out_of_stock','admin_daily_summary',
  'customer_registration','password_reset',
  'business_quote_submitted','business_quote_sent'
));

-- ---------------------------------------------------------------------------
-- 3. Harden queue_admin_email: wrap insert in exception handler so email
--    queueing can NEVER roll back business DML. Also inject order_id into
--    meta so renderOrderBackedTemplate can process admin_new_order /
--    admin_payment_verified rows.
-- ---------------------------------------------------------------------------
create or replace function public.queue_admin_email(
  p_template_key text,
  p_subject text,
  p_body_html text,
  p_order_id uuid default null,
  p_reference_code text default null,
  p_meta jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin_email text;
  v_idempotency_key text;
  v_outbox_id uuid;
  v_meta jsonb;
begin
  if not public.is_admin_email_enabled(p_template_key) then
    return null;
  end if;

  v_admin_email := public.get_admin_notification_email();
  v_idempotency_key := 'admin_email/' || p_template_key || '/' || coalesce(p_order_id::text, p_reference_code, gen_random_uuid()::text);

  -- Inject order_id into meta so the outbox processor can render order-backed templates
  v_meta := p_meta || jsonb_build_object('order_id', p_order_id);

  begin
    insert into public.email_outbox (
      recipient, subject, template, category, order_number, reference_code,
      trigger_event, sender_identity, sender_email, idempotency_key,
      status, attempts, meta
    ) values (
      v_admin_email,
      p_subject,
      p_template_key,
      'admin',
      (select order_number from public.orders where id = p_order_id),
      p_reference_code,
      'admin_notification.' || p_template_key,
      (select sender_identity from public.email_templates where key = p_template_key),
      (select email from public.sender_identities where key = (select sender_identity from public.email_templates where key = p_template_key)),
      v_idempotency_key,
      'queued',
      0,
      v_meta
    )
    on conflict (idempotency_key) do nothing
    returning id into v_outbox_id;
  exception when others then
    -- Email queueing must never break business operations
    v_outbox_id := null;
  end;

  return v_outbox_id;
end;
$$;

revoke all on function public.queue_admin_email(text, text, text, uuid, text, jsonb) from public;
grant execute on function public.queue_admin_email(text, text, text, uuid, text, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Set admin notification email to admin@oremitech.co.ke
-- ---------------------------------------------------------------------------
insert into public.business_settings (key, value, description, updated_at)
values (
  'admin_notification_email',
  'admin@oremitech.co.ke',
  'Recipient address for all admin/internal email alerts (new orders, payments, failures, etc.)',
  now()
)
on conflict (key) do update set
  value = excluded.value,
  description = excluded.description,
  updated_at = now();