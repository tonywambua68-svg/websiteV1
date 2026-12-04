// OREMITECH shared email rendering + hosted-template registry.
// Brand: OREMITECH SOLUTIONS · "Technology. Quality. Smart Choices."
// Palette: deep navy #0f172a, electric blue #1677FF, white, light grey #f5f7fa.

export const BRAND = {
  name: 'OREMITECH SOLUTIONS',
  slogan: 'Technology. Quality. Smart Choices.',
  navy: '#0f172a',
  electric: '#1677FF',
  white: '#ffffff',
  grey: '#f5f7fa',
  text: '#0f172a',
  muted: '#58716a',
  border: '#e5eeeb',
}

export function esc(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
}

export function kes(value: unknown): string {
  return `KSh ${Number(value || 0).toLocaleString('en-KE', { maximumFractionDigits: 2 })}`
}

export function formatNairobi(value: unknown): string {
  const d = value ? new Date(String(value)) : new Date()
  return new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Nairobi' }).format(d)
}

export function renderOrderItemsTable(items: Array<Record<string, unknown>>): string {
  const rows = (items || [])
    .map((i) => `<tr>
      <td style="padding:10px;border-bottom:1px solid ${BRAND.border}">${esc(i.product_name)}</td>
      <td style="padding:10px;border-bottom:1px solid ${BRAND.border};text-align:center">${Number(i.quantity)}</td>
      <td style="padding:10px;border-bottom:1px solid ${BRAND.border};text-align:right">${kes(i.unit_price)}</td>
      <td style="padding:10px;border-bottom:1px solid ${BRAND.border};text-align:right">${kes(i.line_total)}</td>
    </tr>`)
    .join('')
  return `<table style="width:100%;border-collapse:collapse;font-size:13px;color:${BRAND.text}">
    <thead><tr style="background:${BRAND.grey}">
      <th align="left" style="padding:10px">Product</th><th style="padding:10px">Qty</th>
      <th align="right" style="padding:10px">Unit price</th><th align="right" style="padding:10px">Amount</th>
    </tr></thead><tbody>${rows}</tbody></table>`
}

export function renderOrderTotals(order: Record<string, unknown>): string {
  const discount = Number(order.discount) > 0
    ? `<tr><td colspan="3" style="padding:6px 0;color:${BRAND.muted}">Discount</td><td style="text-align:right">−${kes(order.discount)}</td></tr>`
    : ''
  return `<table style="width:100%;max-width:340px;margin:18px 0 18px auto;font-size:13px;color:${BRAND.text}">
    <tr><td colspan="3" style="padding:6px 0;color:${BRAND.muted}">Subtotal</td><td style="text-align:right">${kes(order.subtotal)}</td></tr>
    ${discount}
    <tr><td colspan="3" style="padding:6px 0;color:${BRAND.muted}">Delivery fee</td><td style="text-align:right">${kes(order.delivery_fee)}</td></tr>
    <tr style="font-weight:bold;font-size:16px"><td colspan="3" style="padding-top:12px">Total</td><td style="text-align:right;padding-top:12px">${kes(order.total)}</td></tr>
  </table>`
}

