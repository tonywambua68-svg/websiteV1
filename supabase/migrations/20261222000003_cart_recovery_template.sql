-- Phase 6: cart recovery email template support
-- Adds 'cart_recovery' to the email_outbox template check constraint so recovery
-- emails can be queued. Registers the cart_recovery template in email_templates.
-- Additive and idempotent.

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
    'support_reply',
    'cart_recovery'
  ));
exception when others then null; end $$;

insert into public.email_templates (
  key, name, group_key, category, purpose, trigger_event, recipient_type,
  sender_identity, sender_email, config_status, is_enabled, subject_placeholder, required_fields, updated_at
) values (
  'cart_recovery', 'Cart Recovery · Complete Your Order', 'customer', 'order',
  'Reminds customer to complete their abandoned cart checkout before items sell out.',
  'abandoned_carts.recovery_email', 'Customer', 'orders', 'orders@mail.oremitech.co.ke',
  'skeleton_ready', true,
  'Complete your OREMITECH order {{order_number}}',
  '["order_number","customer_name","cart_item_count","cart_subtotal","cart_url","checkout_url"]'::jsonb,
  now()
)
on conflict (key) do update set
  name = excluded.name,
  group_key = excluded.group_key,
  category = excluded.category,
  purpose = excluded.purpose,
  trigger_event = excluded.trigger_event,
  recipient_type = excluded.recipient_type,
  sender_identity = excluded.sender_identity,
  sender_email = excluded.sender_email,
  config_status = excluded.config_status,
  is_enabled = excluded.is_enabled,
  subject_placeholder = excluded.subject_placeholder,
  required_fields = excluded.required_fields,
  updated_at = now();
