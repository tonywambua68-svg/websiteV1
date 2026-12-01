import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const sql = readFileSync('supabase/migrations/20261215000000_complete_email_infrastructure.sql', 'utf8')
const templatesTs = readFileSync('src/lib/emailTemplates.ts', 'utf8')
const outboxFn = readFileSync('supabase/functions/process-email-outbox/index.ts', 'utf8')
const orderConfFn = readFileSync('supabase/functions/send-order-confirmation/index.ts', 'utf8')
const quoteFn = readFileSync('supabase/functions/send-quote-email/index.ts', 'utf8')
const campaignFn = readFileSync('supabase/functions/send-newsletter-campaign/index.ts', 'utf8')
const authHookFn = readFileSync('supabase/functions/auth-email-hook/index.ts', 'utf8')

const EXPECTED_KEYS = [
  // Customer events
  'order_confirmation',
  'mpesa_payment_instructions',
  'payment_confirmation',
  'invoice',
  'order_processing',
  'order_packed',
  'order_dispatched',
  'order_delivered',
  'order_cancelled',
  'refund_completed',
  'order_status',
  // Admin events
  'admin_new_order',
  'admin_payment_submitted',
  'admin_payment_verified',
  'admin_new_quote_request',
  'admin_new_contact_enquiry',
  'admin_new_return_request',
  'admin_email_failure',
  // Auth
  'customer_registration',
  'password_reset',
  // Business quotations
  'business_quote_submitted',
  'business_quote_sent',
  // Newsletter
  'newsletter_subscribed',
  'newsletter_unsubscribed',
  'newsletter_campaign',
]

for (const key of EXPECTED_KEYS) {
  assert.ok(sql.includes(`'${key}'`), `SQL migration missing template key: ${key}`)
  assert.ok(templatesTs.includes(`key: '${key}'`), `Frontend registry missing template key: ${key}`)
  const handled =
    outboxFn.includes(`'${key}'`) ||
    (key === 'order_confirmation' && orderConfFn.includes(`'${key}'`)) ||
    (key === 'business_quote_sent' && quoteFn.includes(`'${key}'`)) ||
    (key === 'newsletter_campaign' && campaignFn.includes(`'${key}'`)) ||
    (key === 'password_reset' && authHookFn.includes(`'${key}'`))
  assert.ok(handled, `No edge function handler found for template: ${key}`)
}

for (const sender of [
  'orders@mail.oremitech.co.ke',
  'support@mail.oremitech.co.ke',
  'updates@mail.oremitech.co.ke',
  'oremitechsolutions@gmail.com',
]) {
  assert.ok(sql.includes(sender), `SQL migration missing email identity: ${sender}`)
  assert.ok(templatesTs.includes(sender), `Frontend registry missing email identity: ${sender}`)
}

console.log(`VERIFIED ${EXPECTED_KEYS.length} email templates, sender identities, and Edge Function handlers.`)
