import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { ADMIN_NOTIFICATION_EMAIL, sendEmail, type SenderIdentityKey } from '../_shared/email.ts'
import { buildVariables, esc, eventForTemplate, formatNairobi, kes, renderEmailShell, renderOrderItemsTable, renderOrderTotals, templateIdFor, type TemplateContext } from '../_shared/templates.ts'
import { generateInvoiceForOrder } from '../_shared/invoice.ts'

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  awaiting_supplier_confirmation: 'Awaiting supplier confirmation',
  confirmed: 'Confirmed',
  awaiting_payment: 'Awaiting payment',
  paid: 'Paid',
  processing: 'Processing',
  ready_for_delivery: 'Packed — Ready for dispatch',
  dispatched: 'Dispatched',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
}

// Terminal states that must never be processed or downgraded.
const TERMINAL_STATES = new Set(['delivered', 'bounced', 'complained', 'failed', 'uncertain']);

// Resend idempotency keys are retained for 24 hours.
const RESEND_IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;

function withinIdempotencyWindow(attemptedAt: string | null, now: number): boolean {
  if (!attemptedAt) return false;
  return now - new Date(attemptedAt).getTime() <= RESEND_IDEMPOTENCY_TTL_MS;
}

function appendAttemptHistory(
  existing: unknown,
  attempt: number,
  providerMessageId: string | null,
  result: 'accepted' | 'rejected' | 'error',
  error: string | null,
  permanent: boolean
): unknown {
  const history = Array.isArray(existing) ? existing : [];
  return [
    ...history,
    {
      attempt,
      provider_message_id: providerMessageId,
      attempted_at: new Date().toISOString(),
      result,
      error,
      permanent,
    },
  ];
}

function nextRetryTimestamp(attempts: number): string {
  const minutes = Math.min(60, Math.pow(2, Math.max(0, attempts - 1)) * 2) // 2m, 4m, 8m, 16m...
  return new Date(Date.now() + minutes * 60_000).toISOString()
}

