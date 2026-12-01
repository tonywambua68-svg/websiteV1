import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { resolveSender, sendEmail, type SenderIdentityKey } from '../_shared/email.ts'
import { esc, renderEmailShell } from '../_shared/templates.ts'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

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
  if (!profile || !['owner', 'manager', 'staff'].includes(profile.role)) return json({ error: 'Staff role required.' }, 403)

  try {
    const body = await request.json()
    const to = String(body.to || '').trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return json({ error: 'A valid recipient email is required.' }, 400)

    const senderKey = (['orders', 'support', 'updates'].includes(String(body.sender_identity))
      ? String(body.sender_identity)
      : 'support') as SenderIdentityKey
    const sender = resolveSender(senderKey)
    const subject = String(body.subject || `OREMITECH test email (${sender.identity})`)
    const idempKey = `test/${authData.user.id}/${Date.now()}`

    const html = renderEmailShell({
      title: 'Email delivery test',
      bodyHtml: `<p style="color:#58716a">If you can read this, OREMITECH email delivery via Resend is working.</p>
        <div style="padding:12px;background:#f5f9f7;border-radius:10px;font-size:13px">
          <div><strong>Sender identity:</strong> ${esc(sender.formatted)}</div>
          <div><strong>Timestamp:</strong> ${esc(new Date().toISOString())}</div>
        </div>`,
    })

    const result = await sendEmail({
      to,
      senderIdentity: sender.identity,
      subject,
      html,
      idempotencyKey: idempKey,
      tags: [{ name: 'template', value: 'system_test' }, { name: 'category', value: 'system' }],
    })

    await service.from('email_outbox').insert({
      recipient: to,
      subject,
      template: 'system_test',
      category: 'system',
      trigger_event: 'admin.send_test_email',
      sender_identity: sender.identity,
      sender_email: sender.email,
      status: result.ok ? 'sent' : 'failed',
      attempts: 1,
      provider_message_id: result.id ?? null,
      last_error: result.ok ? null : (result.error || 'Test email failed'),
      sent_at: result.ok ? new Date().toISOString() : null,
      idempotency_key: idempKey,
      meta: { sender_identity: sender.identity, tested_by: authData.user.id },
    })

    return result.ok ? json({ sent: true, id: result.id, sender: sender.formatted }) : json({ error: result.error || 'Test email failed.' }, 502)
  } catch {
    return json({ error: 'The test email could not be sent.' }, 500)
  }
})
