import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { DEFAULT_SUPPORT_CONTACT_EMAIL, sendEmail } from '../_shared/email.ts'
import { buildVariables, esc, eventForTemplate, formatNairobi, kes, renderEmailShell, renderOrderItemsTable, renderOrderTotals, templateIdFor } from '../_shared/templates.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: Record<string, unknown>, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, 'Content-Type': 'application/json' },
})

function paymentLabel(method: string): string {
  if (method === 'mpesa_paybill') return 'M-PESA'
  if (method === 'cash_on_delivery') return 'Cash on Delivery'
  return String(method || 'pending').replace(/_/g, ' ')
}

serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const siteUrl = (Deno.env.get('PUBLIC_SITE_URL') || 'https://oremitech.co.ke').replace(/\/$/, '')

  try {
    const body = await request.json()
    const orderNumber = String(body.order_number || '').trim().toUpperCase()
    const rawPhone = String(body.phone || '')
    const phoneDigits = rawPhone.replace(/\D/g, '')
    const phone = /^254\d{9}$/.test(phoneDigits) ? phoneDigits : /^0\d{9}$/.test(phoneDigits) ? `254${phoneDigits.slice(1)}` : ''
    if (!orderNumber || orderNumber.length > 40 || !phone) return json({ error: 'Valid order details are required.' }, 400)

    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!supabaseUrl || !serviceRoleKey) return json({ error: 'Order email service is unavailable.' }, 503)
    const service = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })

    const { data: order, error: orderError } = await service.from('orders')
      .select('id, order_number, created_at, guest_name, guest_phone, guest_email, delivery_location, payment_method, status, currency, subtotal, discount, delivery_fee, total')
      .eq('order_number', orderNumber).eq('guest_phone', phone).maybeSingle()
    if (orderError || !order) return json({ error: 'Order not found.' }, 404)
    if (!order.guest_email) return json({ sent: false, reason: 'no_email' })

    const { data: tpl } = await service.from('email_templates').select('is_enabled').eq('key', 'order_confirmation').maybeSingle()
    if (tpl && !tpl.is_enabled) return json({ sent: false, reason: 'template_disabled' })

    // Coordinate atomically via email_outbox so trigger + browser call never duplicate.
    const idempKey = `order_confirmation/${order.id}`
    const subject = `OREMITECH order confirmation ${order.order_number}`

    const { data: existingOutbox } = await service.from('email_outbox')
      .select('id, status, attempts')
      .eq('idempotency_key', idempKey)
      .maybeSingle()

    let outboxId: string | null = null
    if (existingOutbox) {
      if (existingOutbox.status === 'sent' || existingOutbox.status === 'delivered') {
        return json({ sent: true, already_sent: true })
      }
      if (existingOutbox.status === 'sending') {
        return json({ sent: false, reason: 'already_attempted' })
      }
      const { data: claimed } = await service.from('email_outbox')
        .update({ status: 'sending', attempts: (existingOutbox.attempts ?? 0) + 1, updated_at: new Date().toISOString() })
        .eq('id', existingOutbox.id)
        .in('status', ['queued', 'failed'])
        .select('id')
        .maybeSingle()
      if (!claimed) return json({ sent: false, reason: 'already_attempted' })
      outboxId = claimed.id
    } else {
      const { data: inserted } = await service.from('email_outbox').insert({
        recipient: order.guest_email,
        subject,
        template: 'order_confirmation',
        category: 'order',
        order_number: order.order_number,
        reference_code: order.order_number,
        trigger_event: 'orders.insert',
        sender_identity: 'orders',
        sender_email: 'orders@mail.oremitech.co.ke',
        status: 'sending',
        attempts: 1,
        idempotency_key: idempKey,
        meta: { order_id: order.id },
      }).select('id').maybeSingle()
      if (!inserted) return json({ sent: false, reason: 'already_attempted' })
      outboxId = inserted.id
    }

    // Keep legacy order_email_dispatches in sync.
    await service.from('order_email_dispatches').upsert({
      order_id: order.id,
      email_type: 'order_confirmation',
      status: 'sending',
      attempted_at: new Date().toISOString(),
    }, { onConflict: 'order_id,email_type' })

    const [{ data: items, error: itemsError }, { data: payment }] = await Promise.all([
      service.from('order_items').select('product_name, quantity, unit_price, line_total').eq('order_id', order.id).order('id'),
      service.from('payment_records').select('status').eq('order_id', order.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    ])
    if (itemsError || !items?.length) {
      await service.from('email_outbox').update({ status: 'failed', last_error: 'Saved order items could not be read.', updated_at: new Date().toISOString() }).eq('id', outboxId)
      await service.from('order_email_dispatches').update({ status: 'failed' }).eq('order_id', order.id).eq('email_type', 'order_confirmation')
      return json({ error: 'Saved order items could not be read.' }, 500)
    }

    const paymentStatus = payment?.status || 'unpaid'
    const paymentStatusLabel = paymentStatus === 'confirmed' ? 'Paid and confirmed'
      : paymentStatus === 'pending' ? 'Pending confirmation'
      : paymentStatus === 'failed' ? 'Failed'
      : paymentStatus === 'refunded' ? 'Refunded' : 'Not paid'

    const trackingUrl = `${siteUrl}/order-tracking?number=${encodeURIComponent(order.order_number)}`
    const bodyHtml = `<p style="color:#58716a">Thank you, ${esc(order.guest_name)}. Your order has been saved.</p>
      <div style="padding:14px;background:#f5f9f7;border-radius:10px;margin:16px 0;font-size:13px">
        <div><strong>Order:</strong> ${esc(order.order_number)}</div>
        <div><strong>Placed:</strong> ${esc(formatNairobi(order.created_at))}</div>
        <div><strong>Deliver to:</strong> ${esc(order.delivery_location)}</div>
        <div><strong>Payment:</strong> ${esc(paymentLabel(order.payment_method))} (${esc(paymentStatusLabel)})</div>
      </div>
      ${renderOrderItemsTable(items)}
      ${renderOrderTotals(order)}
      <p style="font-size:12px;color:#58716a">Our team will review your order and contact you to coordinate delivery. M-PESA requests are not proof of payment; only a verified payment callback or staff statement check confirms payment.</p>`

    const html = renderEmailShell({
      title: `Order Confirmation ${order.order_number}`,
      bodyHtml,
      ctaUrl: trackingUrl,
      ctaLabel: 'Track your order',
      supportEmail: DEFAULT_SUPPORT_CONTACT_EMAIL,
    })

    const event = eventForTemplate('order_confirmation')
    const hostedId = event ? templateIdFor(event) : null
    const variables = hostedId && event
      ? buildVariables(event, { order: order as Record<string, unknown>, items: (items ?? []) as Array<Record<string, unknown>>, payment: (payment ?? null) as Record<string, unknown> | null, meta: {}, siteUrl })
      : undefined
    const useHosted = Boolean(hostedId && variables)

    const result = await sendEmail({
      to: order.guest_email,
      senderIdentity: 'orders',
      subject,
      html,
      templateId: useHosted ? hostedId! : undefined,
      variables: useHosted ? variables : undefined,
      idempotencyKey: idempKey,
      tags: [{ name: 'template', value: 'order_confirmation' }, { name: 'category', value: 'order' }],
    })

    if (!result.ok) {
      await service.from('email_outbox').update({ status: 'failed', last_error: result.error || 'Provider rejected email', updated_at: new Date().toISOString() }).eq('id', outboxId)
      await service.from('order_email_dispatches').update({ status: 'failed' }).eq('order_id', order.id).eq('email_type', 'order_confirmation')
      return json({ error: 'The email provider did not accept the order email.' }, 502)
    }

    const nowIso = new Date().toISOString()
    await service.from('email_outbox').update({ status: 'sent', sent_at: nowIso, provider_message_id: result.id ?? null, last_error: null, updated_at: nowIso }).eq('id', outboxId)
    await service.from('order_email_dispatches').update({ status: 'sent', sent_at: nowIso }).eq('order_id', order.id).eq('email_type', 'order_confirmation')
    return json({ sent: true, id: result.id ?? null })
  } catch {
    return json({ error: 'Order email could not be prepared.' }, 500)
  }
})
