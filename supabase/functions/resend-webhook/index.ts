import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { DEFAULT_SUPPORT_CONTACT_EMAIL, sendEmail } from '../_shared/email.ts'
import { esc, renderEmailShell } from '../_shared/templates.ts'

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

async function verifySvixSignature(
  rawBody: string,
  headers: Headers,
  secret: string,
): Promise<boolean> {
  const svixId = headers.get('svix-id')
  const svixTimestamp = headers.get('svix-timestamp')
  const svixSignature = headers.get('svix-signature')
  if (!svixId || !svixTimestamp || !svixSignature) return false

  const tsNum = Number(svixTimestamp)
  if (!Number.isFinite(tsNum) || Math.abs(Date.now() / 1000 - tsNum) > 300) return false

  const secretPart = secret.startsWith('whsec_') ? secret.slice(6) : secret
  const keyBytes = Uint8Array.from(atob(secretPart), (c) => c.charCodeAt(0))
  const cryptoKey = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const signedPayload = new TextEncoder().encode(`${svixId}.${svixTimestamp}.${rawBody}`)
  const sigBuf = await crypto.subtle.sign('HMAC', cryptoKey, signedPayload)
  const expected = btoa(String.fromCharCode(...new Uint8Array(sigBuf)))

  return svixSignature
    .split(' ')
    .map((part) => part.split(',')[1])
    .filter(Boolean)
    .some((sig) => constantTimeEquals(sig, expected))
}

serve(async (request) => {
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const siteUrl = (Deno.env.get('PUBLIC_SITE_URL') || 'https://oremitech.co.ke').replace(/\/$/, '')
  if (!supabaseUrl || !serviceKey) return json({ error: 'Webhook service unavailable' }, 503)

  const rawBody = await request.text()
  const webhookSecret = Deno.env.get('RESEND_WEBHOOK_SECRET')
  if (!webhookSecret) return json({ error: 'Webhook signature verification not configured' }, 503)
  const valid = await verifySvixSignature(rawBody, request.headers, webhookSecret)
  if (!valid) return json({ error: 'Invalid webhook signature' }, 401)

  try {
    const event = JSON.parse(rawBody) as {
      type?: string
      created_at?: string
      data?: {
        email_id?: string
        to?: string[]
        subject?: string
        bounce?: { message?: string; type?: string }
        failed?: { reason?: string }
      }
    }

    const eventType = String(event.type || '')
    const messageId = event.data?.email_id
    if (!eventType || !messageId) return json({ ignored: true })

    const service = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data: row } = await service.from('email_outbox')
      .select('id, recipient, subject, template, order_number, reference_code, failure_alert_sent')
      .eq('provider_message_id', messageId)
      .maybeSingle()

    if (!row) return json({ matched: false })

    const nowIso = new Date().toISOString()

    if (eventType === 'email.delivered') {
      await service.from('email_outbox').update({
        status: 'delivered',
        delivered_at: event.created_at || nowIso,
        last_error: null,
        updated_at: nowIso,
      }).eq('id', row.id)
    } else if (eventType === 'email.bounced' || eventType === 'email.complained' || eventType === 'email.failed') {
      const reason = event.data?.bounce?.message || event.data?.failed?.reason || eventType
      const nextStatus = eventType === 'email.bounced' ? 'bounced' : eventType === 'email.complained' ? 'complained' : 'failed'
      await service.from('email_outbox').update({
        status: nextStatus,
        bounced_at: event.created_at || nowIso,
        last_error: reason,
        updated_at: nowIso,
      }).eq('id', row.id)

      if (row.template !== 'admin_email_failure' && !row.failure_alert_sent) {
        const { data: setting } = await service.from('business_settings').select('value').eq('key', 'admin_notification_email').maybeSingle()
        const adminEmail = setting?.value && !String(setting.value).toLowerCase().includes('@mail.oremitech.co.ke')
          ? String(setting.value).trim()
          : DEFAULT_SUPPORT_CONTACT_EMAIL
        const idempKey = `admin_email_failure/webhook/${row.id}`
        const subject = `[Admin] Email ${nextStatus}: ${row.template}`
        const bodyHtml = `<p style="color:#58716a">Resend reported a ${esc(nextStatus)} event.</p>
          <div style="padding:14px;background:#fef2f2;border:1px solid #fecaca;border-radius:10px;margin:16px 0;font-size:13px">
            <div><strong>Template:</strong> ${esc(row.template)}</div>
            <div><strong>Recipient:</strong> ${esc(row.recipient)}</div>
            <div><strong>Subject:</strong> ${esc(row.subject)}</div>
            ${row.order_number ? `<div><strong>Order:</strong> ${esc(row.order_number)}</div>` : ''}
            <div><strong>Reason:</strong> ${esc(reason)}</div>
          </div>`
        const res = await sendEmail({
          to: adminEmail,
          senderIdentity: 'support',
          subject,
          html: renderEmailShell({ title: 'Email Bounce / Failure Alert', bodyHtml, ctaUrl: `${siteUrl}/admin/email-log`, ctaLabel: 'Open Email Delivery' }),
          idempotencyKey: idempKey,
        })
        await service.from('email_outbox').insert({
          recipient: adminEmail,
          subject,
          template: 'admin_email_failure',
          category: 'admin',
          order_number: row.order_number ?? null,
          reference_code: row.reference_code ?? null,
          trigger_event: `resend.${eventType}`,
          sender_identity: 'support',
          sender_email: 'support@mail.oremitech.co.ke',
          status: res.ok ? 'sent' : 'failed',
          attempts: 1,
          provider_message_id: res.id ?? null,
          last_error: res.ok ? null : (res.error || 'Alert send failed'),
          sent_at: res.ok ? nowIso : null,
          idempotency_key: idempKey,
          meta: { failed_outbox_id: row.id, failed_template: row.template, failed_recipient: row.recipient, last_error: reason },
        }).select('id')
        await service.from('email_outbox').update({ failure_alert_sent: true }).eq('id', row.id)
      }
    } else if (eventType === 'email.delivery_delayed') {
      await service.from('email_outbox').update({
        last_error: 'Delivery delayed by recipient mail server',
        updated_at: nowIso,
      }).eq('id', row.id)
    }

    return json({ received: true, type: eventType, outbox_id: row.id })
  } catch {
    return json({ error: 'Invalid webhook payload' }, 400)
  }
})