export function renderEmailShell(opts: {
  title: string
  bodyHtml: string
  ctaUrl?: string
  ctaLabel?: string
  footerNote?: string
  logoUrl?: string
}): string {
  const cta = opts.ctaUrl
    ? `<div style="margin:22px 0"><a href="${esc(opts.ctaUrl)}" style="background:${BRAND.electric};color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:bold;display:inline-block">${esc(opts.ctaLabel || 'View')}</a></div>`
    : ''
  return `<!doctype html><html><body style="margin:0;background:${BRAND.grey};font-family:Arial,Helvetica,sans-serif;color:${BRAND.text}">
  <div style="max-width:680px;margin:24px auto;background:${BRAND.white};border:1px solid ${BRAND.border};border-radius:16px;overflow:hidden">
    <div style="padding:24px 28px;background:${BRAND.navy};color:#fff">
      <strong style="font-size:22px;letter-spacing:.04em">${BRAND.name}</strong>
      <div style="font-size:12px;color:#94a3b8">${BRAND.slogan}</div>
    </div>
    <div style="padding:28px">
      <h1 style="font-size:24px;margin:0 0 12px;color:${BRAND.navy}">${esc(opts.title)}</h1>
      ${opts.bodyHtml}
      ${cta}
    </div>
    <div style="padding:18px 28px;background:${BRAND.grey};font-size:12px;color:${BRAND.muted}">
      ${opts.footerNote ? opts.footerNote + '<br>' : ''}${BRAND.name} · Nairobi, Kenya · ${BRAND.slogan}
    </div>
  </div></body></html>`
}

// ---------------------------------------------------------------------------
// Hosted Resend template registry.
// Template IDs are code constants (approved mapping) and fall back to env secrets.
// ---------------------------------------------------------------------------
export type EmailEvent =
  | 'ORDER_CONFIRMATION' | 'PAYMENT_INSTRUCTIONS' | 'PAYMENT_CONFIRMATION' | 'INVOICE'
  | 'ORDER_PROCESSING' | 'ORDER_PACKED' | 'ORDER_DISPATCHED' | 'ORDER_DELIVERED'
  | 'ORDER_CANCELLED' | 'REFUND_CONFIRMATION' | 'WELCOME' | 'ADMIN_NEW_ORDER'
  | 'ADMIN_PAYMENT_NOTIFICATION' | 'BUSINESS_QUOTATION' | 'NEWSLETTER_WELCOME'
  | 'SUPPORT_REPLY' | 'CART_RECOVERY'

export type SenderCategory = 'orders' | 'support' | 'updates'

// Approved OREMITECH Resend template IDs (mapped by purpose, not list order).
// Events without a supplied hosted template stay null (HTML fallback is used).
export const RESEND_TEMPLATE_IDS: Record<EmailEvent, string | null> = {
  ORDER_CONFIRMATION: 'f0ddbcad-d1a4-4456-8fe4-dbfc5e16f554',
  PAYMENT_INSTRUCTIONS: null,
  PAYMENT_CONFIRMATION: 'f1364938-25b6-4fb0-862d-6c1cf4f014e1',
  INVOICE: '27dbc36a-8cf5-4beb-8e37-ea0de22b9e20',
  ORDER_PROCESSING: '9a5bc082-5df4-4e7e-97cc-88c6f3bec7db',
  ORDER_PACKED: null,
  ORDER_DISPATCHED: 'e6f2e1d9-2a68-4ab4-91a1-891fa7ea9693',
  ORDER_DELIVERED: '70a4fee2-716f-4360-ac03-d7db2772037c',
  ORDER_CANCELLED: 'fd17ce74-0fd3-4a34-a805-d068c00537ff',
  REFUND_CONFIRMATION: '99ba4dea-f5de-49c8-a00d-4d15a91ca920',
  WELCOME: '0be6c2b4-55c8-45ee-92f6-32630d6b7347',
  ADMIN_NEW_ORDER: '164d17fa-23ac-4979-86bd-190d01bcf708',
  ADMIN_PAYMENT_NOTIFICATION: 'fa8249e1-4836-499c-b495-ab6af3433fc1',
  BUSINESS_QUOTATION: null,
  NEWSLETTER_WELCOME: '780057f5-472b-497d-9cd4-e505cd57c530',
  SUPPORT_REPLY: null,
  CART_RECOVERY: null,
}

interface EventConfig { envKey: string; sender: SenderCategory; subject: string }

