-- Admin Email Notification Templates and Triggers
-- Integrates with existing email_outbox infrastructure
-- Additive and idempotent

-- ---------------------------------------------------------------------------
-- Admin email templates (registered in email_templates table)
-- ---------------------------------------------------------------------------
insert into public.email_templates (
  key, name, group_key, category, purpose, trigger_event, recipient_type,
  sender_identity, sender_email, config_status, is_enabled, subject_placeholder, required_fields
) values
  ('admin_new_order', 'Admin: New Order', 'admin', 'admin',
   'Alerts operations team immediately when a new order is placed.',
   'orders.insert', 'Admin (oremitechsolutions@gmail.com)',
   'orders', 'orders@mail.oremitech.co.ke', 'skeleton_ready', true,
   'New Order Received · {{ORDER_NUMBER}}',
   '["order_number","customer_name","customer_phone","customer_email","delivery_location","payment_method","total","items","admin_orders_url"]'::jsonb),
  ('admin_payment_verified', 'Admin: Payment Verified', 'admin', 'admin',
   'Confirms to admin when a payment is verified via Daraja callback or staff entry.',
   'payment_records.confirmed', 'Admin (oremitechsolutions@gmail.com)',
   'orders', 'orders@mail.oremitech.co.ke', 'skeleton_ready', true,
   'Payment Verified · {{ORDER_NUMBER}}',
   '["order_number","provider","reference","amount","customer_name","admin_orders_url"]'::jsonb),
  ('admin_payment_failed', 'Admin: Payment Failed', 'admin', 'admin',
   'Alerts admin when an M-PESA payment fails.',
   'payment_records.failed', 'Admin (oremitechsolutions@gmail.com)',
   'orders', 'orders@mail.oremitech.co.ke', 'skeleton_ready', true,
   'URGENT: Payment Failed · {{ORDER_NUMBER}}',
   '["order_number","provider","reference","amount","customer_name","admin_orders_url"]'::jsonb),
  ('admin_new_complaint', 'Admin: New Complaint', 'admin', 'admin',
   'Alerts admin when a visitor submits the contact or support form.',
   'customer_inquiries.insert', 'Admin (oremitechsolutions@gmail.com)',
   'support', 'support@mail.oremitech.co.ke', 'skeleton_ready', true,
   'New Customer Complaint · {{REFERENCE}}',
   '["reference","name","email","phone","category","message","admin_support_url"]'::jsonb),
  ('admin_new_return', 'Admin: New Return Request', 'admin', 'admin',
   'Alerts admin when a customer submits a return or refund request.',
   'returns.insert', 'Admin (oremitechsolutions@gmail.com)',
   'support', 'support@mail.oremitech.co.ke', 'skeleton_ready', true,
   'New Return Request · {{RETURN_REFERENCE}}',
   '["return_reference","order_number","customer_name","customer_email","reason","preferred_resolution","details","admin_returns_url"]'::jsonb),
  ('admin_refund_authorised', 'Admin: Refund Authorised', 'admin', 'admin',
   'Confirms to admin when a refund is authorised.',
   'refunds.status -> approved', 'Admin (oremitechsolutions@gmail.com)',
   'orders', 'orders@mail.oremitech.co.ke', 'skeleton_ready', true,
   'Refund Authorised · {{RETURN_REFERENCE}}',
   '["order_number","return_reference","refund_amount","payment_method","refund_reference","completed_at"]'::jsonb),
  ('admin_new_inquiry', 'Admin: New Business Inquiry', 'admin', 'admin',
   'Alerts admin when an organisation submits a bulk or business quotation request.',
   'bulk_enquiries.insert', 'Admin (oremitechsolutions@gmail.com)',
   'support', 'support@mail.oremitech.co.ke', 'skeleton_ready', true,
   'New Business Inquiry · {{REFERENCE}}',
   '["reference","organisation_name","contact_name","business_email","phone","delivery_location","expected_timeline","budget","items","admin_enquiries_url"]'::jsonb),
  ('admin_low_stock', 'Admin: Low Stock Alert', 'admin', 'admin',
   'Alerts admin when a product is low on stock.',
   'inventory_balances.low_stock', 'Admin (oremitechsolutions@gmail.com)',
   'orders', 'orders@mail.oremitech.co.ke', 'skeleton_ready', false,
   'Low Stock Alert · {{PRODUCT_NAME}}',
   '["product_name","available","reorder_level"]'::jsonb),
  ('admin_out_of_stock', 'Admin: Out of Stock', 'admin', 'admin',
   'Alerts admin when a product is completely out of stock.',
   'inventory_balances.out_of_stock', 'Admin (oremitechsolutions@gmail.com)',
   'orders', 'orders@mail.oremitech.co.ke', 'skeleton_ready', true,
   'URGENT: Out of Stock · {{PRODUCT_NAME}}',
   '["product_name","owned_available","supplier_available"]'::jsonb),
  ('admin_email_failure', 'Admin: Email Delivery Failure', 'admin', 'admin',
   'Alerts admin when an important transactional email fails delivery or bounces.',
   'email_outbox.failed', 'Admin (oremitechsolutions@gmail.com)',
   'support', 'support@mail.oremitech.co.ke', 'skeleton_ready', true,
   'Email Delivery Failed · {{FAILED_TEMPLATE}}',
   '["failed_template","failed_recipient","failed_subject","order_number","last_error","attempts","admin_email_log_url"]'::jsonb),
  ('admin_daily_summary', 'Admin: Daily Summary', 'admin', 'admin',
   'Sends a daily summary of business activity to admin.',
   'cron.daily_summary', 'Admin (oremitechsolutions@gmail.com)',
   'updates', 'updates@mail.oremitech.co.ke', 'skeleton_ready', false,
   'Daily Business Summary · {{DATE}}',
   '["date","orders_count","revenue","returns_count","low_stock_count"]'::jsonb)
