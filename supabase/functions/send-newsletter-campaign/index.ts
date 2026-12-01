import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { sendEmail } from '../_shared/email.ts'
import { esc, renderEmailShell } from '../_shared/templates.ts'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

function campaignHtml(subject: string, body: string, unsubscribeUrl: string): string {
  return renderEmailShell({
    title: subject,
    bodyHtml: `<div style="font-size:14px;line-height:1.6;white-space:pre-wrap">${esc(body)}</div>`,
    footerNote: `You are receiving this because you subscribed to OREMITECH updates. <a href="${esc(unsubscribeUrl)}" style="color:#1677FF">Unsubscribe</a>.`,
  })
}

serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const authHeader = request.headers.get('Authorization') || ''
  const token = authHeader.replace(/^Bearer\s+/i, '')
  if (!supabaseUrl || !serviceKey || !anonKey || !token) return json({ error: 'Admin session required.' }, 401)

  const authClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false, autoRefreshToken: false } })
  const { data: authData } = await authClient.auth.getUser(token)
  if (!authData.user) return json({ error: 'Admin session required.' }, 401)

  const service = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: profile } = await service.from('profiles').select('role').eq('id', authData.user.id).maybeSingle()
  if (!profile || !['owner', 'manager'].includes(profile.role)) return json({ error: 'Owner or manager role required.' }, 403)

  const siteUrl = (Deno.env.get('PUBLIC_SITE_URL') || 'https://oremitech.co.ke').replace(/\/$/, '')

  try {
    const body = await request.json()
    const campaignId = String(body.campaign_id || '')
    const testEmail = body.test_email ? String(body.test_email).trim() : ''
    if (!campaignId) return json({ error: 'campaign_id is required.' }, 400)

    const { data: tpl } = await service.from('email_templates').select('is_enabled').eq('key', 'newsletter_campaign').maybeSingle()
    if (tpl && !tpl.is_enabled && !testEmail) {
      return json({ error: 'Newsletter campaign template is currently disabled in Email Templates.' }, 409)
    }

    const { data: campaign, error: campErr } = await service.from('newsletter_campaigns').select('*').eq('id', campaignId).maybeSingle()
    if (campErr || !campaign) return json({ error: 'Campaign not found.' }, 404)

    // Test send: one message to the supplied address, logged as system/newsletter test, no subscriber tracking.
    if (testEmail) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(testEmail)) return json({ error: 'A valid test email is required.' }, 400)
      const unsub = `${siteUrl}/newsletter-unsubscribe?email=${encodeURIComponent(testEmail)}`
      const idempKey = `campaign-test/${campaign.id}/${Date.now()}`
      const result = await sendEmail({
        to: testEmail,
        senderIdentity: 'updates',
        subject: `[TEST] ${campaign.subject}`,
        html: campaignHtml(campaign.subject, campaign.body, unsub),
        headers: { 'List-Unsubscribe': `<${unsub}>` },
        idempotencyKey: idempKey,
        tags: [{ name: 'template', value: 'newsletter_campaign' }, { name: 'category', value: 'newsletter' }],
      })
      await service.from('email_outbox').insert({
        recipient: testEmail,
        subject: `[TEST] ${campaign.subject}`,
        template: 'newsletter_campaign',
        category: 'newsletter',
        trigger_event: 'admin.newsletter_campaign_test',
        sender_identity: 'updates',
        sender_email: 'updates@mail.oremitech.co.ke',
        status: result.ok ? 'sent' : 'failed',
        attempts: 1,
        provider_message_id: result.id ?? null,
        last_error: result.ok ? null : (result.error || 'Test email failed'),
        sent_at: result.ok ? new Date().toISOString() : null,
        idempotency_key: idempKey,
        meta: { campaign_id: campaign.id, test: true },
      })
      return result.ok ? json({ sent: true, test: true, id: result.id ?? null }) : json({ error: result.error || 'Test email failed.' }, 502)
    }

    // Real campaign: strictly active, consenting subscribers only, once each.
    const { data: subscribers, error: subErr } = await service
      .from('newsletter_subscriptions')
      .select('id, email')
      .eq('status', 'active')
      .eq('consent', true)
    if (subErr) return json({ error: subErr.message }, 500)

    const { data: already } = await service.from('newsletter_sends').select('email').eq('campaign_id', campaign.id)
    const sentSet = new Set((already ?? []).map((r) => r.email.toLowerCase()))

    let sent = 0, skipped = 0, failed = 0
    for (const sub of subscribers ?? []) {
      const email = String(sub.email || '').toLowerCase()
      if (!email || sentSet.has(email)) { skipped++; continue }
      const unsub = `${siteUrl}/newsletter-unsubscribe?email=${encodeURIComponent(sub.email)}`
      const idempKey = `campaign/${campaign.id}/${sub.id}`
      const result = await sendEmail({
        to: sub.email,
        senderIdentity: 'updates',
        subject: campaign.subject,
        html: campaignHtml(campaign.subject, campaign.body, unsub),
        headers: { 'List-Unsubscribe': `<${unsub}>` },
        idempotencyKey: idempKey,
        tags: [{ name: 'template', value: 'newsletter_campaign' }, { name: 'category', value: 'newsletter' }],
      })
      await service.from('newsletter_sends').insert({
        campaign_id: campaign.id,
        subscriber_id: sub.id,
        email: sub.email,
        status: result.ok ? 'sent' : 'failed',
        provider_message_id: result.id ?? null,
        error: result.ok ? null : (result.error || 'failed'),
        sent_at: result.ok ? new Date().toISOString() : null,
      })
      await service.from('email_outbox').insert({
        recipient: sub.email,
        subject: campaign.subject,
        template: 'newsletter_campaign',
        category: 'newsletter',
        trigger_event: 'admin.newsletter_campaign',
        sender_identity: 'updates',
        sender_email: 'updates@mail.oremitech.co.ke',
        status: result.ok ? 'sent' : 'failed',
        attempts: 1,
        provider_message_id: result.id ?? null,
        last_error: result.ok ? null : (result.error || 'failed'),
        sent_at: result.ok ? new Date().toISOString() : null,
        idempotency_key: idempKey,
        meta: { campaign_id: campaign.id, subscriber_id: sub.id },
      })
      if (result.ok) sent++; else failed++
    }

    await service.from('newsletter_campaigns').update({ status: 'sent', sent_at: new Date().toISOString() }).eq('id', campaign.id)
    return json({ sent, skipped, failed, total: (subscribers ?? []).length })
  } catch {
    return json({ error: 'The campaign could not be processed.' }, 500)
  }
})
