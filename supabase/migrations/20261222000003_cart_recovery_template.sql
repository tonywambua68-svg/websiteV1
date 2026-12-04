-- Phase 6: cart recovery email template support
-- Adds 'cart_recovery' to the email_outbox template check constraint so recovery
-- emails can be queued. Additive and idempotent.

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
