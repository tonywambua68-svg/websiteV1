import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { sendEmail } from '../_shared/email.ts'
import { esc, kes, renderEmailShell } from '../_shared/templates.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: Record<string, unknown>, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, 'Content-Type': 'application/json' },
})

serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const siteUrl = (Deno.env.get('PUBLIC_SITE_URL') || 'https://oremitech.co.ke').replace(/\/$/, '')
  const authHeader = request.headers.get('Authorization') || ''
  const token = authHeader.replace(/^Bearer\s+/i, '')
  if (!supabaseUrl || !serviceRoleKey || !anonKey || !token) return json({ error: 'Staff session required.' }, 401)

  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: authData } = await authClient.auth.getUser(token)
  if (!authData.user) return json({ error: 'Staff session required.' }, 401)

  const service = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: profile } = await service.from('profiles').select('role').eq('id', authData.user.id).maybeSingle()
  if (!profile || !['owner', 'manager', 'sales_assistant'].includes(profile.role)) {
    return json({ error: 'Authorised staff role required.' }, 403)
  }

  try {
    const body = await request.json()
    const reference = String(body.reference || '').trim().toUpperCase()
    if (!reference) return json({ error: 'A quotation reference is required.' }, 400)

    const { data: tpl } = await service.from('email_templates').select('is_enabled').eq('key', 'business_quote_sent').maybeSingle()
    if (tpl && !tpl.is_enabled) return json({ sent: false, reason: 'template_disabled' })

    const { data: enquiry, error } = await service.from('bulk_enquiries').select('*').eq('reference', reference).maybeSingle()
    if (error || !enquiry) return json({ error: 'Quotation not found.' }, 404)
    if (!enquiry.business_email) return json({ sent: false, reason: 'no_email' })

    const { data: items } = await service.from('bulk_enquiry_items')
      .select('product, specification, quantity, unit_price')
      .eq('enquiry_id', enquiry.id)
      .order('sort_order')

    const subtotal = (items || []).reduce((s, it) => s + (Number(it.unit_price) || 0) * it.quantity, 0)
    const total = enquiry.quoted_amount != null ? Number(enquiry.quoted_amount) : subtotal
    const rows = (items || []).map((it) =>
      `<tr>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0">${esc(it.product)}${it.specification ? `<br/><span style="color:#64748b;font-size:12px">${esc(it.specification)}</span>` : ''}</td>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:center">${it.quantity}</td>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right">${it.unit_price == null ? '—' : kes(it.unit_price)}</td>
        <td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right">${it.unit_price == null ? '—' : kes(it.unit_price * it.quantity)}</td>
      </tr>`
    ).join('')

    const bodyHtml = `<p style="color:#64748b;margin:0 0 18px">Prepared for <strong>${esc(enquiry.organisation_name)}</strong> · Attn: ${esc(enquiry.contact_name)}</p>
      <table style="width:100%;border-collapse:collapse;font-size:13px">
        <thead><tr style="background:#f1f5f9"><th align="left" style="padding:10px">Product</th><th>Qty</th><th align="right">Unit price</th><th align="right">Amount</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <table style="width:100%;max-width:340px;margin:18px 0 18px auto;font-size:13px">
        <tr><td style="padding:6px 0;color:#64748b">Subtotal</td><td style="text-align:right">${kes(subtotal)}</td></tr>
        <tr style="font-weight:bold;font-size:16px"><td style="padding-top:12px">Total</td><td style="text-align:right;padding-top:12px">${kes(total)}</td></tr>
      </table>
      ${enquiry.quote_valid_until ? `<p style="font-size:12px;color:#64748b">Valid until ${esc(new Date(enquiry.quote_valid_until).toLocaleDateString('en-KE'))}</p>` : ''}
      ${enquiry.quote_terms ? `<div style="padding:14px;background:#f8fafc;border-radius:10px;font-size:12px;color:#334155;white-space:pre-wrap">${esc(enquiry.quote_terms)}</div>` : ''}
      <p style="font-size:12px;color:#64748b;margin-top:18px">This quotation is based on the requirements you provided. Prices and availability are confirmed on order. No payment has been taken.</p>`

    const html = renderEmailShell({
      title: `Quotation ${enquiry.reference}`,
      bodyHtml,
      ctaUrl: `${siteUrl}/business-sales`,
      ctaLabel: 'Business & Bulk Sales',
    })

    const version = String(enquiry.updated_at || enquiry.created_at || '').replace(/[^0-9]/g, '').slice(0, 14) || 'v1'
    const idempKey = `quote_sent/${enquiry.id}/${version}`
    const subject = `OREMITECH quotation ${enquiry.reference}`

    const { data: existing } = await service.from('email_outbox').select('id, status').eq('idempotency_key', idempKey).maybeSingle()
    let outboxId = existing?.id ?? null
    if (existing?.status === 'sent' || existing?.status === 'delivered') {
      return json({ sent: true, already_sent: true })
    }
    if (!outboxId) {
      const { data: inserted } = await service.from('email_outbox').insert({
        recipient: enquiry.business_email,
        subject,
        template: 'business_quote_sent',
        category: 'quotation',
        reference_code: enquiry.reference,
        trigger_event: 'admin.send_quote_email',
        sender_identity: 'support',
        sender_email: 'support@mail.oremitech.co.ke',
        status: 'sending',
        attempts: 1,
        idempotency_key: idempKey,
        meta: { enquiry_id: enquiry.id, reference: enquiry.reference },
      }).select('id').maybeSingle()
      outboxId = inserted?.id ?? null
    } else {
      await service.from('email_outbox').update({ status: 'sending', updated_at: new Date().toISOString() }).eq('id', outboxId)
    }

    const result = await sendEmail({
      to: enquiry.business_email,
      senderIdentity: 'support',
      subject,
      html,
      idempotencyKey: idempKey,
      tags: [{ name: 'template', value: 'business_quote_sent' }, { name: 'category', value: 'quotation' }],
    })

    if (outboxId) {
      await service.from('email_outbox').update({
        status: result.ok ? 'sent' : 'failed',
        sent_at: result.ok ? new Date().toISOString() : null,
        provider_message_id: result.id ?? null,
        last_error: result.ok ? null : (result.error || 'Provider rejected email'),
        updated_at: new Date().toISOString(),
      }).eq('id', outboxId)
    }

    if (!result.ok) return json({ error: result.error || 'The email provider did not accept the quotation email.' }, 502)
    return json({ sent: true, id: result.id ?? null })
  } catch {
    return json({ error: 'Quotation email could not be prepared.' }, 500)
  }
})
