-- Admin Notification Centre
-- Centralised in-app and email notifications for business administrators.
-- Additive and idempotent.

-- ---------------------------------------------------------------------------
-- Admin notification categories (maps to business event types)
-- ---------------------------------------------------------------------------
create type public.admin_notification_category as enum (
  'order',
  'payment',
  'support',
  'return',
  'customer',
  'product',
  'system'
);

create type public.admin_notification_priority as enum (
  'low',
  'normal',
  'high',
  'critical'
);

-- ---------------------------------------------------------------------------
-- Admin notifications table
-- ---------------------------------------------------------------------------
create table if not exists public.admin_notifications (
  id uuid primary key default gen_random_uuid(),
  category public.admin_notification_category not null,
  priority public.admin_notification_priority not null default 'normal',
  title text not null,
  body text not null,
  -- Link to the relevant admin page/record
  href text,
  -- Reference identifiers for deduplication and linking
  reference_type text, -- e.g. 'order', 'return', 'inquiry', 'payment', 'review'
  reference_id uuid,
  reference_code text, -- e.g. order number, return reference
  -- Actor/customer info for display
  actor_name text,
  actor_email text,
  actor_phone text,
  -- Metadata for rich rendering
  meta jsonb not null default '{}'::jsonb,
  -- Read/archived state
  read_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists admin_notifications_unread_idx
  on public.admin_notifications (created_at desc)
  where read_at is null and archived_at is null;

create index if not exists admin_notifications_category_idx
  on public.admin_notifications (category, created_at desc);

create index if not exists admin_notifications_reference_idx
  on public.admin_notifications (reference_type, reference_id);

-- Unique constraint to prevent duplicate notifications for the same event
create unique index if not exists admin_notifications_dedup_idx
  on public.admin_notifications (reference_type, reference_id, category)
  where reference_type is not null and reference_id is not null and archived_at is null;

alter table public.admin_notifications enable row level security;

-- Only staff (owner, manager, sales_assistant) can view admin notifications
drop policy if exists admin_notifications_staff_select on public.admin_notifications;
create policy admin_notifications_staff_select on public.admin_notifications
  for select to authenticated
  using (public.current_profile_role() in ('owner', 'manager', 'sales_assistant'));

-- Only service role (edge functions) can insert/update
drop policy if exists admin_notifications_service_write on public.admin_notifications;
create policy admin_notifications_service_write on public.admin_notifications
  for insert to authenticated
  with check (public.is_service_role());

drop policy if exists admin_notifications_service_update on public.admin_notifications;
create policy admin_notifications_service_update on public.admin_notifications
  for update to authenticated
  using (public.is_service_role())
  with check (public.is_service_role());

grant select on public.admin_notifications to authenticated;

-- ---------------------------------------------------------------------------
-- Admin notification preferences (per-staff)
-- ---------------------------------------------------------------------------
create table if not exists public.admin_notification_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  -- Email preferences (in-app notifications always enabled for critical)
  email_new_order boolean not null default true,
  email_payment_alerts boolean not null default true,
  email_complaints boolean not null default true,
  email_returns_refunds boolean not null default true,
  email_inquiries boolean not null default true,
  email_product_alerts boolean not null default false,
  email_system_alerts boolean not null default true,
  -- In-app notification toggles (critical always on)
  inapp_new_order boolean not null default true,
  inapp_payment_alerts boolean not null default true,
  inapp_complaints boolean not null default true,
  inapp_returns_refunds boolean not null default true,
  inapp_inquiries boolean not null default true,
  inapp_product_alerts boolean not null default true,
  inapp_system_alerts boolean not null default true,
  -- Sound notification
  sound_enabled boolean not null default false,
  -- Daily summary for routine (non-critical) activities
  daily_summary_enabled boolean not null default false,
  daily_summary_time time with time zone not null default '08:00+03',
  updated_at timestamptz not null default now()
);

alter table public.admin_notification_preferences enable row level security;

