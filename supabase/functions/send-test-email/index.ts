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
    const from = Deno.env.get('EMAIL_FROM') || Deno.env.get('RESEND_FROM_EMAIL')
    const result = await sendEmail({
      to, from,
      subject: String(body.subject || 'OREMITECH test email'),
      html: `<!doctype html><html><body style="margin:0;background:#f1f6f4;font-family:Arial,sans-serif;color:#152b26"><div style="max-width:680px;margin:24px auto;background:#fff;border:1px solid #dce8e4;border-radius:16px;overflow:hidden"><div style="padding:24px 28px;background:#0f172a;color:#fff"><strong style="font-size:22px">OREMITECH</strong></div><div style="padding:28px"><h2 style="margin:0 0 12px">Email delivery test</h2><p style="color:#58716a">If you can read this, OREMITECH transactional email is working. Sent ${esc(new Date().toISOString())}.</p></div></div></body></html>`,
      idempotencyKey: `test/${authData.user.id}/${Date.now()}`,
    })
    return result.ok ? json({ sent: true, id: result.id }) : json({ error: result.error || 'Test email failed.' }, 502)
  } catch {
    return json({ error: 'The test email could not be sent.' }, 500)
  }
})