on conflict (key) do update set
  name = excluded.name,
  subject_placeholder = excluded.subject_placeholder,
  sender_identity = excluded.sender_identity,
  is_enabled = excluded.is_enabled,
  category = excluded.category,
  group_key = excluded.group_key,
  purpose = excluded.purpose,
  trigger_event = excluded.trigger_event,
  recipient_type = excluded.recipient_type,
  sender_email = excluded.sender_email,
  config_status = excluded.config_status,
  required_fields = excluded.required_fields;

-- ---------------------------------------------------------------------------
-- Helper: get admin notification email from business_settings
-- ---------------------------------------------------------------------------
create or replace function public.get_admin_notification_email()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    nullif((select value from public.business_settings where key = 'admin_notification_email'), ''),
    'oremitechsolutions@gmail.com'
  )
$$;

-- ---------------------------------------------------------------------------
-- Helper: check if admin email template is enabled
-- ---------------------------------------------------------------------------
create or replace function public.is_admin_email_enabled(p_template_key text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select is_enabled
    from public.email_templates
    where key = p_template_key
  ), false)
$$;

-- ---------------------------------------------------------------------------
-- Helper: queue admin email notification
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
begin
  if not public.is_admin_email_enabled(p_template_key) then
    return null;
  end if;

  v_admin_email := public.get_admin_notification_email();
  v_idempotency_key := 'admin_email/' || p_template_key || '/' || coalesce(p_order_id::text, p_reference_code, gen_random_uuid()::text);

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
    p_meta
  )
  on conflict (idempotency_key) do nothing
  returning id into v_outbox_id;

  return v_outbox_id;
end;
$$;

