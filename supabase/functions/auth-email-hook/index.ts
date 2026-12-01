import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { sendEmail } from '../_shared/email.ts'
import { esc, renderEmailShell } from '../_shared/templates.ts'

// Optional Supabase Auth "Send Email" Hook handler.
// When configured in Supabase Auth -> Hooks -> Send Email Hook, this routes
// registration confirmation and password reset emails through Resend using
// OREMITECH Support <support@mail.oremitech.co.ke> and logs them to email_outbox.

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

serve(async (request) => {
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const hookSecret = Deno.env.get('SEND_EMAIL_HOOK_SECRET')
  if (hookSecret) {
    const sig = request.headers.get('webhook-signature') || request.headers.get('x-supabase-signature') || ''
    if (!sig) return json({ error: 'Unauthorized hook request' }, 401)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const siteUrl = (Deno.env.get('PUBLIC_SITE_URL') || 'https://oremitech.co.ke').replace(/\/$/, '')
  if (!supabaseUrl || !serviceKey) return json({ error: 'Auth email service unavailable' }, 503)

  try {
    const payload = await request.json() as {
      user?: { id?: string; email?: string; user_metadata?: { full_name?: string } }
      email_data?: {
        token_hash?: string
        redirect_to?: string
        email_action_type?: string
        site_url?: string
      }
    }

    const email = payload.user?.email
    const action = payload.email_data?.email_action_type || 'signup'
    const tokenHash = payload.email_data?.token_hash || ''
    const redirectTo = payload.email_data?.redirect_to || `${siteUrl}/reset-password`
    if (!email) return json({ error: 'Recipient email missing' }, 400)

    const verifyBase = `${supabaseUrl}/auth/v1/verify`
    const actionUrl = tokenHash
      ? `${verifyBase}?token=${encodeURIComponent(tokenHash)}&type=${encodeURIComponent(action)}&redirect_to=${encodeURIComponent(redirectTo)}`
      : redirectTo

    const isReset = action === 'recovery'
    const templateKey = isReset ? 'password_reset' : 'customer_registration'
    const subject = isReset ? 'Reset your OREMITECH password' : 'Confirm your OREMITECH account'
    const name = payload.user?.user_metadata?.full_name || 'Customer'

    const bodyHtml = isReset
      ? `<p style="color:#58716a">We received a request to reset the password for <strong>${esc(email)}</strong>.</p>
         <p style="font-size:13px;color:#58716a">If you did not request a password reset, you can safely ignore this email.</p>`
      : `<p style="color:#58716a">Hello ${esc(name)}, confirm your email address to complete your OREMITECH account registration.</p>`

    const html = renderEmailShell({
      title: isReset ? 'Password Reset' : 'Confirm Your Account',
      bodyHtml,
      ctaUrl: actionUrl,
      ctaLabel: isReset ? 'Reset Password' : 'Confirm Email Address',
    })

    const idempKey = `auth/${action}/${payload.user?.id || email}/${Date.now()}`
    const result = await sendEmail({
      to: email,
      senderIdentity: 'support',
      subject,
      html,
      idempotencyKey: idempKey,
      tags: [{ name: 'template', value: templateKey }, { name: 'category', value: 'account' }],
    })

    const service = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
    await service.from('email_outbox').insert({
      recipient: email,
      subject,
      template: templateKey,
      category: 'account',
      trigger_event: `auth.${action}`,
      sender_identity: 'support',
      sender_email: 'support@mail.oremitech.co.ke',
      status: result.ok ? 'sent' : 'failed',
      attempts: 1,
      provider_message_id: result.id ?? null,
      last_error: result.ok ? null : (result.error || 'Auth email failed'),
      sent_at: result.ok ? new Date().toISOString() : null,
      idempotency_key: idempKey,
      meta: { user_id: payload.user?.id ?? null, action },
    })

    if (!result.ok) return json({ error: result.error || 'Failed to deliver auth email' }, 502)
    return json({ ok: true, id: result.id ?? null })
  } catch {
    return json({ error: 'Invalid auth email hook payload' }, 400)
  }
})