async function renderOrderBackedTemplate(
  service: SupabaseClient,
  row: Record<string, any>,
  siteUrl: string,
): Promise<{ html: string; subject: string; headers?: Record<string, string> }> {
  const orderId = row.meta?.order_id
  const { data: order } = await service
    .from('orders')
    .select('id, order_number, guest_name, guest_phone, guest_email, delivery_location, delivery_method, payment_method, status, currency, subtotal, discount, delivery_fee, total, requires_supplier_confirmation, created_at')
    .eq('id', orderId)
    .maybeSingle()
  if (!order) throw new Error('Order not found')

  const [{ data: items }, { data: payment }, { data: shipment }, { data: paySettings }] = await Promise.all([
    service.from('order_items').select('product_name, quantity, unit_price, line_total').eq('order_id', order.id).order('id'),
    service.from('payment_records').select('status, provider, amount, reference, created_at').eq('order_id', order.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    service.from('shipments').select('status, provider, rider_name, rider_phone, waybill, destination, expected_delivery_at, delivered_at, proof_of_delivery_ref').eq('order_id', order.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    service.from('payment_settings').select('paybill_enabled, paybill_number, paybill_business_name, paybill_instructions').eq('id', 1).maybeSingle(),
  ])

  const orderItems = (items ?? []) as Array<{ product_name: string; quantity: number; unit_price: number; line_total: number }>
  const itemsTable = renderOrderItemsTable(orderItems)
  const totals = renderOrderTotals(order)
  const trackingUrl = `${siteUrl}/order-tracking?number=${encodeURIComponent(order.order_number)}`
  const adminOrdersUrl = `${siteUrl}/admin/orders`
  const returnsUrl = `${siteUrl}/returns`

  switch (row.template) {
    case 'order_confirmation': {
      const payStatus = payment?.status === 'confirmed' ? 'Paid and confirmed'
        : payment?.status === 'pending' ? 'Pending verification'
        : 'Not paid'
      const bodyHtml = `<p style="color:#58716a">Hello ${esc(order.guest_name)}, your order <strong>${esc(order.order_number)}</strong> has been received.</p>
        <div style="padding:14px;background:#f5f9f7;border-radius:10px;margin:16px 0;font-size:13px">
          <div><strong>Placed:</strong> ${esc(formatNairobi(order.created_at))}</div>
          <div><strong>Deliver to:</strong> ${esc(order.delivery_location)}</div>
          <div><strong>Payment method:</strong> ${esc(String(order.payment_method || 'pending').replace(/_/g, ' '))}</div>
          <div><strong>Payment status:</strong> ${esc(payStatus)}</div>
        </div>
        ${itemsTable}
        ${totals}
        <p style="font-size:12px;color:#58716a">Payment is only marked confirmed after verification. ${order.requires_supplier_confirmation ? 'Supplier availability will be confirmed before dispatch.' : ''}</p>`
      return {
        subject: row.subject,
        html: renderEmailShell({ title: `Order Confirmation ${order.order_number}`, bodyHtml, ctaUrl: trackingUrl, ctaLabel: 'Track your order' }),
      }
    }

    case 'mpesa_payment_instructions': {
      const paybill = paySettings?.paybill_number || Deno.env.get('MPESA_PAYBILL_NUMBER') || ''
      const businessName = paySettings?.paybill_business_name || 'OREMITECH SOLUTIONS'
      const customNotes = paySettings?.paybill_instructions || ''
      const bodyHtml = `<p style="color:#58716a">Use these details to complete M-PESA payment for order <strong>${esc(order.order_number)}</strong>.</p>
        <div style="padding:16px;background:#f5f9f7;border-radius:10px;margin:16px 0;font-size:13px;line-height:1.7">
          ${paybill ? `<div><strong>PayBill Number:</strong> ${esc(paybill)}</div>` : '<div><strong>PayBill Number:</strong> Check checkout or contact support</div>'}
          <div><strong>Business Name:</strong> ${esc(businessName)}</div>
          <div><strong>Account Number:</strong> ${esc(order.order_number)}</div>
          <div><strong>Amount:</strong> ${kes(order.total)}</div>
          ${customNotes ? `<div style="margin-top:8px;white-space:pre-wrap;color:#334155">${esc(customNotes)}</div>` : ''}
        </div>
        <p style="font-size:12px;color:#58716a">This payment is currently unverified. Only an official M-PESA confirmation callback or staff verification confirms payment.</p>`
      return {
        subject: row.subject,
        html: renderEmailShell({ title: `M-PESA Payment Instructions · ${order.order_number}`, bodyHtml, ctaUrl: trackingUrl, ctaLabel: 'Track order & payment status' }),
      }
    }

    case 'payment_confirmation': {
      const ref = row.meta?.reference || payment?.reference || '—'
      const bodyHtml = `<p style="color:#58716a">We have verified your payment for order <strong>${esc(order.order_number)}</strong>.</p>
        <div style="padding:14px;background:#f5f9f7;border-radius:10px;margin:16px 0;font-size:13px">
          <div>Amount paid: <strong>${kes(row.meta?.amount ?? payment?.amount ?? order.total)}</strong></div>
          <div>Payment reference: <strong>${esc(ref)}</strong></div>
          <div>Status: <strong>Paid and confirmed</strong></div>
        </div>
        ${totals}`
      return {
        subject: row.subject,
        html: renderEmailShell({ title: `Payment Confirmed · ${order.order_number}`, bodyHtml, ctaUrl: trackingUrl, ctaLabel: 'View / track order' }),
      }
    }

    case 'invoice': {
      const bodyHtml = `<p style="color:#58716a">Invoice summary for order <strong>${esc(order.order_number)}</strong>.</p>
        <div style="padding:14px;background:#f5f9f7;border-radius:10px;margin:16px 0;font-size:13px">
          <div><strong>Bill to:</strong> ${esc(order.guest_name)}</div>
          <div><strong>Deliver to:</strong> ${esc(order.delivery_location || '—')}</div>
          <div><strong>Payment:</strong> ${esc(payment?.status || 'unpaid')}${payment?.reference ? ` · ${esc(payment.reference)}` : ''}</div>
          <div><strong>Invoice date:</strong> ${esc(formatNairobi(order.created_at))}</div>
        </div>
        ${itemsTable}
        ${totals}`
      return {
        subject: row.subject,
        html: renderEmailShell({ title: `Invoice ${order.order_number}`, bodyHtml, ctaUrl: trackingUrl, ctaLabel: 'View order summary' }),
      }
    }

    case 'order_processing':
    case 'order_packed':
    case 'order_dispatched':
    case 'order_delivered':
    case 'order_cancelled':
    case 'order_status': {
      const statusKey = row.meta?.status || order.status
      const statusLabel = STATUS_LABELS[statusKey] || String(statusKey).replace(/_/g, ' ')
      let extraHtml = ''
      if (row.template === 'order_dispatched' && shipment) {
        extraHtml = `<div style="padding:14px;background:#f5f9f7;border-radius:10px;margin:16px 0;font-size:13px">
          <div><strong>Delivery destination:</strong> ${esc(shipment.destination || order.delivery_location)}</div>
          ${shipment.provider ? `<div><strong>Courier:</strong> ${esc(shipment.provider)}</div>` : ''}
          ${shipment.waybill ? `<div><strong>Waybill:</strong> ${esc(shipment.waybill)}</div>` : ''}
          ${shipment.rider_name ? `<div><strong>Rider:</strong> ${esc(shipment.rider_name)}${shipment.rider_phone ? ` (${esc(shipment.rider_phone)})` : ''}</div>` : ''}
          ${shipment.expected_delivery_at ? `<div><strong>Expected delivery:</strong> ${esc(formatNairobi(shipment.expected_delivery_at))}</div>` : ''}
        </div>`
      } else if (row.template === 'order_delivered') {
        extraHtml = `<div style="padding:14px;background:#f5f9f7;border-radius:10px;margin:16px 0;font-size:13px">
          <div><strong>Delivered at:</strong> ${esc(formatNairobi(shipment?.delivered_at || new Date().toISOString()))}</div>
          ${shipment?.proof_of_delivery_ref ? `<div><strong>Proof of delivery ref:</strong> ${esc(shipment.proof_of_delivery_ref)}</div>` : ''}
        </div>`
      }
      const bodyHtml = `<p style="color:#58716a">Order <strong>${esc(order.order_number)}</strong> status update.</p>
        <div style="padding:14px;background:#f5f9f7;border-radius:10px;margin:16px 0;font-size:13px">
          Current status: <strong>${esc(statusLabel)}</strong>
        </div>
        ${extraHtml}
        ${itemsTable}`
      const ctaUrl = row.template === 'order_delivered' ? returnsUrl : trackingUrl
      const ctaLabel = row.template === 'order_delivered' ? 'Need a return or warranty check?' : 'View / track order'
      return {
        subject: row.subject,
        html: renderEmailShell({ title: row.subject, bodyHtml, ctaUrl, ctaLabel }),
      }
    }

    case 'refund_completed': {
      const refundId = row.meta?.refund_id
      const { data: refund } = refundId
        ? await service.from('refunds').select('amount, reference, payment_method, completed_at, return_id').eq('id', refundId).maybeSingle()
        : await service.from('refunds').select('amount, reference, payment_method, completed_at, return_id').eq('order_id', order.id).order('created_at', { ascending: false }).limit(1).maybeSingle()
      const { data: ret } = refund?.return_id
        ? await service.from('returns').select('reference').eq('id', refund.return_id).maybeSingle()
        : { data: null }
      const bodyHtml = `<p style="color:#58716a">A refund for order <strong>${esc(order.order_number)}</strong> has been recorded as completed.</p>
        <div style="padding:14px;background:#f5f9f7;border-radius:10px;margin:16px 0;font-size:13px">
          ${ret?.reference ? `<div><strong>Return reference:</strong> ${esc(ret.reference)}</div>` : ''}
          ${refund?.amount != null ? `<div><strong>Refund amount:</strong> ${kes(refund.amount)}</div>` : ''}
          ${refund?.payment_method ? `<div><strong>Method:</strong> ${esc(refund.payment_method)}</div>` : ''}
          ${refund?.reference ? `<div><strong>Transaction reference:</strong> ${esc(refund.reference)}</div>` : ''}
          ${refund?.completed_at ? `<div><strong>Completed:</strong> ${esc(formatNairobi(refund.completed_at))}</div>` : ''}
        </div>`
      return {
        subject: row.subject,
        html: renderEmailShell({ title: `Refund Completed · ${order.order_number}`, bodyHtml, ctaUrl: trackingUrl, ctaLabel: 'View order details' }),
      }
    }

    case 'admin_new_order': {
      const bodyHtml = `<p style="color:#58716a">A new customer order has been placed.</p>
        <div style="padding:14px;background:#f5f9f7;border-radius:10px;margin:16px 0;font-size:13px">
          <div><strong>Order:</strong> ${esc(order.order_number)}</div>
          <div><strong>Customer:</strong> ${esc(order.guest_name)} (${esc(order.guest_phone)})</div>
          ${order.guest_email ? `<div><strong>Email:</strong> ${esc(order.guest_email)}</div>` : ''}
          <div><strong>Delivery:</strong> ${esc(order.delivery_location)}</div>
          <div><strong>Payment method:</strong> ${esc(order.payment_method || '—')}</div>
          <div><strong>Total:</strong> ${kes(order.total)}</div>
          ${order.requires_supplier_confirmation ? '<div><strong>Note:</strong> Requires supplier confirmation</div>' : ''}
        </div>
        ${itemsTable}`
      return {
        subject: row.subject,
        html: renderEmailShell({ title: `New Order ${order.order_number}`, bodyHtml, ctaUrl: adminOrdersUrl, ctaLabel: 'Open Admin Orders' }),
      }
    }

    case 'admin_payment_submitted': {
      const ref = row.meta?.reference || payment?.reference || '—'
      const bodyHtml = `<p style="color:#58716a">A customer submitted manual M-PESA payment details for verification.</p>
        <div style="padding:14px;background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;margin:16px 0;font-size:13px">
          <div><strong>Order:</strong> ${esc(order.order_number)}</div>
          <div><strong>Submitted code:</strong> ${esc(ref)}</div>
          <div><strong>Expected amount:</strong> ${kes(order.total)}</div>
          <div><strong>Customer:</strong> ${esc(order.guest_name)} (${esc(order.guest_phone)})</div>
        </div>
        <p style="font-size:12px;color:#58716a">Verify the transaction code against the official PayBill statement before confirming payment.</p>`
      return {
        subject: row.subject,
        html: renderEmailShell({ title: `Payment Reference Submitted · ${order.order_number}`, bodyHtml, ctaUrl: adminOrdersUrl, ctaLabel: 'Verify in Admin Orders' }),
      }
    }

    case 'admin_payment_verified': {
      const ref = row.meta?.reference || payment?.reference || '—'
      const bodyHtml = `<p style="color:#58716a">Payment has been verified for order <strong>${esc(order.order_number)}</strong>.</p>
        <div style="padding:14px;background:#f5f9f7;border-radius:10px;margin:16px 0;font-size:13px">
          <div><strong>Provider:</strong> ${esc(row.meta?.provider || payment?.provider || '—')}</div>
          <div><strong>Reference:</strong> ${esc(ref)}</div>
          <div><strong>Amount:</strong> ${kes(row.meta?.amount ?? payment?.amount ?? order.total)}</div>
          <div><strong>Customer:</strong> ${esc(order.guest_name)}</div>
        </div>`
      return {
        subject: row.subject,
        html: renderEmailShell({ title: `Payment Verified · ${order.order_number}`, bodyHtml, ctaUrl: adminOrdersUrl, ctaLabel: 'Open Admin Orders' }),
      }
    }

    case 'admin_payment_failed': {
      const ref = row.meta?.reference || payment?.reference || '—'
      const bodyHtml = `<p style="color:#58716a">An M-PESA payment failed for order <strong>${esc(order.order_number)}</strong>.</p>
        <div style="padding:14px;background:#fef2f2;border:1px solid #fecaca;border-radius:10px;margin:16px 0;font-size:13px">
          <div><strong>Provider:</strong> ${esc(row.meta?.provider || payment?.provider || '—')}</div>
          <div><strong>Reference:</strong> ${esc(ref)}</div>
          <div><strong>Amount:</strong> ${kes(row.meta?.amount ?? payment?.amount ?? order.total)}</div>
          <div><strong>Customer:</strong> ${esc(order.guest_name)} (${esc(order.guest_phone)})</div>
        </div>
        <p style="font-size:12px;color:#58716a">The customer may retry payment. No payment has been confirmed for this order.</p>`
      return {
        subject: row.subject,
        html: renderEmailShell({ title: `Payment Failed · ${order.order_number}`, bodyHtml, ctaUrl: adminOrdersUrl, ctaLabel: 'Open Admin Orders' }),
      }
    }

    case 'admin_refund_authorised': {
      const bodyHtml = `<p style="color:#58716a">A refund has been authorised for order <strong>${esc(order.order_number)}</strong>.</p>
        <div style="padding:14px;background:#f5f9f7;border-radius:10px;margin:16px 0;font-size:13px">
          ${row.meta?.amount != null ? `<div><strong>Refund amount:</strong> ${kes(row.meta.amount)}</div>` : ''}
          ${row.meta?.return_reference ? `<div><strong>Return reference:</strong> ${esc(row.meta.return_reference)}</div>` : ''}
          <div><strong>Customer:</strong> ${esc(order.guest_name)}</div>
        </div>`
      return {
        subject: row.subject,
        html: renderEmailShell({ title: `Refund Authorised · ${order.order_number}`, bodyHtml, ctaUrl: `${siteUrl}/admin/returns`, ctaLabel: 'Review in Admin Returns' }),
      }
    }

    default:
      throw new Error(`Unsupported order template: ${row.template}`)
  }
}

async function loadTemplateContext(
  service: SupabaseClient,
  row: Record<string, any>,
  siteUrl: string,
): Promise<TemplateContext | null> {
  const orderId = row.meta?.order_id
  if (!orderId) return null
  const { data: order } = await service
    .from('orders')
    .select('id, order_number, guest_name, guest_phone, guest_email, delivery_location, delivery_method, payment_method, status, currency, subtotal, discount, delivery_fee, total, requires_supplier_confirmation, created_at')
    .eq('id', orderId)
    .maybeSingle()
  if (!order) return null
  const [{ data: items }, { data: payment }, { data: paySettings }] = await Promise.all([
    service.from('order_items').select('product_name, quantity, unit_price, line_total').eq('order_id', order.id).order('id'),
    service.from('payment_records').select('status, provider, amount, reference, created_at').eq('order_id', order.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    service.from('payment_settings').select('paybill_enabled, paybill_number, paybill_business_name, paybill_instructions').eq('id', 1).maybeSingle(),
  ])
  return {
    order: order as Record<string, unknown>,
    items: (items ?? []) as Array<Record<string, unknown>>,
    payment: (payment ?? null) as Record<string, unknown> | null,
    meta: (row.meta ?? {}) as Record<string, unknown>,
    siteUrl,
    settings: (paySettings ?? {}) as Record<string, unknown>,
  }
}

async function renderOutboxEmail(
  service: SupabaseClient,
  row: Record<string, any>,
  siteUrl: string,
): Promise<{ html: string; subject: string; headers?: Record<string, string> }> {
  if (row.meta?.order_id && ![
    'admin_new_return_request',
  ].includes(row.template)) {
    return await renderOrderBackedTemplate(service, row, siteUrl)
  }

  switch (row.template) {
    case 'admin_new_return_request': {
      const { data: ret } = await service
        .from('returns')
        .select('id, reference, reason_category, reason, details, preferred_resolution, order_id')
        .eq('id', row.meta?.return_id)
        .maybeSingle()
      const { data: order } = row.meta?.order_id
        ? await service.from('orders').select('order_number, guest_name, guest_phone, guest_email').eq('id', row.meta.order_id).maybeSingle()
        : { data: null }
      const bodyHtml = `<p style="color:#58716a">A customer submitted a new return / refund request.</p>
        <div style="padding:14px;background:#f5f9f7;border-radius:10px;margin:16px 0;font-size:13px">
          <div><strong>Return ref:</strong> ${esc(ret?.reference || row.reference_code || '—')}</div>
          <div><strong>Order:</strong> ${esc(order?.order_number || row.order_number || '—')}</div>
          <div><strong>Customer:</strong> ${esc(order?.guest_name || '—')} (${esc(order?.guest_phone || '—')})</div>
          <div><strong>Reason:</strong> ${esc(ret?.reason_category || ret?.reason || '—')}</div>
          ${ret?.preferred_resolution ? `<div><strong>Preferred resolution:</strong> ${esc(ret.preferred_resolution)}</div>` : ''}
          ${ret?.details ? `<div style="margin-top:6px"><strong>Details:</strong> ${esc(ret.details)}</div>` : ''}
        </div>`
      return {
        subject: row.subject,
        html: renderEmailShell({ title: `New Return Request ${ret?.reference || ''}`.trim(), bodyHtml, ctaUrl: `${siteUrl}/admin/returns`, ctaLabel: 'Review in Admin Returns' }),
      }
    }

    case 'business_quote_submitted':
    case 'admin_new_quote_request': {
      const { data: enq } = await service.from('bulk_enquiries').select('*').eq('id', row.meta?.enquiry_id).maybeSingle()
      if (!enq) throw new Error('Quotation enquiry not found')
      const { data: qItems } = await service.from('bulk_enquiry_items').select('product, specification, quantity').eq('enquiry_id', enq.id).order('sort_order')
      const itemList = (qItems ?? []).map((it) => `<li><strong>${esc(it.product)}</strong> × ${Number(it.quantity)}${it.specification ? ` (${esc(it.specification)})` : ''}</li>`).join('')
      const isAdmin = row.template === 'admin_new_quote_request'
      const bodyHtml = `<p style="color:#58716a">${isAdmin ? 'A new business / bulk quotation request was submitted.' : `Thank you, ${esc(enq.contact_name)}. We have received your quotation request for ${esc(enq.organisation_name)}.`}</p>
        <div style="padding:14px;background:#f5f9f7;border-radius:10px;margin:16px 0;font-size:13px">
          <div><strong>Reference:</strong> ${esc(enq.reference)}</div>
          <div><strong>Organisation:</strong> ${esc(enq.organisation_name)}</div>
          <div><strong>Contact:</strong> ${esc(enq.contact_name)}</div>
          ${enq.business_email ? `<div><strong>Email:</strong> ${esc(enq.business_email)}</div>` : ''}
          ${enq.phone ? `<div><strong>Phone:</strong> ${esc(enq.phone)}</div>` : ''}
          ${enq.delivery_location ? `<div><strong>Delivery:</strong> ${esc(enq.delivery_location)}</div>` : ''}
          ${enq.expected_timeline ? `<div><strong>Timeline:</strong> ${esc(enq.expected_timeline)}</div>` : ''}
          ${enq.budget ? `<div><strong>Budget:</strong> ${esc(enq.budget)}</div>` : ''}
        </div>
        ${itemList ? `<ul style="font-size:13px;padding-left:20px">${itemList}</ul>` : ''}
        ${!isAdmin ? '<p style="font-size:12px;color:#58716a">This is an enquiry acknowledgement, not an order. No payment has been taken.</p>' : ''}`
      return {
        subject: row.subject,
        html: renderEmailShell({
          title: isAdmin ? `New Bulk Quotation ${enq.reference}` : `Quotation Request Received · ${enq.reference}`,
          bodyHtml,
          ctaUrl: isAdmin ? `${siteUrl}/admin/business-enquiries` : `${siteUrl}/business-sales`,
          ctaLabel: isAdmin ? 'Open Business Enquiries' : 'View Business & Bulk Sales',
        }),
      }
    }

    case 'admin_new_contact_enquiry': {
      const { data: inq } = await service.from('customer_inquiries').select('*').eq('id', row.meta?.inquiry_id).maybeSingle()
      if (!inq) throw new Error('Customer inquiry not found')
      const bodyHtml = `<p style="color:#58716a">A customer submitted a contact / support message.</p>
        <div style="padding:14px;background:#f5f9f7;border-radius:10px;margin:16px 0;font-size:13px">
          ${inq.reference ? `<div><strong>Reference:</strong> ${esc(inq.reference)}</div>` : ''}
          <div><strong>Name:</strong> ${esc(inq.name)}</div>
          ${inq.email ? `<div><strong>Email:</strong> ${esc(inq.email)}</div>` : ''}
          ${inq.phone ? `<div><strong>Phone:</strong> ${esc(inq.phone)}</div>` : ''}
          ${inq.category ? `<div><strong>Category:</strong> ${esc(inq.category)}</div>` : ''}
          <div style="margin-top:8px;white-space:pre-wrap"><strong>Message:</strong>\n${esc(inq.message)}</div>
        </div>`
      return {
        subject: row.subject,
        html: renderEmailShell({ title: `New Contact Enquiry${inq.reference ? ` · ${inq.reference}` : ''}`, bodyHtml, ctaUrl: `${siteUrl}/admin/support`, ctaLabel: 'Open Customer Support' }),
      }
    }

    case 'customer_registration': {
      const name = row.meta?.full_name || 'Customer'
      const bodyHtml = `<p style="color:#58716a">Hello ${esc(name)}, your OREMITECH customer account is ready.</p>
        <p style="font-size:13px;color:#58716a">You can sign in to view your orders, saved addresses, returns, and wishlist.</p>`
      return {
        subject: row.subject,
        html: renderEmailShell({ title: 'Welcome to OREMITECH', bodyHtml, ctaUrl: `${siteUrl}/account`, ctaLabel: 'Open My Account' }),
      }
    }

    case 'newsletter_subscribed': {
      const email = String(row.meta?.email || row.recipient)
      const unsubUrl = `${siteUrl}/newsletter-unsubscribe?email=${encodeURIComponent(email)}`
      const bodyHtml = `<p style="color:#58716a">Thank you for subscribing to OREMITECH Updates with <strong>${esc(email)}</strong>.</p>
        <p style="font-size:13px;color:#58716a">You can unsubscribe at any time using the link below.</p>`
      return {
        subject: row.subject,
        html: renderEmailShell({
          title: 'Subscription Confirmed',
          bodyHtml,
          footerNote: `<a href="${esc(unsubUrl)}" style="color:#1677FF">Unsubscribe</a> from OREMITECH Updates.`,
        }),
        headers: { 'List-Unsubscribe': `<${unsubUrl}>` },
      }
    }

    case 'newsletter_unsubscribed': {
      const email = String(row.meta?.email || row.recipient)
      const bodyHtml = `<p style="color:#58716a"><strong>${esc(email)}</strong> has been unsubscribed from OREMITECH marketing updates.</p>
        <p style="font-size:13px;color:#58716a">You will still receive essential transactional emails for any active orders or support requests.</p>`
      return {
        subject: row.subject,
        html: renderEmailShell({ title: 'Unsubscribed from OREMITECH Updates', bodyHtml, ctaUrl: siteUrl, ctaLabel: 'Visit OREMITECH' }),
      }
    }

    case 'admin_email_failure': {
      const bodyHtml = `<p style="color:#58716a">An important email delivery failed and requires attention.</p>
        <div style="padding:14px;background:#fef2f2;border:1px solid #fecaca;border-radius:10px;margin:16px 0;font-size:13px">
          <div><strong>Template:</strong> ${esc(row.meta?.failed_template || '—')}</div>
          <div><strong>Original recipient:</strong> ${esc(row.meta?.failed_recipient || '—')}</div>
          <div><strong>Subject:</strong> ${esc(row.meta?.failed_subject || '—')}</div>
          ${row.meta?.order_number ? `<div><strong>Order:</strong> ${esc(row.meta.order_number)}</div>` : ''}
          <div><strong>Attempts:</strong> ${esc(row.meta?.attempts ?? '—')}</div>
          <div><strong>Error:</strong> ${esc(row.meta?.last_error || 'Unknown error')}</div>
        </div>`
      return {
        subject: row.subject,
        html: renderEmailShell({ title: 'Email Delivery Failure Alert', bodyHtml, ctaUrl: `${siteUrl}/admin/email-log`, ctaLabel: 'Inspect Email Delivery Dashboard' }),
      }
    }

    case 'admin_low_stock':
    case 'admin_out_of_stock': {
      const isOut = row.template === 'admin_out_of_stock'
      const bodyHtml = `<p style="color:#58716a">Product <strong>${esc(row.meta?.product_name || row.reference_code || 'A product')}</strong> ${isOut ? 'is completely out of stock' : 'is low on stock'}.</p>
        <div style="padding:14px;background:${isOut ? '#fef2f2' : '#f5f9f7'};border-radius:10px;margin:16px 0;font-size:13px">
          ${row.meta?.available != null ? `<div><strong>Available:</strong> ${esc(row.meta.available)}</div>` : ''}
          ${row.meta?.reorder_level != null ? `<div><strong>Reorder level:</strong> ${esc(row.meta.reorder_level)}</div>` : ''}
          ${row.meta?.owned_available != null ? `<div><strong>Owned available:</strong> ${esc(row.meta.owned_available)}</div>` : ''}
          ${row.meta?.supplier_available != null ? `<div><strong>Supplier available:</strong> ${esc(row.meta.supplier_available)}</div>` : ''}
        </div>`
      return {
        subject: row.subject,
        html: renderEmailShell({ title: isOut ? 'Out of Stock Alert' : 'Low Stock Alert', bodyHtml, ctaUrl: `${siteUrl}/admin/inventory`, ctaLabel: 'Open Inventory' }),
      }
    }

    case 'cart_recovery': {
      const cartUrl = `${siteUrl}/cart`
      const checkoutUrl = `${siteUrl}/checkout`
      const itemCount = Number(row.meta?.cart_item_count || 0)
      const cartSubtotal = String(row.meta?.cart_subtotal || '0')
      const bodyHtml = `
        <p style="color:#58716a">You left <strong>${itemCount}</strong> item${itemCount !== 1 ? 's' : ''} in your OREMITECH cart.</p>
        <p style="color:#58716a"><strong>Cart value:</strong> KSh ${Number(cartSubtotal).toLocaleString('en-KE', { maximumFractionDigits: 2 })}</p>
        <p style="color:#58716a">Your items are still waiting. Complete your checkout before they sell out.</p>
      `
      return {
        subject: row.subject || 'Complete your OREMITECH order',
        html: renderEmailShell({
          title: 'Complete your order',
          bodyHtml,
          ctaUrl: cartUrl,
          ctaLabel: 'View my cart',
          footerNote: 'If you did not add these items, you can safely ignore this email.',
        }),
      }
    }

    default:
      throw new Error(`Unsupported email template: ${row.template}`)
  }
}

async function notifyAdminOfFailure(
  service: SupabaseClient,
  failedRow: Record<string, any>,
  errorMsg: string,
  siteUrl: string,
) {
  if (failedRow.template === 'admin_email_failure' || failedRow.failure_alert_sent) return

  const { data: tpl } = await service.from('email_templates').select('is_enabled').eq('key', 'admin_email_failure').maybeSingle()
  if (tpl && !tpl.is_enabled) return

  const { data: setting } = await service.from('business_settings').select('value').eq('key', 'admin_notification_email').maybeSingle()
  const adminEmail = setting?.value && !String(setting.value).toLowerCase().includes('@mail.oremitech.co.ke')
    ? String(setting.value).trim()
    : ADMIN_NOTIFICATION_EMAIL

  const idempKey = `admin_email_failure/${failedRow.id}`
  const subject = `[Admin] Email delivery failed: ${failedRow.template}`
  const bodyHtml = `<p style="color:#58716a">An email delivery failed and requires attention.</p>
    <div style="padding:14px;background:#fef2f2;border:1px solid #fecaca;border-radius:10px;margin:16px 0;font-size:13px">
      <div><strong>Template:</strong> ${esc(failedRow.template)}</div>
      <div><strong>Recipient:</strong> ${esc(failedRow.recipient)}</div>
      <div><strong>Subject:</strong> ${esc(failedRow.subject)}</div>
      ${failedRow.order_number ? `<div><strong>Order:</strong> ${esc(failedRow.order_number)}</div>` : ''}
      <div><strong>Error:</strong> ${esc(errorMsg)}</div>
    </div>`

  const { data: inserted } = await service.from('email_outbox').insert({
    recipient: adminEmail,
    subject,
    template: 'admin_email_failure',
    category: 'admin',
    order_number: failedRow.order_number ?? null,
    reference_code: failedRow.reference_code ?? null,
    trigger_event: 'email_outbox.failed',
    sender_identity: 'support',
    sender_email: 'support@mail.oremitech.co.ke',
    idempotency_key: idempKey,
    status: 'sending',
    attempts: 1,
    meta: {
      failed_outbox_id: failedRow.id,
      failed_template: failedRow.template,
      failed_recipient: failedRow.recipient,
      failed_subject: failedRow.subject,
      order_number: failedRow.order_number ?? null,
      attempts: (failedRow.attempts ?? 0) + 1,
      last_error: errorMsg,
    },
  }).select('id').maybeSingle()

  if (!inserted) return

  const res = await sendEmail({
    to: adminEmail,
    senderIdentity: 'support',
    subject,
    html: renderEmailShell({ title: 'Email Delivery Failure Alert', bodyHtml, ctaUrl: `${siteUrl}/admin/email-log`, ctaLabel: 'Open Email Delivery' }),
    idempotencyKey: idempKey,
    tags: [{ name: 'template', value: 'admin_email_failure' }, { name: 'category', value: 'admin' }],
  })

  await service.from('email_outbox').update({
    status: res.ok ? 'sent' : 'failed',
    sent_at: res.ok ? new Date().toISOString() : null,
    provider_message_id: res.id ?? null,
    last_error: res.ok ? null : (res.error || 'Alert send failed'),
    updated_at: new Date().toISOString(),
  }).eq('id', inserted.id)

  await service.from('email_outbox').update({ failure_alert_sent: true }).eq('id', failedRow.id)
}

serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const siteUrl = (Deno.env.get('PUBLIC_SITE_URL') || 'https://oremitech.co.ke').replace(/\/$/, '')
  if (!supabaseUrl || !serviceKey) return json({ error: 'Email service is unavailable.' }, 503)

  const service = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })

  let body: Record<string, unknown> = {}
  try { body = await request.json() } catch { body = {} }

  const outboxId = typeof body.outbox_id === 'string' ? body.outbox_id : null
  const forceRetry = Boolean(body.force_retry)

  if (forceRetry) {
    const authHeader = request.headers.get('Authorization') || ''
    const token = authHeader.replace(/^Bearer\s+/i, '')
    if (!anonKey || !token) return json({ error: 'Admin session required for retry.' }, 401)
    const authClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false, autoRefreshToken: false } })
    const { data: authData } = await authClient.auth.getUser(token)
    if (!authData.user) return json({ error: 'Admin session required.' }, 401)
    const { data: profile } = await service.from('profiles').select('role').eq('id', authData.user.id).maybeSingle()
    if (!profile || !['owner', 'manager'].includes(profile.role)) return json({ error: 'Owner or manager role required.' }, 403)
  }

  try {
    // --- Claim rows via RPC (atomic, FOR UPDATE SKIP LOCKED, 5-minute lease) ---
    // Force retry bypasses timing checks by processing one specific row directly
    // with a conditional UPDATE that only matches retryable states.
    const rowsToProcess: Record<string, any>[] = []

    if (forceRetry && outboxId) {
      // Claim a specific row for admin-initiated retry.
      const { data: claimed, error: claimErr } = await service
        .from('email_outbox')
        .select('*')
        .eq('id', outboxId)
        .in('status', ['queued', 'failed'])
        .maybeSingle()

      if (claimErr) return json({ error: claimErr.message }, 500)
      if (!claimed) return json({ error: 'Outbox row not found or not retryable.' }, 404)

      const { data: claimedRow, error: claimLockErr } = await service
        .from('email_outbox')
        .update({
          status: 'sending',
          attempts: ((claimed.attempts ?? 0) + 1),
          claimed_at: new Date().toISOString(),
          lease_expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', outboxId)
        .in('status', ['queued', 'failed'])
        .select('*')
        .maybeSingle()

      if (claimLockErr) return json({ error: claimLockErr.message }, 500)
      if (claimedRow) rowsToProcess.push(claimedRow)
    } else {
      // Normal batch processing: claim via RPC until batch is full or no more rows.
      const MAX_BATCH = 25
      while (rowsToProcess.length < MAX_BATCH) {
        const { data: claimedRow, error: claimError } = await service.rpc('claim_outbox_row').maybeSingle()
        if (claimError) return json({ error: claimError.message }, 500)
        if (!claimedRow) break
        rowsToProcess.push(claimedRow as Record<string, any>)
      }
    }

    if (rowsToProcess.length === 0) {
      return json({ processed: 0, sent: 0, failed: 0, skipped: 0 })
    }

    const { data: templateRows } = await service.from('email_templates').select('key, is_enabled, sender_identity')
    const templateMap = new Map((templateRows ?? []).map((t) => [t.key, t]))

    const now = Date.now()
    let processed = 0, sent = 0, failed = 0, skipped = 0

    for (const row of rowsToProcess) {
      processed += 1

      // --- Protect terminal states from being processed or downgraded ---
      if (TERMINAL_STATES.has(row.status)) {
        skipped += 1
        continue
      }

      const tplConfig = templateMap.get(row.template)
      if (tplConfig && !tplConfig.is_enabled) {
        await service.from('email_outbox')
          .update({ status: 'skipped', last_error: 'Template disabled in Admin', updated_at: new Date().toISOString() })
          .eq('id', row.id)
        skipped += 1
        continue
      }

      const nextAttempts = (row.attempts ?? 0) + 1

      try {
        const rendered = await renderOutboxEmail(service, row, siteUrl)
        const senderIdentity = (tplConfig?.sender_identity || row.sender_identity || 'orders') as SenderIdentityKey

        // Hosted Resend template: used only when an ID is configured for this
        // event AND we can build its variable map from real DB values. Otherwise
        // the rendered HTML fallback is sent unchanged.
        const event = eventForTemplate(row.template)
        const hostedId = event ? templateIdFor(event) : null
        let variables: Record<string, string | number> | undefined
        if (hostedId && event) {
          const ctx = await loadTemplateContext(service, row, siteUrl)
          if (ctx) variables = buildVariables(event, ctx)
        }
        const useHosted = Boolean(hostedId && variables)

        // Order confirmation / payment confirmation / invoice: generate the real invoice PDF and attach it.
        let attachments: Array<{ filename: string; contentBase64: string; contentType?: string }> | undefined
        if ((row.template === 'order_confirmation' || row.template === 'payment_confirmation' || row.template === 'invoice') && row.meta?.order_id) {
          try {
            const { data: order } = await service.from('orders').select('*').eq('id', row.meta.order_id).maybeSingle()
            if (order) {
              const inv = await generateInvoiceForOrder(service, siteUrl, order)
              const filename = `${inv.invoice_number}.pdf`
              const { data: blob } = await service.storage.from('invoices').download(inv.pdf_path || filename)
              if (blob) attachments = [{ filename, contentBase64: bytesToBase64(new Uint8Array(await blob.arrayBuffer())), contentType: 'application/pdf' }]
              if (variables) {
                const issueDate = inv.issued_at || inv.paid_at
                variables.CUSTOMER_NAME = String(inv.guest_name || variables.CUSTOMER_NAME || '')
                variables.INVOICE_NUMBER = inv.invoice_number
                variables.INVOICE_DATE = issueDate
                  ? new Intl.DateTimeFormat('en-KE', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'Africa/Nairobi' }).format(new Date(issueDate))
                  : ''
                variables.ORDER_NUMBER = String(variables.ORDER_NUMBER || '')
                variables.PAYMENT_STATUS = inv.payment_status === 'paid' ? 'Paid and confirmed' : 'Pending'
                variables.TOTAL = `KSh ${Number(inv.total || 0).toLocaleString('en-KE', { maximumFractionDigits: 2 })}`
                variables.INVOICE_DOWNLOAD_URL = `${siteUrl}/invoice/${inv.invoice_number}`
                variables.INVOICE_PDF_URL = variables.INVOICE_DOWNLOAD_URL
              }
            }
          } catch { /* never block the email on invoice errors */ }
        }

        // --- Idempotency key decision (24-hour Resend retention window) ---
        let idempotencyKey = row.idempotency_key || `outbox/${row.id}`
        if (row.provider_attempted_at && !withinIdempotencyWindow(row.provider_attempted_at, now)) {
          // Outside 24-hour retention window: cannot safely reuse key.
          // Mark uncertain; do NOT auto-resend. Admin must reconcile.
          await service.from('email_outbox').update({
            status: 'uncertain',
            last_error: 'Provider attempt older than 24h; idempotency key expired. Manual reconciliation required.',
            claimed_at: null,
            lease_expires_at: null,
            updated_at: new Date().toISOString(),
          }).eq('id', row.id)
          skipped += 1
          continue
        }

        const result = await sendEmail({
          to: row.recipient,
          senderIdentity,
          subject: rendered.subject,
          html: rendered.html,
          templateId: useHosted ? hostedId! : undefined,
          variables: useHosted ? variables : undefined,
          attachments,
          headers: rendered.headers,
          idempotencyKey,
          tags: [
            { name: 'template', value: row.template },
            { name: 'category', value: row.category || 'order' },
          ],
        })

        // --- Durable attempt history ---
        const newHistory = appendAttemptHistory(
          row.attempt_history,
          nextAttempts,
          result.ok ? result.id : null,
          result.ok ? 'accepted' : 'rejected',
          result.ok ? null : (result.error || null),
          result.permanent ?? false,
        )

        const updatePayload: Record<string, unknown> = {
          attempt_history: newHistory,
          claimed_at: null,
          lease_expires_at: null,
          updated_at: new Date().toISOString(),
        }

        if (result.ok) {
          // Persist provider-attempt timestamp on first successful acceptance.
          if (!row.provider_attempted_at) {
            updatePayload.provider_attempted_at = new Date().toISOString()
          }
          Object.assign(updatePayload, {
            status: 'sent',
            sent_at: new Date().toISOString(),
            provider_message_id: result.id ?? null,
            last_error: null,
            next_retry_at: null,
          })
          sent += 1
        } else {
          const exhausted = result.permanent || nextAttempts >= (row.max_attempts ?? 5)
          Object.assign(updatePayload, {
            status: exhausted ? 'failed' : 'queued', // re-queue if not exhausted
            last_error: result.error || 'Unknown provider error',
            next_retry_at: exhausted ? null : nextRetryTimestamp(nextAttempts),
          })
          if (exhausted || nextAttempts === 1) {
            await notifyAdminOfFailure(service, row, result.error || 'Provider rejected email', siteUrl)
          }
          failed += 1
        }

        await service.from('email_outbox').update(updatePayload).eq('id', row.id)

      } catch (err) {
        const errMsg = (err as Error).message || 'Template render failed'
        const exhausted = nextAttempts >= (row.max_attempts ?? 5)
        const newHistory = appendAttemptHistory(
          row.attempt_history,
          nextAttempts,
          null,
          'error',
          errMsg,
          false,
        )
        await service.from('email_outbox').update({
          status: exhausted ? 'failed' : 'queued',
          attempt_history: newHistory,
          last_error: errMsg,
          next_retry_at: exhausted ? null : nextRetryTimestamp(nextAttempts),
          claimed_at: null,
          lease_expires_at: null,
          updated_at: new Date().toISOString(),
        }).eq('id', row.id)
        await notifyAdminOfFailure(service, row, errMsg, siteUrl)
        failed += 1
      }
    }

    return json({ processed, sent, failed, skipped })
  } catch {
    return json({ error: 'The outbox could not be processed.' }, 500)
  }
})