drop policy if exists admin_notif_prefs_own on public.admin_notification_preferences;
create policy admin_notif_prefs_own on public.admin_notification_preferences
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists admin_notif_prefs_owner on public.admin_notification_preferences;
create policy admin_notif_prefs_owner on public.admin_notification_preferences
  for select to authenticated
  using (public.current_profile_role() = 'owner');

grant select, insert, update on public.admin_notification_preferences to authenticated;

-- ---------------------------------------------------------------------------
-- Helper: get admin user IDs (owners, managers, sales_assistants)
-- ---------------------------------------------------------------------------
create or replace function public.get_admin_user_ids()
returns uuid[]
language sql
stable
security definer
set search_path = public
as $$
  select array_agg(id)
  from public.profiles
  where role in ('owner', 'manager', 'sales_assistant')
    and account_status = 'active'
$$;

-- ---------------------------------------------------------------------------
-- Helper: create admin notification (server-side, deduplicated)
-- ---------------------------------------------------------------------------
create or replace function public.create_admin_notification(
  p_category public.admin_notification_category,
  p_priority public.admin_notification_priority,
  p_title text,
  p_body text,
  p_href text,
  p_reference_type text,
  p_reference_id uuid,
  p_reference_code text,
  p_actor_name text,
  p_actor_email text,
  p_actor_phone text,
  p_meta jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_notification_id uuid;
  v_admin_ids uuid[];
begin
  -- Insert notification (deduplicated by unique index)
  insert into public.admin_notifications (
    category, priority, title, body, href,
    reference_type, reference_id, reference_code,
    actor_name, actor_email, actor_phone, meta
  ) values (
    p_category, p_priority, p_title, p_body, p_href,
    p_reference_type, p_reference_id, p_reference_code,
    p_actor_name, p_actor_email, p_actor_phone, p_meta
  )
  on conflict (reference_type, reference_id, category) where archived_at is null do nothing
  returning id into v_notification_id;

  -- If deduplicated, fetch existing
  if v_notification_id is null then
    select id into v_notification_id
    from public.admin_notifications
    where reference_type = p_reference_type
      and reference_id = p_reference_id
      and category = p_category
      and archived_at is null
    limit 1;
  end if;

  -- Notify admins in real-time via pg_notify (for Supabase Realtime)
  -- Channel: admin_notifications
  perform pg_notify('admin_notifications', jsonb_build_object(
    'id', v_notification_id,
    'category', p_category,
    'priority', p_priority,
    'title', p_title,
    'body', p_body,
    'href', p_href,
    'reference_type', p_reference_type,
    'reference_id', p_reference_id,
    'reference_code', p_reference_code,
    'actor_name', p_actor_name,
    'actor_email', p_actor_email,
    'actor_phone', p_actor_phone,
    'meta', p_meta,
    'created_at', now()
  )::text);

  return v_notification_id;
end;
$$;

revoke all on function public.create_admin_notification(admin_notification_category, admin_notification_priority, text, text, text, text, uuid, text, text, text, text, jsonb) from public;
grant execute on function public.create_admin_notification(admin_notification_category, admin_notification_priority, text, text, text, text, uuid, text, text, text, text, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Trigger: New Order -> Admin Notification
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_notify_new_order()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.create_admin_notification(
    'order', 'high',
    'New Order Received',
    new.guest_name || ' placed order ' || new.order_number || ' for ' || to_char(new.total, 'FM999,999,999') || ' KES',
    '/admin/orders',
    'order', new.id, new.order_number,
    new.guest_name, new.guest_email, new.guest_phone,
    jsonb_build_object('total', new.total, 'status', new.status, 'payment_method', new.payment_method)
  );
  return new;
end;
$$;

drop trigger if exists trg_admin_notify_new_order on public.orders;
create trigger trg_admin_notify_new_order
  after insert on public.orders
  for each row execute function public.tg_admin_notify_new_order();

-- ---------------------------------------------------------------------------
-- Trigger: Order Status Change -> Admin Notification
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_notify_order_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_priority public.admin_notification_priority;
  v_title text;
  v_body text;
begin
  if new.status = old.status then return new; end if;

  case new.status
    when 'awaiting_payment' then
      v_priority := 'high';
      v_title := 'Order Awaiting Payment';
      v_body := 'Order ' || new.order_number || ' is awaiting payment from ' || new.guest_name;
    when 'paid' then
      v_priority := 'high';
      v_title := 'Payment Verified';
      v_body := 'Payment confirmed for order ' || new.order_number || ' (' || new.guest_name || ')';
    when 'processing' then
      v_priority := 'normal';
      v_title := 'Order Processing';
      v_body := 'Order ' || new.order_number || ' is now being processed';
    when 'ready_for_delivery' then
      v_priority := 'normal';
      v_title := 'Order Ready for Dispatch';
      v_body := 'Order ' || new.order_number || ' is packed and ready for dispatch';
    when 'dispatched' then
      v_priority := 'normal';
      v_title := 'Order Dispatched';
      v_body := 'Order ' || new.order_number || ' has been dispatched for delivery';
    when 'delivered' then
      v_priority := 'low';
      v_title := 'Order Delivered';
      v_body := 'Order ' || new.order_number || ' has been delivered to ' || new.guest_name;
    when 'cancelled' then
      v_priority := 'normal';
      v_title := 'Order Cancelled';
      v_body := 'Order ' || new.order_number || ' has been cancelled';
    when 'refunded' then
      v_priority := 'high';
      v_title := 'Order Refunded';
      v_body := 'Order ' || new.order_number || ' has been refunded';
    else
      v_priority := 'low';
      v_title := 'Order Status Updated';
      v_body := 'Order ' || new.order_number || ' status changed to ' || new.status;
  end case;

  perform public.create_admin_notification(
    'order', v_priority, v_title, v_body, '/admin/orders',
    'order', new.id, new.order_number,
    new.guest_name, new.guest_email, new.guest_phone,
    jsonb_build_object('old_status', old.status, 'new_status', new.status, 'total', new.total)
  );
  return new;
end;
$$;

drop trigger if exists trg_admin_notify_order_status on public.orders;
create trigger trg_admin_notify_order_status
  after update of status on public.orders
  for each row when (new.status is distinct from old.status)
  execute function public.tg_admin_notify_order_status();

-- ---------------------------------------------------------------------------
-- Trigger: Payment Confirmed -> Admin Notification
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_notify_payment_confirmed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
begin
  if new.status = 'confirmed' and old.status is distinct from 'confirmed' then
    select * into v_order from public.orders where id = new.order_id;
    perform public.create_admin_notification(
      'payment', 'high',
      'Payment Verified',
      'M-PESA payment verified for order ' || v_order.order_number || ' — ' || to_char(new.amount, 'FM999,999,999') || ' KES (Ref: ' || coalesce(new.reference, '—') || ')',
      '/admin/orders',
      'payment', new.id, v_order.order_number,
      v_order.guest_name, v_order.guest_email, v_order.guest_phone,
      jsonb_build_object('amount', new.amount, 'reference', new.reference, 'provider', new.provider)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_admin_notify_payment_confirmed on public.payment_records;
create trigger trg_admin_notify_payment_confirmed
  after update of status on public.payment_records
  for each row when (new.status = 'confirmed' and old.status is distinct from 'confirmed')
  execute function public.tg_admin_notify_payment_confirmed();

-- ---------------------------------------------------------------------------
-- Trigger: Payment Failed -> Admin Notification
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_notify_payment_failed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
begin
  if new.status = 'failed' and old.status is distinct from 'failed' then
    select * into v_order from public.orders where id = new.order_id;
    perform public.create_admin_notification(
      'payment', 'critical',
      'Payment Failed',
      'M-PESA payment failed for order ' || v_order.order_number || ' — ' || to_char(new.amount, 'FM999,999,999') || ' KES',
      '/admin/orders',
      'payment', new.id, v_order.order_number,
      v_order.guest_name, v_order.guest_email, v_order.guest_phone,
      jsonb_build_object('amount', new.amount, 'reference', new.reference, 'provider', new.provider, 'error', 'Payment callback indicated failure')
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_admin_notify_payment_failed on public.payment_records;
create trigger trg_admin_notify_payment_failed
  after update of status on public.payment_records
  for each row when (new.status = 'failed' and old.status is distinct from 'failed')
  execute function public.tg_admin_notify_payment_failed();

-- ---------------------------------------------------------------------------
-- Trigger: Customer Inquiry -> Admin Notification
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_notify_customer_inquiry()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.create_admin_notification(
    'support', 'high',
    'New Customer Inquiry',
    new.name || ' submitted a ' || coalesce(new.category, 'general') || ' inquiry: ' || left(new.message, 100),
    '/admin/support',
    'inquiry', new.id, new.reference,
    new.name, new.email, new.phone,
    jsonb_build_object('category', new.category, 'message', new.message)
  );
  return new;
end;
$$;

drop trigger if exists trg_admin_notify_customer_inquiry on public.customer_inquiries;
create trigger trg_admin_notify_customer_inquiry
  after insert on public.customer_inquiries
  for each row execute function public.tg_admin_notify_customer_inquiry();

-- ---------------------------------------------------------------------------
-- Trigger: Bulk Enquiry -> Admin Notification
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_notify_bulk_enquiry()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.create_admin_notification(
    'support', 'high',
    'New Business / Bulk Enquiry',
    new.contact_name || ' from ' || new.organisation_name || ' submitted a quotation request (' || new.reference || ')',
    '/admin/business-enquiries',
    'bulk_enquiry', new.id, new.reference,
    new.contact_name, new.business_email, new.phone,
    jsonb_build_object('organisation', new.organisation_name, 'budget', new.budget, 'timeline', new.expected_timeline)
  );
  return new;
end;
$$;

drop trigger if exists trg_admin_notify_bulk_enquiry on public.bulk_enquiries;
create trigger trg_admin_notify_bulk_enquiry
  after insert on public.bulk_enquiries
  for each row execute function public.tg_admin_notify_bulk_enquiry();

-- ---------------------------------------------------------------------------
-- Trigger: Return Request -> Admin Notification
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_notify_return_request()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
begin
  select * into v_order from public.orders where id = new.order_id;
  perform public.create_admin_notification(
    'return', 'high',
    'New Return Request',
    'Return ' || new.reference || ' for order ' || v_order.order_number || ' — ' || new.reason_category || ' (' || new.preferred_resolution || ')',
    '/admin/returns',
    'return', new.id, new.reference,
    v_order.guest_name, v_order.guest_email, v_order.guest_phone,
    jsonb_build_object('reason_category', new.reason_category, 'preferred_resolution', new.preferred_resolution, 'order_number', v_order.order_number)
  );
  return new;
end;
$$;

drop trigger if exists trg_admin_notify_return_request on public.returns;
create trigger trg_admin_notify_return_request
  after insert on public.returns
  for each row execute function public.tg_admin_notify_return_request();

-- ---------------------------------------------------------------------------
-- Trigger: Return Status Change -> Admin Notification
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_notify_return_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_priority public.admin_notification_priority;
  v_title text;
  v_body text;
begin
  if new.status = old.status then return new; end if;
  select * into v_order from public.orders where id = new.order_id;

  case new.status
    when 'under_review' then v_priority := 'normal'; v_title := 'Return Under Review'; v_body := 'Return ' || new.reference || ' is now under review';
    when 'approved' then v_priority := 'high'; v_title := 'Return Approved'; v_body := 'Return ' || new.reference || ' has been approved for ' || new.preferred_resolution;
    when 'rejected' then v_priority := 'normal'; v_title := 'Return Rejected'; v_body := 'Return ' || new.reference || ' has been rejected';
    when 'awaiting_shipment' then v_priority := 'normal'; v_title := 'Return Awaiting Shipment'; v_body := 'Customer is shipping return ' || new.reference;
    when 'received' then v_priority := 'high'; v_title := 'Return Received'; v_body := 'Return ' || new.reference || ' has been received at warehouse';
    when 'inspecting' then v_priority := 'normal'; v_title := 'Return Inspection Started'; v_body := 'Inspection started for return ' || new.reference;
    when 'resolution_approved' then v_priority := 'high'; v_title := 'Return Resolution Approved'; v_body := 'Resolution approved for return ' || new.reference;
    when 'refund_processing' then v_priority := 'high'; v_title := 'Refund Processing'; v_body := 'Refund processing for return ' || new.reference;
    when 'replacement_preparing' then v_priority := 'normal'; v_title := 'Replacement Preparing'; v_body := 'Replacement order being prepared for return ' || new.reference;
    when 'completed' then v_priority := 'low'; v_title := 'Return Completed'; v_body := 'Return ' || new.reference || ' has been completed';
    else v_priority := 'low'; v_title := 'Return Status Updated'; v_body := 'Return ' || new.reference || ' status changed to ' || new.status;
  end case;

  perform public.create_admin_notification(
    'return', v_priority, v_title, v_body, '/admin/returns',
    'return', new.id, new.reference,
    v_order.guest_name, v_order.guest_email, v_order.guest_phone,
    jsonb_build_object('old_status', old.status, 'new_status', new.status)
  );
  return new;
end;
$$;

drop trigger if exists trg_admin_notify_return_status on public.returns;
create trigger trg_admin_notify_return_status
  after update of status on public.returns
  for each row when (new.status is distinct from old.status)
  execute function public.tg_admin_notify_return_status();

-- ---------------------------------------------------------------------------
-- Trigger: Refund Authorised -> Admin Notification
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_notify_refund_authorised()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_return public.returns%rowtype;
begin
  if new.status = 'approved' and old.status is distinct from 'approved' then
    select * into v_return from public.returns where id = new.return_id;
    select * into v_order from public.orders where id = v_return.order_id;
    perform public.create_admin_notification(
      'payment', 'high',
      'Refund Authorised',
      'Refund of ' || to_char(new.amount, 'FM999,999,999') || ' KES authorised for return ' || v_return.reference || ' (order ' || v_order.order_number || ')',
      '/admin/returns',
      'refund', new.id, v_return.reference,
      v_order.guest_name, v_order.guest_email, v_order.guest_phone,
      jsonb_build_object('amount', new.amount, 'return_reference', v_return.reference, 'order_number', v_order.order_number)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_admin_notify_refund_authorised on public.refunds;
create trigger trg_admin_notify_refund_authorised
  after update of status on public.refunds
  for each row when (new.status = 'approved' and old.status is distinct from 'approved')
  execute function public.tg_admin_notify_refund_authorised();

-- ---------------------------------------------------------------------------
-- Trigger: Refund Completed -> Admin Notification
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_notify_refund_completed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_return public.returns%rowtype;
begin
  if new.status = 'completed' and old.status is distinct from 'completed' then
    select * into v_return from public.returns where id = new.return_id;
    select * into v_order from public.orders where id = v_return.order_id;
    perform public.create_admin_notification(
      'payment', 'normal',
      'Refund Completed',
      'Refund of ' || to_char(new.amount, 'FM999,999,999') || ' KES completed for return ' || v_return.reference || ' (Ref: ' || coalesce(new.reference, '—') || ')',
      '/admin/returns',
      'refund', new.id, v_return.reference,
      v_order.guest_name, v_order.guest_email, v_order.guest_phone,
      jsonb_build_object('amount', new.amount, 'reference', new.reference, 'return_reference', v_return.reference, 'order_number', v_order.order_number)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_admin_notify_refund_completed on public.refunds;
create trigger trg_admin_notify_refund_completed
  after update of status on public.refunds
  for each row when (new.status = 'completed' and old.status is distinct from 'completed')
  execute function public.tg_admin_notify_refund_completed();

-- ---------------------------------------------------------------------------
-- Trigger: New Customer Registration -> Admin Notification
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_notify_customer_registration()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role = 'customer' then
    perform public.create_admin_notification(
      'customer', 'normal',
      'New Customer Registered',
      new.full_name || ' (' || coalesce(new.email, new.phone, 'no contact') || ') created an account',
      '/admin/customers',
      'customer', new.id, null,
      new.full_name, new.email, new.phone,
      jsonb_build_object('role', new.role)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_admin_notify_customer_registration on public.profiles;
create trigger trg_admin_notify_customer_registration
  after insert on public.profiles
  for each row when (new.role = 'customer')
  execute function public.tg_admin_notify_customer_registration();

-- ---------------------------------------------------------------------------
-- Trigger: Product Review Published -> Admin Notification
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_notify_review_published()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products%rowtype;
  v_profile public.profiles%rowtype;
begin
  if new.status = 'published' and old.status is distinct from 'published' then
    select * into v_product from public.products where id = new.product_id;
    select * into v_profile from public.profiles where id = new.user_id;
    perform public.create_admin_notification(
      'customer', 'low',
      'New Product Review Published',
      v_profile.full_name || ' left a ' || new.rating || '-star review for ' || v_product.name,
      '/admin/reviews',
      'review', new.id, null,
      v_profile.full_name, v_profile.email, v_profile.phone,
      jsonb_build_object('product_name', v_product.name, 'rating', new.rating)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_admin_notify_review_published on public.product_reviews;
create trigger trg_admin_notify_review_published
  after update of status on public.product_reviews
  for each row when (new.status = 'published' and old.status is distinct from 'published')
  execute function public.tg_admin_notify_review_published();

-- ---------------------------------------------------------------------------
-- Trigger: Low Stock -> Admin Notification
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_notify_low_stock()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products%rowtype;
  v_available int;
begin
  -- Only notify on transition to low stock (available <= reorder_level)
  if new.owned_qty - new.reserved_qty <= new.reorder_level
     and (old.owned_qty - old.reserved_qty) > old.reorder_level then
    select * into v_product from public.products where id = new.product_id;
    v_available := greatest(new.owned_qty - new.reserved_qty, 0) + greatest(new.supplier_qty - new.supplier_reserved_qty, 0);
    perform public.create_admin_notification(
      'product', 'high',
      'Low Stock Alert',
      v_product.name || ' is low on stock (' || v_available || ' available, reorder level: ' || new.reorder_level || ')',
      '/admin/inventory',
      'product', new.product_id, null,
      v_product.name, null, null,
      jsonb_build_object('available', v_available, 'reorder_level', new.reorder_level, 'owned_available', greatest(new.owned_qty - new.reserved_qty, 0), 'supplier_available', greatest(new.supplier_qty - new.supplier_reserved_qty, 0))
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_admin_notify_low_stock on public.inventory_balances;
create trigger trg_admin_notify_low_stock
  after update on public.inventory_balances
  for each row execute function public.tg_admin_notify_low_stock();

-- ---------------------------------------------------------------------------
-- Trigger: Out of Stock -> Admin Notification
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_notify_out_of_stock()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products%rowtype;
begin
  if new.owned_qty - new.reserved_qty <= 0
     and new.supplier_qty - new.supplier_reserved_qty <= 0
     and (old.owned_qty - old.reserved_qty > 0 or old.supplier_qty - old.supplier_reserved_qty > 0) then
    select * into v_product from public.products where id = new.product_id;
    perform public.create_admin_notification(
      'product', 'critical',
      'Out of Stock',
      v_product.name || ' is completely out of stock (owned and supplier)',
      '/admin/inventory',
      'product', new.product_id, null,
      v_product.name, null, null,
      jsonb_build_object('owned_available', 0, 'supplier_available', 0)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_admin_notify_out_of_stock on public.inventory_balances;
create trigger trg_admin_notify_out_of_stock
  after update on public.inventory_balances
  for each row execute function public.tg_admin_notify_out_of_stock();

-- ---------------------------------------------------------------------------
-- Trigger: Product Report -> Admin Notification
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_notify_product_report()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products%rowtype;
begin
  select * into v_product from public.products where id = new.product_id;
  perform public.create_admin_notification(
    'product', 'normal',
    'Product Report Submitted',
    'Customer reported an issue with ' || v_product.name || ': ' || left(new.reason, 100),
    '/admin/product-reports',
    'product_report', new.id, null,
    new.customer_name, new.customer_email, new.customer_phone,
    jsonb_build_object('product_name', v_product.name, 'reason', new.reason, 'report_type', new.report_type)
  );
  return new;
end;
$$;

drop trigger if exists trg_admin_notify_product_report on public.product_reports;
create trigger trg_admin_notify_product_report
  after insert on public.product_reports
  for each row execute function public.tg_admin_notify_product_report();

-- ---------------------------------------------------------------------------
-- Trigger: Email Delivery Failure -> Admin Notification
-- ---------------------------------------------------------------------------
create or replace function public.tg_admin_notify_email_failure()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'failed' and (old.status is distinct from 'failed' or old.attempts < new.attempts) then
    perform public.create_admin_notification(
      'system', 'critical',
      'Email Delivery Failed',
      'Failed to send ' || new.template || ' email to ' || new.recipient || ' (attempt ' || new.attempts || '): ' || coalesce(new.last_error, 'Unknown error'),
      '/admin/email-log',
      'email_outbox', new.id, new.reference_code,
      null, new.recipient, null,
      jsonb_build_object('template', new.template, 'attempts', new.attempts, 'error', new.last_error, 'order_number', new.order_number)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_admin_notify_email_failure on public.email_outbox;
create trigger trg_admin_notify_email_failure
  after update of status, attempts on public.email_outbox
  for each row when (new.status = 'failed')
  execute function public.tg_admin_notify_email_failure();

-- ---------------------------------------------------------------------------
-- Grant execute on trigger functions
-- ---------------------------------------------------------------------------
revoke all on function public.tg_admin_notify_new_order() from public;
grant execute on function public.tg_admin_notify_new_order() to authenticated;

revoke all on function public.tg_admin_notify_order_status() from public;
grant execute on function public.tg_admin_notify_order_status() to authenticated;

revoke all on function public.tg_admin_notify_payment_confirmed() from public;
grant execute on function public.tg_admin_notify_payment_confirmed() to authenticated;

revoke all on function public.tg_admin_notify_payment_failed() from public;
grant execute on function public.tg_admin_notify_payment_failed() to authenticated;

revoke all on function public.tg_admin_notify_customer_inquiry() from public;
grant execute on function public.tg_admin_notify_customer_inquiry() to authenticated;

revoke all on function public.tg_admin_notify_bulk_enquiry() from public;
grant execute on function public.tg_admin_notify_bulk_enquiry() to authenticated;

revoke all on function public.tg_admin_notify_return_request() from public;
grant execute on function public.tg_admin_notify_return_request() to authenticated;

revoke all on function public.tg_admin_notify_return_status() from public;
grant execute on function public.tg_admin_notify_return_status() to authenticated;

revoke all on function public.tg_admin_notify_refund_authorised() from public;
grant execute on function public.tg_admin_notify_refund_authorised() to authenticated;

revoke all on function public.tg_admin_notify_refund_completed() from public;
grant execute on function public.tg_admin_notify_refund_completed() to authenticated;

revoke all on function public.tg_admin_notify_customer_registration() from public;
grant execute on function public.tg_admin_notify_customer_registration() to authenticated;

revoke all on function public.tg_admin_notify_review_published() from public;
grant execute on function public.tg_admin_notify_review_published() to authenticated;

revoke all on function public.tg_admin_notify_low_stock() from public;
grant execute on function public.tg_admin_notify_low_stock() to authenticated;

revoke all on function public.tg_admin_notify_out_of_stock() from public;
grant execute on function public.tg_admin_notify_out_of_stock() to authenticated;

revoke all on function public.tg_admin_notify_product_report() from public;
grant execute on function public.tg_admin_notify_product_report() to authenticated;

revoke all on function public.tg_admin_notify_email_failure() from public;
grant execute on function public.tg_admin_notify_email_failure() to authenticated;