export const EMAIL_EVENTS: Record<EmailEvent, EventConfig> = {
  ORDER_CONFIRMATION: { envKey: 'RESEND_ORDER_CONFIRMATION_TEMPLATE_ID', sender: 'orders', subject: 'OREMITECH order confirmation {{order_number}}' },
  PAYMENT_INSTRUCTIONS: { envKey: 'RESEND_PAYMENT_INSTRUCTIONS_TEMPLATE_ID', sender: 'orders', subject: 'OREMITECH payment instructions {{order_number}}' },
  PAYMENT_CONFIRMATION: { envKey: 'RESEND_PAYMENT_CONFIRMATION_TEMPLATE_ID', sender: 'orders', subject: 'OREMITECH payment confirmed {{order_number}}' },
  INVOICE: { envKey: 'RESEND_INVOICE_TEMPLATE_ID', sender: 'orders', subject: 'OREMITECH invoice {{order_number}}' },
  ORDER_PROCESSING: { envKey: 'RESEND_ORDER_PROCESSING_TEMPLATE_ID', sender: 'orders', subject: 'OREMITECH order update {{order_number}}' },
  ORDER_PACKED: { envKey: 'RESEND_ORDER_PACKED_TEMPLATE_ID', sender: 'orders', subject: 'OREMITECH order update {{order_number}}' },
  ORDER_DISPATCHED: { envKey: 'RESEND_ORDER_DISPATCHED_TEMPLATE_ID', sender: 'orders', subject: 'OREMITECH order update {{order_number}}' },
  ORDER_DELIVERED: { envKey: 'RESEND_ORDER_DELIVERED_TEMPLATE_ID', sender: 'orders', subject: 'OREMITECH order update {{order_number}}' },
  ORDER_CANCELLED: { envKey: 'RESEND_ORDER_CANCELLED_TEMPLATE_ID', sender: 'orders', subject: 'OREMITECH order update {{order_number}}' },
  REFUND_CONFIRMATION: { envKey: 'RESEND_REFUND_CONFIRMATION_TEMPLATE_ID', sender: 'orders', subject: 'OREMITECH refund {{order_number}}' },
  WELCOME: { envKey: 'RESEND_WELCOME_TEMPLATE_ID', sender: 'support', subject: 'Welcome to OREMITECH' },
  ADMIN_NEW_ORDER: { envKey: 'RESEND_ADMIN_NEW_ORDER_TEMPLATE_ID', sender: 'orders', subject: 'New OREMITECH order {{order_number}}' },
  ADMIN_PAYMENT_NOTIFICATION: { envKey: 'RESEND_ADMIN_PAYMENT_TEMPLATE_ID', sender: 'orders', subject: 'Payment received {{order_number}}' },
  BUSINESS_QUOTATION: { envKey: 'RESEND_BUSINESS_QUOTATION_TEMPLATE_ID', sender: 'support', subject: 'OREMITECH quotation {{reference}}' },
  NEWSLETTER_WELCOME: { envKey: 'RESEND_NEWSLETTER_WELCOME_TEMPLATE_ID', sender: 'updates', subject: 'Welcome to OREMITECH updates' },
  SUPPORT_REPLY: { envKey: 'RESEND_SUPPORT_REPLY_TEMPLATE_ID', sender: 'support', subject: 'OREMITECH Support: Re: {{reference}}' },
  CART_RECOVERY: { envKey: 'RESEND_CART_RECOVERY_TEMPLATE_ID', sender: 'orders', subject: 'Complete your OREMITECH order {{order_number}}' },
}

export function senderFor(category: SenderCategory): string {
  if (category === 'support') return Deno.env.get('SUPPORT_EMAIL_FROM') || 'OREMITECH Support <support@mail.oremitech.co.ke>'
  if (category === 'updates') return Deno.env.get('UPDATES_EMAIL_FROM') || 'OREMITECH Updates <updates@mail.oremitech.co.ke>'
  return Deno.env.get('EMAIL_FROM') || Deno.env.get('RESEND_FROM_EMAIL') || 'OREMITECH Orders <orders@mail.oremitech.co.ke>'
}

