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
const kes = (v: unknown) => `KSh ${Number(v || 0).toLocaleString('en-KE', { maximumFractionDigits: 2 })}`

function layout(title: string, bodyHtml: string, ctaHtml = ''): string {
  return `<!doctype html><html><body style="margin:0;background:#f1f6f4;font-family:Arial,sans-serif;color:#152b26">
  <div style="max-width:680px;margin:24px auto;background:#fff;border:1px solid #dce8e4;border-radius:16px;overflow:hidden">
    <div style="padding:24px 28px;background:#0f172a;color:#fff">
      <strong style="font-size:22px;letter-spacing:.04em">OREMITECH</strong>
      <div style="font-size:12px;color:#94a3b8">Verified technology, delivered.</div>
    </div>
    <div style="padding:28px">
      <h1 style="font-size:24px;margin:0 0 12px">${esc(title)}</h1>
      ${bodyHtml}
      ${ctaHtml}
    </div>
    <div style="padding:18px 28px;background:#f5f9f7;font-size:12px;color:#58716a">
      OREMITECH · Nairobi, Kenya · This is an automated message.
    </div>
  </div></body></html>`
}

const button = (url: string, label: string) =>
  `<div style="margin:22px 0"><a href="${esc(url)}" style="background:#1677FF;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:bold;display:inline-block">${esc(label)}</a></div>`

serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const siteUrl = (Deno.env.get('PUBLIC_SITE_URL') || 'https://oremitech.co.ke').replace(/\/$/, '')
  if (!supabaseUrl || !serviceKey) return json({ error: 'Email service is unavailable.' }, 503)
  const service = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })

  try {
    const { data: rows, error } = await service
      .from('email_outbox')
      .select('*')
      .in('status', ['queued', 'failed'])
      .order('scheduled_at', { ascending: true })
      .limit(25)
    if (error) return json({ error: error.message }, 500)

    let sent = 0, failed = 0
    for (const row of rows ?? []) {
      const claim = await service.from('email_outbox')
        .update({ status: 'sending', attempts: (row.attempts ?? 0) + 1, updated_at: new Date().toISOString() })
        .eq('id', row.id).in('status', ['queued', 'failed']).select('id').maybeSingle()
      if (!claim.data) continue

      try {
        const orderId = row.meta?.order_id
        const { data: order } = await service.from('orders')
          .select('id, order_number, guest_name, guest_email, delivery_location, payment_method, status, currency, subtotal, discount, delivery_fee, total, created_at')
          .eq('id', orderId).maybeSingle()
        if (!order) throw new Error('Order not found')

        const [{ data: items }, { data: payment }] = await Promise.all([
          service.from('order_items').select('product_name, quantity, unit_price, line_total').eq('order_id', order.id).order('id'),
          service.from('payment_records').select('status, amount, reference').eq('order_id', order.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
        ])

        const itemRows = (items ?? []).map((i) =>
          `<tr><td style="padding:10px;border-bottom:1px solid #e5eeeb">${esc(i.product_name)}</td><td style="padding:10px;border-bottom:1px solid #e5eeeb;text-align:center">${Number(i.quantity)}</td><td style="padding:10px;border-bottom:1px solid #e5eeeb;text-align:right">${kes(i.unit_price)}</td><td style="padding:10px;border-bottom:1px solid #e5eeeb;text-align:right">${kes(i.line_total)}</td></tr>`).join('')

        const totals = `<table style="width:100%;max-width:340px;margin:18px 0 18px auto;font-size:13px">
          <tr><td colspan="3" style="padding:6px 0;color:#58716a">Subtotal</td><td style="text-align:right">${kes(order.subtotal)}</td></tr>
          ${Number(order.discount) > 0 ? `<tr><td colspan="3" style="padding:6px 0;color:#58716a">Discount</td><td style="text-align:right">−${kes(order.discount)}</td></tr>` : ''}
          <tr><td colspan="3" style="padding:6px 0;color:#58716a">Delivery</td><td style="text-align:right">${kes(order.delivery_fee)}</td></tr>
          <tr style="font-weight:bold;font-size:16px"><td colspan="3" style="padding-top:12px">Total</td><td style="text-align:right;padding-top:12px">${kes(order.total)}</td></tr>
        </table>`

        const tracking = `${siteUrl}/order-tracking?number=${encodeURIComponent(order.order_number)}`
        let bodyHtml = ''
        if (row.template === 'payment_confirmation') {
          const ref = row.meta?.reference || payment?.reference || '—'
          bodyHtml = `<p style="color:#58716a">We have received and confirmed your payment for order <strong>${esc(order.order_number)}</strong>.</p>
            <div style="padding:14px;background:#f5f9f7;border-radius:10px;margin:16px 0">
              <div>Amount paid: <strong>${kes(row.meta?.amount ?? payment?.amount ?? order.total)}</strong></div>
              <div>Payment reference: <strong>${esc(ref)}</strong></div>
              <div>Status: <strong>Paid and confirmed</strong></div>
            </div>` + totals
        } else if (row.template === 'order_status') {
          const labels: Record<string, string> = { pending: 'Pending', confirmed: 'Confirmed', awaiting_supplier_confirmation: 'Awaiting supplier confirmation', processing: 'Processing', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled', refunded: 'Refunded' }
          bodyHtml = `<p style="color:#58716a">The status of order <strong>${esc(order.order_number)}</strong> has been updated.</p>
            <div style="padding:14px;background:#f5f9f7;border-radius:10px;margin:16px 0">Current status: <strong>${esc(labels[row.meta?.status] || row.meta?.status || order.status)}</strong></div>
            ${itemRows ? `<table style="width:100%;border-collapse:collapse;font-size:13px"><tbody>${itemRows}</tbody></table>` : ''}`
        } else {
          bodyHtml = `<p style="color:#58716a">Here is the invoice for order <strong>${esc(order.order_number)}</strong>.</p>
            <div style="padding:14px;background:#f5f9f7;border-radius:10px;margin:16px 0">
              <div>Bill to: ${esc(order.guest_name)}</div>
              <div>Deliver to: ${esc(order.delivery_location || '—')}</div>
              <div>Payment: ${esc(payment?.status || 'unpaid')}${payment?.reference ? ` · ${esc(payment.reference)}` : ''}</div>
            </div>
            <table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr style="background:#f5f9f7"><th align="left" style="padding:10px">Product</th><th>Qty</th><th align="right">Unit</th><th align="right">Amount</th></tr></thead><tbody>${itemRows}</tbody></table>
            ${totals}`
        }

        const result = await sendEmail({
          to: row.recipient,
          from: Deno.env.get('EMAIL_FROM') || Deno.env.get('RESEND_FROM_EMAIL'),
          subject: row.subject,
          html: layout(row.template === 'invoice' ? `Invoice ${order.order_number}` : row.subject, bodyHtml,
            row.template === 'invoice' ? '' : button(tracking, 'View / track order')),
          idempotencyKey: row.idempotency_key || `outbox/${row.id}`,
        })

        if (result.ok) {
          await service.from('email_outbox').update({ status: 'sent', sent_at: new Date().toISOString(), provider_message_id: result.id ?? null, updated_at: new Date().toISOString() }).eq('id', row.id)
          sent++
        } else {
          await service.from('email_outbox').update({ status: 'failed', last_error: result.error || 'Unknown error', updated_at: new Date().toISOString() }).eq('id', row.id)
          failed++
        }
      } catch (err) {
        await service.from('email_outbox').update({ status: 'failed', last_error: (err as Error).message, updated_at: new Date().toISOString() }).eq('id', row.id)
        failed++
      }
    }

    return json({ processed: (rows ?? []).length, sent, failed })
  } catch {
    return json({ error: 'The outbox could not be processed.' }, 500)
  }
})