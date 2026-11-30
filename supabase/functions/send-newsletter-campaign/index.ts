import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { sendEmail } from '../_shared/email.ts'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

function campaignHtml(subject: string, body: string, unsubscribeUrl: string): string {
  return `<!doctype html><html><body style="margin:0;background:#f1f6f4;font-family:Arial,sans-serif;color:#152b26">
  <div style="max-width:680px;margin:24px auto;background:#fff;border:1px solid #dce8e4;border-radius:16px;overflow:hidden">
    <div style="padding:24px 28px;background:#0f172a;color:#fff"><strong style="font-size:22px;letter-spacing:.04em">OREMITECH</strong><div style="font-size:12px;color:#94a3b8">Verified technology, delivered.</div></div>
    <div style="padding:28px"><h1 style="font-size:22px;margin:0 0 16px">${esc(subject)}</h1><div style="font-size:14px;line-height:1.6;white-space:pre-wrap">${esc(body)}</div></div>
    <div style="padding:18px 28px;background:#f5f9f7;font-size:12px;color:#58716a">You are receiving this because you subscribed to OREMITECH updates.<br><a href="${esc(unsubscribeUrl)}" style="color:#1677FF">Unsubscribe</a> · OREMITECH, Nairobi, Kenya.</div>
  </div></body></html>`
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
  const from = Deno.env.get('EMAIL_FROM') || Deno.env.get('RESEND_FROM_EMAIL')

  try {
    const body = await request.json()
    const campaignId = String(body.campaign_id || '')
    const testEmail = body.test_email ? String(body.test_email).trim() : ''
    if (!campaignId) return json({ error: 'campaign_id is required.' }, 400)

    const { data: campaign, error: campErr } = await service.from('newsletter_campaigns').select('*').eq('id', campaignId).maybeSingle()
    if (campErr || !campaign) return json({ error: 'Campaign not found.' }, 404)

    // Test send: one message to the supplied address, no subscriber tracking.
    if (testEmail) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(testEmail)) return json({ error: 'A valid test email is required.' }, 400)
      const result = await sendEmail({
        to: testEmail, from,
        subject: `[TEST] ${campaign.subject}`,
        html: campaignHtml(campaign.subject, campaign.body, `${siteUrl}/newsletter-unsubscribe`),
        idempotencyKey: `campaign-test/${campaign.id}`,
      })
      return result.ok ? json({ sent: true, test: true }) : json({ error: result.error || 'Test email failed.' }, 502)
    }

    // Real campaign: only active, consenting subscribers, once each.
    const { data: subscribers, error: subErr } = await service
      .from('newsletter_subscriptions')
      .select('id, email')
      .eq('status', 'active').eq('consent', true)
    if (subErr) return json({ error: subErr.message }, 500)

    const { data: already } = await service.from('newsletter_sends').select('email').eq('campaign_id', campaign.id)
    const sentSet = new Set((already ?? []).map((r) => r.email.toLowerCase()))

    let sent = 0, skipped = 0, failed = 0
    for (const sub of subscribers ?? []) {
      const email = String(sub.email || '').toLowerCase()
      if (sentSet.has(email)) { skipped++; continue }
      const unsub = `${siteUrl}/newsletter-unsubscribe?email=${encodeURIComponent(sub.email)}`
      const result = await sendEmail({
        to: sub.email, from,
        subject: campaign.subject,
        html: campaignHtml(campaign.subject, campaign.body, unsub),
        idempotencyKey: `campaign/${campaign.id}/${sub.id}`,
      })
      await service.from('newsletter_sends').insert({
        campaign_id: campaign.id, subscriber_id: sub.id, email: sub.email,
        status: result.ok ? 'sent' : 'failed',
        provider_message_id: result.id ?? null,
        error: result.ok ? null : (result.error || 'failed'),
        sent_at: result.ok ? new Date().toISOString() : null,
      }).select('id')
      if (result.ok) sent++; else failed++
    }

    await service.from('newsletter_campaigns').update({ status: 'sent', sent_at: new Date().toISOString() }).eq('id', campaign.id)
    return json({ sent, skipped, failed, total: (subscribers ?? []).length })
  } catch {
    return json({ error: 'The campaign could not be processed.' }, 500)
  }
})