export function templateIdFor(event: EmailEvent): string | null {
  const hardcoded = RESEND_TEMPLATE_IDS[event]
  if (hardcoded && hardcoded.trim()) return hardcoded.trim()
  const id = Deno.env.get(EMAIL_EVENTS[event].envKey)
  return id && id.trim() ? id.trim() : null
}

/** Map an outbox row.template to a registry event (null = no hosted template). */
export function eventForTemplate(template: string): EmailEvent | null {
  switch (template) {
    case 'order_confirmation': return 'ORDER_CONFIRMATION'
    case 'mpesa_payment_instructions': return 'PAYMENT_INSTRUCTIONS'
    case 'payment_confirmation': return 'PAYMENT_CONFIRMATION'
    case 'invoice': return 'INVOICE'
    case 'refund_completed': return 'REFUND_CONFIRMATION'
    case 'admin_new_order': return 'ADMIN_NEW_ORDER'
    case 'admin_payment_verified': return 'ADMIN_PAYMENT_NOTIFICATION'
    case 'business_quotation': return 'BUSINESS_QUOTATION'
    case 'welcome': return 'WELCOME'
    case 'customer_registration': return 'WELCOME'
    case 'newsletter_welcome': return 'NEWSLETTER_WELCOME'
    case 'order_dispatched': case 'order_shipped': return 'ORDER_DISPATCHED'
    case 'order_delivered': return 'ORDER_DELIVERED'
    case 'order_cancelled': return 'ORDER_CANCELLED'
    case 'order_processing': return 'ORDER_PROCESSING'
    case 'order_packed': return 'ORDER_PACKED'
    case 'support_reply': return 'SUPPORT_REPLY'
    case 'cart_recovery': return 'CART_RECOVERY'
    default: return null
  }
}

export function subjectFor(event: EmailEvent, ctx: { orderNumber?: string; reference?: string }): string {
  return EMAIL_EVENTS[event].subject
    .replace(/\{\{order_number\}\}/g, ctx.orderNumber || '')
    .replace(/\{\{reference\}\}/g, ctx.reference || '')
    .trim()
}

export interface TemplateContext {
  order: Record<string, unknown>
  items: Array<Record<string, unknown>>
  payment?: Record<string, unknown> | null
  meta?: Record<string, unknown>
  siteUrl: string
  settings?: Record<string, unknown>
}

/** Build the exact variable map a Resend template expects, from real DB values.
 *  Keys are UPPERCASE to match the published Resend templates. */