revoke all on function public.queue_admin_email(text, text, text, uuid, text, jsonb) from public;
grant execute on function public.queue_admin_email(text, text, text, uuid, text, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Trigger: New Order -> Admin Email
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_email_new_order()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_body text;
begin
  if not public.is_admin_email_enabled('admin_new_order') then return new; end if;

  v_body := '<p style="color:#58716a">A new customer order has been placed.</p>'
    || '<div style="padding:14px;background:#f5f9f7;border-radius:10px;margin:16px 0;font-size:13px">'
    || '<div><strong>Order:</strong> ' || new.order_number || '</div>'
    || '<div><strong>Customer:</strong> ' || new.guest_name || ' (' || new.guest_phone || ')</div>'
    || case when new.guest_email <> '' then '<div><strong>Email:</strong> ' || new.guest_email || '</div>' else '' end
    || '<div><strong>Delivery:</strong> ' || new.delivery_location || '</div>'
    || '<div><strong>Payment method:</strong> ' || replace(coalesce(new.payment_method, 'pending'), '_', ' ') || '</div>'
    || '<div><strong>Total:</strong> ' || to_char(new.total, 'FM999,999,999') || ' KES</div>'
    || case when new.requires_supplier_confirmation then '<div><strong>Note:</strong> Requires supplier confirmation</div>' else '' end
    || '</div>';

  perform public.queue_admin_email(
    'admin_new_order',
    'New Order Received · ' || new.order_number,
    v_body,
    new.id,
    new.order_number,
    jsonb_build_object('total', new.total, 'status', new.status, 'payment_method', new.payment_method)
  );
  return new;
end;
$$;

drop trigger if exists trg_admin_email_new_order on public.orders;
create trigger trg_admin_email_new_order
  after insert on public.orders
  for each row execute function public.tg_admin_email_new_order();

-- ---------------------------------------------------------------------------
-- Trigger: Payment Verified -> Admin Email
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_email_payment_verified()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_body text;
begin
  if new.status = 'confirmed' and old.status is distinct from 'confirmed' then
    if not public.is_admin_email_enabled('admin_payment_verified') then return new; end if;
    select * into v_order from public.orders where id = new.order_id;
    v_body := '<p style="color:#58716a">Payment has been verified for order <strong>' || v_order.order_number || '</strong>.</p>'
      || '<div style="padding:14px;background:#f5f9f7;border-radius:10px;margin:16px 0;font-size:13px">'
      || '<div><strong>Provider:</strong> ' || coalesce(new.provider, '—') || '</div>'
      || '<div><strong>Reference:</strong> ' || coalesce(new.reference, '—') || '</div>'
      || '<div><strong>Amount:</strong> ' || to_char(new.amount, 'FM999,999,999') || ' KES</div>'
      || '<div><strong>Customer:</strong> ' || v_order.guest_name || '</div>'
      || '</div>';
    perform public.queue_admin_email(
      'admin_payment_verified',
      'Payment Verified · ' || v_order.order_number,
      v_body,
      v_order.id,
      v_order.order_number,
      jsonb_build_object('amount', new.amount, 'reference', new.reference, 'provider', new.provider)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_admin_email_payment_verified on public.payment_records;
create trigger trg_admin_email_payment_verified
  after update of status on public.payment_records
  for each row when (new.status = 'confirmed' and old.status is distinct from 'confirmed')
  execute function public.tg_admin_email_payment_verified();

-- ---------------------------------------------------------------------------
-- Trigger: Payment Failed -> Admin Email
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_email_payment_failed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_body text;
begin
  if new.status = 'failed' and old.status is distinct from 'failed' then
    if not public.is_admin_email_enabled('admin_payment_failed') then return new; end if;
    select * into v_order from public.orders where id = new.order_id;
    v_body := '<p style="color:#58716a">An M-PESA payment failed for order <strong>' || v_order.order_number || '</strong>.</p>'
      || '<div style="padding:14px;background:#fef2f2;border:1px solid #fecaca;border-radius:10px;margin:16px 0;font-size:13px">'
      || '<div><strong>Provider:</strong> ' || coalesce(new.provider, '—') || '</div>'
      || '<div><strong>Reference:</strong> ' || coalesce(new.reference, '—') || '</div>'
      || '<div><strong>Amount:</strong> ' || to_char(new.amount, 'FM999,999,999') || ' KES</div>'
      || '<div><strong>Customer:</strong> ' || v_order.guest_name || ' (' || v_order.guest_phone || ')</div>'
      || '<div><strong>Error:</strong> Payment callback indicated failure</div>'
      || '</div>';
    perform public.queue_admin_email(
      'admin_payment_failed',
      'URGENT: Payment Failed · ' || v_order.order_number,
      v_body,
      v_order.id,
      v_order.order_number,
      jsonb_build_object('amount', new.amount, 'reference', new.reference, 'provider', new.provider)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_admin_email_payment_failed on public.payment_records;
create trigger trg_admin_email_payment_failed
  after update of status on public.payment_records
  for each row when (new.status = 'failed' and old.status is distinct from 'failed')
  execute function public.tg_admin_email_payment_failed();

-- ---------------------------------------------------------------------------
-- Trigger: New Customer Inquiry -> Admin Email
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_email_customer_inquiry()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_body text;
begin
  if not public.is_admin_email_enabled('admin_new_complaint') then return new; end if;
  v_body := '<p style="color:#58716a">A customer submitted a contact / support message.</p>'
    || '<div style="padding:14px;background:#f5f9f7;border-radius:10px;margin:16px 0;font-size:13px">'
    || case when new.reference is not null then '<div><strong>Reference:</strong> ' || new.reference || '</div>' else '' end
    || '<div><strong>Name:</strong> ' || new.name || '</div>'
    || case when new.email is not null then '<div><strong>Email:</strong> ' || new.email || '</div>' else '' end
    || case when new.phone is not null then '<div><strong>Phone:</strong> ' || new.phone || '</div>' else '' end
    || case when new.category is not null then '<div><strong>Category:</strong> ' || new.category || '</div>' else '' end
    || '<div style="margin-top:8px;white-space:pre-wrap"><strong>Message:</strong>\n' || new.message || '</div>'
    || '</div>';
  perform public.queue_admin_email(
    'admin_new_complaint',
    'New Customer Complaint' || case when new.reference is not null then ' · ' || new.reference else '' end,
    v_body,
    null,
    new.reference,
    jsonb_build_object('category', new.category, 'message', new.message)
  );
  return new;
end;
$$;

drop trigger if exists trg_admin_email_customer_inquiry on public.customer_inquiries;
create trigger trg_admin_email_customer_inquiry
  after insert on public.customer_inquiries
  for each row execute function public.tg_admin_email_customer_inquiry();

-- ---------------------------------------------------------------------------
-- Trigger: New Bulk Enquiry -> Admin Email
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_email_bulk_enquiry()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_body text;
begin
  if not public.is_admin_email_enabled('admin_new_inquiry') then return new; end if;
  v_body := '<p style="color:#58716a">A new business / bulk quotation request was submitted.</p>'
    || '<div style="padding:14px;background:#f5f9f7;border-radius:10px;margin:16px 0;font-size:13px">'
    || '<div><strong>Reference:</strong> ' || new.reference || '</div>'
    || '<div><strong>Organisation:</strong> ' || new.organisation_name || '</div>'
    || '<div><strong>Contact:</strong> ' || new.contact_name || '</div>'
    || case when new.business_email is not null then '<div><strong>Email:</strong> ' || new.business_email || '</div>' else '' end
    || case when new.phone is not null then '<div><strong>Phone:</strong> ' || new.phone || '</div>' else '' end
    || case when new.delivery_location is not null then '<div><strong>Delivery:</strong> ' || new.delivery_location || '</div>' else '' end
    || case when new.expected_timeline is not null then '<div><strong>Timeline:</strong> ' || new.expected_timeline || '</div>' else '' end
    || case when new.budget is not null then '<div><strong>Budget:</strong> ' || new.budget || '</div>' else '' end
    || '</div>';
  perform public.queue_admin_email(
    'admin_new_inquiry',
    'New Business Inquiry · ' || new.reference,
    v_body,
    null,
    new.reference,
    jsonb_build_object('organisation', new.organisation_name, 'budget', new.budget, 'timeline', new.expected_timeline)
  );
  return new;
end;
$$;

drop trigger if exists trg_admin_email_bulk_enquiry on public.bulk_enquiries;
create trigger trg_admin_email_bulk_enquiry
  after insert on public.bulk_enquiries
  for each row execute function public.tg_admin_email_bulk_enquiry();

-- ---------------------------------------------------------------------------
-- Trigger: New Return Request -> Admin Email
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_email_return_request()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_body text;
begin
  if not public.is_admin_email_enabled('admin_new_return') then return new; end if;
  select * into v_order from public.orders where id = new.order_id;
  v_body := '<p style="color:#58716a">A customer submitted a new return / refund request.</p>'
    || '<div style="padding:14px;background:#f5f9f7;border-radius:10px;margin:16px 0;font-size:13px">'
    || '<div><strong>Return ref:</strong> ' || new.reference || '</div>'
    || '<div><strong>Order:</strong> ' || v_order.order_number || '</div>'
    || '<div><strong>Customer:</strong> ' || v_order.guest_name || ' (' || v_order.guest_phone || ')</div>'
    || '<div><strong>Reason:</strong> ' || coalesce(new.reason_category, '—') || '</div>'
    || case when new.preferred_resolution is not null then '<div><strong>Preferred resolution:</strong> ' || new.preferred_resolution || '</div>' else '' end
    || case when new.details is not null and new.details <> '' then '<div style="margin-top:6px"><strong>Details:</strong> ' || new.details || '</div>' else '' end
    || '</div>';
  perform public.queue_admin_email(
    'admin_new_return',
    'New Return Request · ' || new.reference,
    v_body,
    v_order.id,
    new.reference,
    jsonb_build_object('reason_category', new.reason_category, 'preferred_resolution', new.preferred_resolution, 'order_number', v_order.order_number)
  );
  return new;
end;
$$;

drop trigger if exists trg_admin_email_return_request on public.returns;
create trigger trg_admin_email_return_request
  after insert on public.returns
  for each row execute function public.tg_admin_email_return_request();

-- ---------------------------------------------------------------------------
-- Trigger: Refund Authorised -> Admin Email
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_email_refund_authorised()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_return public.returns%rowtype;
  v_body text;
begin
  if new.status = 'approved' and old.status is distinct from 'approved' then
    if not public.is_admin_email_enabled('admin_refund_authorised') then return new; end if;
    select * into v_return from public.returns where id = new.return_id;
    select * into v_order from public.orders where id = v_return.order_id;
    v_body := '<p style="color:#58716a">A refund has been authorised for return <strong>' || v_return.reference || '</strong>.</p>'
      || '<div style="padding:14px;background:#f5f9f7;border-radius:10px;margin:16px 0;font-size:13px">'
      || '<div><strong>Refund amount:</strong> ' || to_char(new.amount, 'FM999,999,999') || ' KES</div>'
      || '<div><strong>Return reference:</strong> ' || v_return.reference || '</div>'
      || '<div><strong>Order:</strong> ' || v_order.order_number || '</div>'
      || '<div><strong>Customer:</strong> ' || v_order.guest_name || '</div>'
      || '</div>';
    perform public.queue_admin_email(
      'admin_refund_authorised',
      'Refund Authorised · ' || v_return.reference,
      v_body,
      v_order.id,
      v_return.reference,
      jsonb_build_object('amount', new.amount, 'return_reference', v_return.reference, 'order_number', v_order.order_number)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_admin_email_refund_authorised on public.refunds;
create trigger trg_admin_email_refund_authorised
  after update of status on public.refunds
  for each row when (new.status = 'approved' and old.status is distinct from 'approved')
  execute function public.tg_admin_email_refund_authorised();

-- ---------------------------------------------------------------------------
-- Trigger: Low Stock -> Admin Email
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_email_low_stock()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products%rowtype;
  v_available int;
  v_body text;
begin
  if new.owned_qty - new.reserved_qty <= new.reorder_level
     and (old.owned_qty - old.reserved_qty) > old.reorder_level then
    if not public.is_admin_email_enabled('admin_low_stock') then return new; end if;
    select * into v_product from public.products where id = new.product_id;
    v_available := greatest(new.owned_qty - new.reserved_qty, 0) + greatest(new.supplier_qty - new.supplier_reserved_qty, 0);
    v_body := '<p style="color:#58716a">Product <strong>' || v_product.name || '</strong> is low on stock.</p>'
      || '<div style="padding:14px;background:#f5f9f7;border-radius:10px;margin:16px 0;font-size:13px">'
      || '<div><strong>Available:</strong> ' || v_available || '</div>'
      || '<div><strong>Reorder level:</strong> ' || new.reorder_level || '</div>'
      || '<div><strong>Owned available:</strong> ' || greatest(new.owned_qty - new.reserved_qty, 0) || '</div>'
      || '<div><strong>Supplier available:</strong> ' || greatest(new.supplier_qty - new.supplier_reserved_qty, 0) || '</div>'
      || '</div>';
    perform public.queue_admin_email(
      'admin_low_stock',
      'Low Stock Alert · ' || v_product.name,
      v_body,
      null,
      v_product.id::text,
      jsonb_build_object('available', v_available, 'reorder_level', new.reorder_level)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_admin_email_low_stock on public.inventory_balances;
create trigger trg_admin_email_low_stock
  after update on public.inventory_balances
  for each row execute function public.tg_admin_email_low_stock();

-- ---------------------------------------------------------------------------
-- Trigger: Out of Stock -> Admin Email
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_email_out_of_stock()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products%rowtype;
  v_body text;
begin
  if new.owned_qty - new.reserved_qty <= 0
     and new.supplier_qty - new.supplier_reserved_qty <= 0
     and (old.owned_qty - old.reserved_qty > 0 or old.supplier_qty - old.supplier_reserved_qty > 0) then
    if not public.is_admin_email_enabled('admin_out_of_stock') then return new; end if;
    select * into v_product from public.products where id = new.product_id;
    v_body := '<p style="color:#58716a">Product <strong>' || v_product.name || '</strong> is completely out of stock.</p>'
      || '<div style="padding:14px;background:#fef2f2;border:1px solid #fecaca;border-radius:10px;margin:16px 0;font-size:13px">'
      || '<div><strong>Owned available:</strong> 0</div>'
      || '<div><strong>Supplier available:</strong> 0</div>'
      || '</div>';
    perform public.queue_admin_email(
      'admin_out_of_stock',
      'URGENT: Out of Stock · ' || v_product.name,
      v_body,
      null,
      v_product.id::text,
      jsonb_build_object('owned_available', 0, 'supplier_available', 0)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_admin_email_out_of_stock on public.inventory_balances;
create trigger trg_admin_email_out_of_stock
  after update on public.inventory_balances
  for each row execute function public.tg_admin_email_out_of_stock();

-- ---------------------------------------------------------------------------
-- Trigger: Email Delivery Failure -> Admin Email
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_email_email_failure()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_body text;
begin
  if new.status = 'failed' and (old.status is distinct from 'failed' or old.attempts < new.attempts) then
    if not public.is_admin_email_enabled('admin_email_failure') then return new; end if;
    v_body := '<p style="color:#58716a">An important email delivery failed and requires attention.</p>'
      || '<div style="padding:14px;background:#fef2f2;border:1px solid #fecaca;border-radius:10px;margin:16px 0;font-size:13px">'
      || '<div><strong>Template:</strong> ' || new.template || '</div>'
      || '<div><strong>Original recipient:</strong> ' || new.recipient || '</div>'
      || '<div><strong>Subject:</strong> ' || new.subject || '</div>'
      || case when new.order_number is not null then '<div><strong>Order:</strong> ' || new.order_number || '</div>' else '' end
      || '<div><strong>Attempts:</strong> ' || new.attempts || '</div>'
      || '<div><strong>Error:</strong> ' || coalesce(new.last_error, 'Unknown error') || '</div>'
      || '</div>';
    perform public.queue_admin_email(
      'admin_email_failure',
      'Email Delivery Failure Alert: ' || new.template,
      v_body,
      (select id from public.orders where order_number = new.order_number),
      new.reference_code,
      jsonb_build_object('failed_template', new.template, 'failed_recipient', new.recipient, 'attempts', new.attempts, 'error', new.last_error)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_admin_email_email_failure on public.email_outbox;
create trigger trg_admin_email_email_failure
  after update of status, attempts on public.email_outbox
  for each row when (new.status = 'failed')
  execute function public.tg_admin_email_email_failure();

-- ---------------------------------------------------------------------------
-- Grant execute on trigger functions
-- ---------------------------------------------------------------------------
revoke all on function public.tg_admin_email_new_order() from public;
revoke all on function public.tg_admin_email_payment_verified() from public;
revoke all on function public.tg_admin_email_payment_failed() from public;
revoke all on function public.tg_admin_email_customer_inquiry() from public;
revoke all on function public.tg_admin_email_bulk_enquiry() from public;
revoke all on function public.tg_admin_email_return_request() from public;
revoke all on function public.tg_admin_email_refund_authorised() from public;
revoke all on function public.tg_admin_email_low_stock() from public;
revoke all on function public.tg_admin_email_out_of_stock() from public;
revoke all on function public.tg_admin_email_email_failure() from public;

grant execute on function public.tg_admin_email_new_order() to authenticated;
grant execute on function public.tg_admin_email_payment_verified() to authenticated;
grant execute on function public.tg_admin_email_payment_failed() to authenticated;
grant execute on function public.tg_admin_email_customer_inquiry() to authenticated;
grant execute on function public.tg_admin_email_bulk_enquiry() to authenticated;
grant execute on function public.tg_admin_email_return_request() to authenticated;
grant execute on function public.tg_admin_email_refund_authorised() to authenticated;
grant execute on function public.tg_admin_email_low_stock() to authenticated;
grant execute on function public.tg_admin_email_out_of_stock() to authenticated;
grant execute on function public.tg_admin_email_email_failure() to authenticated;