import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: Record<string, unknown>, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, 'Content-Type': 'application/json' },
})

function esc(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
}
function kes(value: unknown): string {
  return `KSh ${Number(value || 0).toLocaleString('en-KE', { maximumFractionDigits: 2 })}`
}

serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const apiKey = Deno.env.get('RESEND_API_KEY')
  const from = Deno.env.get('RESEND_FROM_EMAIL')
  const siteUrl = Deno.env.get('PUBLIC_SITE_URL')?.replace(/\/$/, '')
  if (!apiKey || !from) return json({ error: 'Email is not configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL.' }, 503)

  try {
    const body = await request.json()
    const reference = String(body.reference || '').trim().toUpperCase()
    if (!reference) return json({ error: 'A quotation reference is required.' }, 400)

    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!supabaseUrl || !serviceRoleKey) return json({ error: 'Email service is unavailable.' }, 503)
    const service = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })

    const { data: enquiry, error } = await service.from('bulk_enquiries').select('*').eq('reference', reference).maybeSingle()
    if (error || !enquiry) return json({ error: 'Quotation not found.' }, 404)
    if (!enquiry.business_email) return json({ sent: false, reason: 'no_email' })

    const { data: items } = await service.from('bulk_enquiry_items').select('product, specification, quantity, unit_price').eq('enquiry_id', enquiry.id).order('sort_order')

    const subtotal = (items || []).reduce((s, it) => s + (Number(it.unit_price) || 0) * it.quantity, 0)
    const total = enquiry.quoted_amount != null ? Number(enquiry.quoted_amount) : subtotal
    const rows = (items || []).map((it) => `<tr><td style="padding:10px;border-bottom:1px solid #e2e8f0">${esc(it.product)}${it.specification ? `<br/><span style="color:#64748b;font-size:12px">${esc(it.specification)}</span>` : ''}</td><td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:center">${it.quantity}</td><td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right">${it.unit_price == null ? '—' : kes(it.unit_price)}</td><td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right">${it.unit_price == null ? '—' : kes(it.unit_price * it.quantity)}</td></tr>`).join('')

    const logoUrl = siteUrl ? `${siteUrl}/logo.svg` : ''
    const html = `<!doctype html><html><body style="margin:0;background:#f1f5f9;font-family:Arial,sans-serif;color:#101820">
      <div style="max-width:680px;margin:24px auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden">
        <div style="padding:24px 28px;background:#101820;color:#fff;display:flex;align-items:center">
          ${logoUrl ? `<img src="${esc(logoUrl)}" width="44" height="44" alt="OREMITECH" style="margin-right:12px">` : ''}
          <div><strong style="font-size:22px;letter-spacing:.04em">OREMITECH SOLUTIONS</strong><div style="font-size:12px;color:#7dd3fc">Technology. Quality. Smart Choices.</div></div>
        </div>
        <div style="padding:28px">
          <h1 style="font-size:22px;margin:0 0 6px">Quotation ${esc(enquiry.reference)}</h1>
          <p style="color:#64748b;margin:0 0 18px">Prepared for ${esc(enquiry.organisation_name)} · Attn: ${esc(enquiry.contact_name)}</p>
          <table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#f1f5f9"><th align="left" style="padding:10px">Product</th><th>Qty</th><th align="right">Unit price</th><th align="right">Amount</th></tr></thead><tbody>${rows}</tbody></table>
          <table style="width:100%;max-width:340px;margin:18px 0 18px auto;font-size:13px">
            <tr><td colspan="3" style="padding:6px 0;color:#64748b">Subtotal</td><td style="text-align:right">${kes(subtotal)}</td></tr>
            <tr style="font-weight:bold;font-size:16px"><td colspan="3" style="padding-top:12px">Total</td><td style="text-align:right;padding-top:12px">${kes(total)}</td></tr>
          </table>
          ${enquiry.quote_valid_until ? `<p style="font-size:12px;color:#64748b">Valid until ${esc(new Date(enquiry.quote_valid_until).toLocaleDateString('en-KE'))}</p>` : ''}
          ${enquiry.quote_terms ? `<div style="padding:14px;background:#f8fafc;border-radius:10px;font-size:12px;color:#334155;white-space:pre-wrap">${esc(enquiry.quote_terms)}</div>` : ''}
          <p style="font-size:12px;color:#64748b;margin-top:18px">This quotation is based on the requirements you provided. Prices and availability are confirmed on order. No payment has been taken.</p>
        </div>
      </div></body></html>`

    const resend = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': `quote/${enquiry.id}` },
      body: JSON.stringify({ from, to: [enquiry.business_email], subject: `OREMITECH quotation ${enquiry.reference}`, html }),
    })
    if (!resend.ok) return json({ error: 'The email provider did not accept the quotation email.' }, 502)
    return json({ sent: true })
  } catch {
    return json({ error: 'Quotation email could not be prepared.' }, 500)
  }
})