export function buildVariables(event: EmailEvent, ctx: TemplateContext): Record<string, string | number> {
  const o = ctx.order
  const p = ctx.payment || {}
  const s = ctx.settings || {}
  const orderNumber = String(o.order_number ?? '')
  const methodRaw = String(o.payment_method ?? '')
  const paymentMethod = methodRaw === 'mpesa_paybill' ? 'M-PESA'
    : methodRaw === 'cash_on_delivery' ? 'Cash on Delivery'
    : methodRaw.replace(/_/g, ' ')
  const statusRaw = String(p.status || 'unpaid')
  // Never report paid unless the payment record is actually confirmed.
  const paymentStatus = statusRaw === 'confirmed' ? 'Paid and confirmed'
    : statusRaw === 'pending' ? 'Pending confirmation'
    : statusRaw === 'failed' ? 'Failed'
    : statusRaw === 'refunded' ? 'Refunded' : 'Not paid'
  const base: Record<string, string | number> = {
    CUSTOMER_NAME: String(o.guest_name ?? ''),
    CUSTOMER_EMAIL: String(o.guest_email ?? ''),
    CUSTOMER_PHONE: String(o.guest_phone ?? ''),
    CURRENCY: String(o.currency || 'KES'),
    DELIVERY_ADDRESS: String(o.delivery_location ?? ''),
    DELIVERY_FEE: kes(o.delivery_fee),
    ITEMS_HTML: renderOrderItemsTable(ctx.items || []),
    ORDER_DATE: o.created_at ? formatNairobi(o.created_at) : '',
    ORDER_NUMBER: orderNumber,
    PAYMENT_METHOD: paymentMethod,
    PAYMENT_STATUS: paymentStatus,
    SUBTOTAL: kes(o.subtotal),
    SUPPORT_EMAIL: String(s.store_email || 'oremitechsolutions@gmail.com'),
    SUPPORT_PHONE: String(s.whatsapp_e164 || '0143198930'),
    TOTAL: kes(o.total),
    TRACKING_URL: `${ctx.siteUrl}/order-tracking?number=${encodeURIComponent(orderNumber)}`,
    WEBSITE_URL: ctx.siteUrl,
  }
  const amountPaid = statusRaw === 'confirmed' ? Number(ctx.meta?.amount ?? p.amount ?? o.total) : 0
  const balance = Math.max(0, Number(o.total || 0) - amountPaid)
  base.AMOUNT_PAID = kes(amountPaid)
  base.TOTAL_PAID = kes(amountPaid)
  base.PAYMENT_REFERENCE = String(ctx.meta?.reference || p.reference || '')
  base.TRANSACTION_REFERENCE = String(ctx.meta?.reference || p.reference || '')
  base.TRANSACTION_ID = String(ctx.meta?.reference || p.reference || '')
  base.AMOUNT = kes(amountPaid)
  base.BALANCE = kes(balance)
  base.ORDER_TOTAL = kes(o.total)
  base.REFUND_METHOD = ''
  base.REFUND_DATE = ''
  base.REFUND_AMOUNT = ''
  base.REFUND_REFERENCE = ''
  base.ADMIN_ORDER_URL = `${ctx.siteUrl}/admin/orders?number=${encodeURIComponent(orderNumber)}`
  base.CUSTOMER_NOTES = String(o.notes ?? o.customer_notes ?? '')
  base.BALANCE_REMAINING = kes(balance)
  base.AMOUNT_DUE = kes(balance)
  base.DISCOUNT = kes(o.discount)
  base.TAX = kes(o.tax ?? 0)
  base.ORDER_STATUS = String(o.status ?? '')
  base.DELIVERY_METHOD = String(o.delivery_method ?? '')
  base.PAYMENT_DATE = p.created_at ? formatNairobi(p.created_at) : ''
  base.BUSINESS_NAME = String(s.business_name || BRAND.name)
  if (event === 'INVOICE') base.INVOICE_NUMBER = `INV-${orderNumber}`
  if (event === 'BUSINESS_QUOTATION') base.REFERENCE = String(ctx.meta?.reference || '')
  if (event === 'SUPPORT_REPLY') {
    base.CUSTOMER_NAME = String(ctx.meta?.customer_name || '')
    base.CUSTOMER_EMAIL = String(ctx.meta?.customer_email || '')
    base.SENDER_NAME = String(ctx.meta?.sender_name || '')
    base.REPLY_BODY = String(ctx.meta?.reply_body || '')
    base.INQUIRY_REFERENCE = String(ctx.meta?.inquiry_reference || '')
    base.SUPPORT_EMAIL = 'support@mail.oremitech.co.ke'
    base.SUPPORT_PHONE = String(s.store_phone || s.whatsapp_e164 || '0143198930')
  }
  if (event === 'CART_RECOVERY') {
    base.CART_URL = `${ctx.siteUrl}/cart`
    base.CHECKOUT_URL = `${ctx.siteUrl}/checkout`
    base.CART_ITEM_COUNT = String(ctx.meta?.cart_item_count ?? 0)
    base.CART_SUBTOTAL = String(ctx.meta?.cart_subtotal ?? '0')
    base.CART_ITEMS_HTML = String(ctx.meta?.cart_items_html ?? '')
  }
  return base
}