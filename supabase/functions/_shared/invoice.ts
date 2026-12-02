// OREMITECH master invoice: snapshot builder + A4 PDF renderer (pdf-lib).
// Simplified professional invoice — INVOICE or Proforma.
// Design: Navy header with logo/company/website + INVOICE/Proforma + number; Invoice date; Single customer block; Items table; Subtotal/Delivery/Grand Total; One payment line; Footer with business name/location/email/phone.
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'https://esm.sh/pdf-lib@1.17.1'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

export const INVOICE_COLORS = {
  navy: rgb(0x10 / 255, 0x1d / 255, 0x38 / 255),
  electric: rgb(0x16 / 255, 0x74 / 255, 0xe8 / 255),
  grey: rgb(0xf7 / 255, 0xf8 / 255, 0xfa / 255),
  border: rgb(0xe2 / 255, 0xe8 / 255, 0xec / 255),
  text: rgb(0x10 / 255, 0x1d / 255, 0x38 / 255),
  muted: rgb(0x58 / 255, 0x71 / 255, 0x6a / 255),
  white: rgb(1, 1, 1),
  success: rgb(0x0f / 255, 0x9d / 255, 0x58 / 255),
  amber: rgb(0xb4 / 255, 0x53 / 255, 0x09 / 255),
  logoNavy: rgb(0x10 / 255, 0x18 / 255, 0x20 / 255),
  logoBlue: rgb(0x08 / 255, 0x7b / 255, 0xff / 255),
  logoCyan: rgb(0x00 / 255, 0xc8 / 255, 0xe8 / 255),
}

export interface InvoiceLineItem {
  product_name: string
  model?: string | null
  description?: string | null
  quantity: number
  unit_price: number
  line_total: number
  product_image?: string | null
}

export interface InvoiceSnapshot {
  invoice_number: string
  issued_at: string
  order_number: string
  status: 'issued' | 'paid' | 'void'
  payment_status: 'pending' | 'paid' | 'refunded'
  currency: string
  business: {
    name: string
    website: string
    email: string
    phone: string
    location: string
    tax_pin?: string | null
  }
  customer: {
    name: string
    email?: string | null
    phone: string
    billing_address?: string | null
    delivery_address?: string | null
  }
  items: InvoiceLineItem[]
  subtotal: number
  discount: number
  delivery_fee: number
  tax: number
  total: number
  amount_paid: number
  balance: number
  payment: {
    method: string
    reference?: string | null
    status: string
    paid_at?: string | null
  }
}

export function kes(value: unknown): string {
  return `KSh ${Number(value || 0).toLocaleString('en-KE', { maximumFractionDigits: 2 })}`
}

function formatDate(value: unknown): string {
  const d = value ? new Date(String(value)) : new Date()
  return new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium', timeZone: 'Africa/Nairobi' }).format(d)
}

function paymentMethodLabel(method: string): string {
  const m = String(method || '').toLowerCase()
  if (m === 'mpesa_paybill' || m === 'mpesa' || m === 'mpesa_stk') return 'M-PESA'
  if (m === 'cash_on_delivery' || m === 'cod') return 'Cash on Delivery'
  if (m === 'card') return 'Card'
  if (m === 'bank_transfer') return 'Bank Transfer'
  return method ? method.replace(/_/g, ' ') : '—'
}

export function buildInvoiceSnapshot(input: {
  invoiceNumber: string
  order: Record<string, any>
  items: Array<Record<string, any>>
  payment?: Record<string, any> | null
  business: Record<string, any>
  paid: boolean
}): InvoiceSnapshot {
  const { order, items, payment, business, paid } = input
  const subtotal = Number(order.subtotal || 0)
  const discount = Number(order.discount || 0)
  const deliveryFee = Number(order.delivery_fee || 0)
  const total = Number(order.total || 0)
  const amountPaid = paid ? Number(payment?.amount ?? total) : 0
  return {
    invoice_number: input.invoiceNumber,
    issued_at: new Date().toISOString(),
    order_number: String(order.order_number || ''),
    status: paid ? 'paid' : 'issued',
    payment_status: paid ? 'paid' : 'pending',
    currency: String(order.currency || 'KES'),
    business: {
      name: String(business.business_name || business.name || 'OREMITECH SOLUTIONS'),
      website: String(business.store_website || business.website || 'https://oremitech.co.ke'),
      email: String(business.store_email || ''),
      phone: String(business.whatsapp_e164 || ''),
      location: String(business.store_location || ''),
      tax_pin: business.tax_pin || null,
    },
    customer: {
      name: String(order.guest_name || ''),
      email: order.guest_email || null,
      phone: String(order.guest_phone || ''),
      billing_address: order.billing_address || null,
      delivery_address: order.delivery_location || null,
    },
    items: (items || []).map((i) => ({
      product_name: String(i.product_name || ''),
      model: i.model || null,
      description: i.description || null,
      quantity: Number(i.quantity || 0),
      unit_price: Number(i.unit_price || 0),
      line_total: Number(i.line_total || 0),
      product_image: i.product_image || null,
    })),
    subtotal,
    discount,
    delivery_fee: deliveryFee,
    tax: 0,
    total,
    amount_paid: amountPaid,
    balance: Math.max(0, total - amountPaid),
    payment: {
      method: String(payment?.provider || order.payment_method || ''),
      reference: payment?.reference || null,
      status: String(payment?.status || (paid ? 'confirmed' : 'pending')),
      paid_at: paid ? (payment?.created_at || new Date().toISOString()) : null,
    },
  }
}

const PAGE_W = 595.28
const PAGE_H = 841.89
const M = 48
const CONTENT_W = PAGE_W - 2 * M

interface Ctx {
  doc: PDFDocument
  page: PDFPage
  font: PDFFont
  bold: PDFFont
  y: number
  onNewPage?: () => void
}

function newPage(ctx: Ctx) {
  ctx.page = ctx.doc.addPage([PAGE_W, PAGE_H])
  ctx.y = PAGE_H - M
  if (ctx.onNewPage) ctx.onNewPage()
}

function ensure(ctx: Ctx, needed: number) {
  if (ctx.y - needed < M) newPage(ctx)
}

function text(ctx: Ctx, value: string, x: number, opts: {
  size?: number
  bold?: boolean
  color?: ReturnType<typeof rgb>
  maxWidth?: number
  align?: 'left' | 'right'
  lineHeight?: number
} = {}) {
  const size = opts.size ?? 10
  const font = opts.bold ? ctx.bold : ctx.font
  const color = opts.color ?? INVOICE_COLORS.text
  const maxWidth = opts.maxWidth ?? (PAGE_W - x - M)
  const lineHeight = opts.lineHeight ?? size + 4
  const words = String(value ?? '').split(/\s+/)
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (font.widthOfTextAtSize(test, size) > maxWidth && line) { lines.push(line); line = w } else line = test
  }
  if (line) lines.push(line)
  for (const ln of lines) {
    ensure(ctx, lineHeight)
    const width = font.widthOfTextAtSize(ln, size)
    const drawX = opts.align === 'right' ? x + maxWidth - width : x
    ctx.page.drawText(ln, { x: drawX, y: ctx.y, size, font, color })
    ctx.y -= lineHeight
  }
}

function line(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, color = INVOICE_COLORS.border, thickness = 1) {
  ctx.page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, color, thickness })
}

function drawLogo(ctx: Ctx, x: number, y: number, size: number) {
  const s = size / 32
  // Background rounded square
  ctx.page.drawSvgPath('M7 0 H25 A7 7 0 0 1 32 7 V25 A7 7 0 0 1 25 32 H7 A7 7 0 0 1 0 25 V7 A7 7 0 0 1 7 0 Z', { x, y, scale: s, color: INVOICE_COLORS.logoNavy })
  // Blue vertical bar
  ctx.page.drawRectangle({ x: x + 10 * s, y: y + 10 * s, width: 4 * s, height: 12 * s, color: INVOICE_COLORS.logoBlue })
  // Cyan triangle arrow
  ctx.page.drawSvgPath('M18 10 L24 22 L19.5 22 L15 13 Z', { x, y, scale: s, color: INVOICE_COLORS.logoCyan })
}

function row(ctx: Ctx, cells: Array<{ text: string; align?: 'left' | 'right'; bold?: boolean; color?: ReturnType<typeof rgb> }>, widths: number[], fill?: ReturnType<typeof rgb>) {
  const size = 9.5
  const wrapped = cells.map((c, i) => {
    const font = c.bold ? ctx.bold : ctx.font
    const maxW = widths[i] - 8
    const words = String(c.text ?? '').split(/\s+/)
    const lines: string[] = []
    let ln = ''
    for (const w of words) {
      const t = ln ? `${ln} ${w}` : w
      if (font.widthOfTextAtSize(t, size) > maxW && ln) { lines.push(ln); ln = w } else ln = t
    }
    if (ln || lines.length === 0) lines.push(ln)
    return { lines, font, c }
  })
  const maxLines = Math.max(1, ...wrapped.map((w) => w.lines.length))
  const rowH = Math.max(26, maxLines * (size + 3) + 10)
  ensure(ctx, rowH + 4)
  if (fill) ctx.page.drawRectangle({ x: M, y: ctx.y - 6, width: PAGE_W - 2 * M, height: rowH, color: fill })
  let x = M + 4
  wrapped.forEach((w, i) => {
    const cw = widths[i]
    w.lines.forEach((ln, li) => {
      const tw = w.font.widthOfTextAtSize(ln, size)
      const drawX = w.c.align === 'right' ? x + cw - tw - 4 : x
      ctx.page.drawText(ln, { x: drawX, y: ctx.y - li * (size + 3), size, font: w.font, color: w.c.color ?? INVOICE_COLORS.text })
    })
    x += cw
  })
  ctx.y -= rowH
  line(ctx, M, ctx.y + 6, PAGE_W - M, ctx.y + 6)
}

function drawFooter(ctx: Ctx, snap: InvoiceSnapshot, pageNum: number, totalPages: number) {
  const p = ctx.page
  // Footer band
  p.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: 40, color: INVOICE_COLORS.grey })
  p.drawLine({ start: { x: M, y: 40 }, end: { x: PAGE_W - M, y: 40 }, color: INVOICE_COLORS.border, thickness: 1 })
  // Left: business name, location, email, phone
  const contactParts = [snap.business.name, snap.business.location, snap.business.email, snap.business.phone].filter(Boolean)
  p.drawText(contactParts.join(' · '), { x: M, y: 28, size: 8, font: ctx.bold, color: INVOICE_COLORS.navy })
  // Right: page number
  const pageText = `Page ${pageNum} of ${totalPages}`
  p.drawText(pageText, { x: PAGE_W - M - ctx.font.widthOfTextAtSize(pageText, 8), y: 28, size: 8, font: ctx.font, color: INVOICE_COLORS.muted })
}

export async function renderInvoicePdf(snap: InvoiceSnapshot, supabaseUrl?: string, serviceKey?: string): Promise<Uint8Array> {
  // Fetch logo from storage if credentials provided
  let logoImage: Uint8Array | null = null
  if (supabaseUrl && serviceKey) {
    const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
    try {
      const { data } = await supabase.storage.from('invoices').download('logo.png')
      if (data) logoImage = new Uint8Array(await data.arrayBuffer())
    } catch {}
  }
  const doc = await PDFDocument.create()
  doc.setTitle(`Invoice ${snap.invoice_number}`)
  doc.setAuthor(snap.business.name)
  doc.setCreator('OREMITECH Invoice System')
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const ctx: Ctx = { doc, page: doc.addPage([PAGE_W, PAGE_H]), font, bold, y: PAGE_H - M }

  const paid = snap.payment_status === 'paid'

  // ============================================================
  // HEADER — Navy band: Logo left, Company name + website, INVOICE (always) + number right
  // ============================================================
  const headerTop = PAGE_H - M
  const headerHeight = 80
  const headerBottom = headerTop - headerHeight

  // Navy header background
  ctx.page.drawRectangle({ x: 0, y: headerBottom, width: PAGE_W, height: headerHeight, color: INVOICE_COLORS.navy })

  // Left: Logo + Business name + website
  const logoSize = 44
  if (logoImage) {
    try {
      const logo = await doc.embedPng(logoImage)
      ctx.page.drawImage(logo, { x: M, y: headerTop - logoSize, width: logoSize, height: logoSize })
    } catch {
      drawLogo(ctx, M, headerTop - logoSize, logoSize)
    }
  } else {
    drawLogo(ctx, M, headerTop - logoSize, logoSize)
  }
  const brandX = M + logoSize + 10
  ctx.page.drawText(snap.business.name, { x: brandX, y: headerTop - 18, size: 18, font: bold, color: INVOICE_COLORS.white })
  ctx.page.drawText(snap.business.website, { x: brandX, y: headerTop - 36, size: 9, font, color: rgb(0x94 / 255, 0xa3 / 255, 0xb8 / 255) })

  // Right: INVOICE label + number (always INVOICE, never Proforma)
  const labelText = 'INVOICE'
  const labelSize = 28
  const labelWidth = bold.widthOfTextAtSize(labelText, labelSize)
  ctx.page.drawText(labelText, { x: PAGE_W - M - labelWidth, y: headerTop - 18, size: labelSize, font: bold, color: INVOICE_COLORS.white })
  ctx.page.drawText(snap.invoice_number, { x: PAGE_W - M - font.widthOfTextAtSize(snap.invoice_number, 10), y: headerTop - 44, size: 10, font, color: rgb(0x94 / 255, 0xa3 / 255, 0xb8 / 255) })

  ctx.y = headerBottom - 18

  // ============================================================
  // INVOICE DATE
  // ============================================================
  ctx.page.drawText(`Invoice date: ${formatDate(snap.issued_at)}`, { x: M, y: ctx.y, size: 10, font: bold, color: INVOICE_COLORS.text })
  ctx.y -= 22
  line(ctx, M, ctx.y + 4, PAGE_W - M, ctx.y + 4, INVOICE_COLORS.border, 1)
  ctx.y -= 14

  // ============================================================
  // SINGLE CUSTOMER BLOCK
  // ============================================================
  ctx.page.drawText('CUSTOMER', { x: M, y: ctx.y, size: 7.5, font: bold, color: INVOICE_COLORS.electric })
  ctx.y -= 14

  const customerName = snap.customer.name
    .toLowerCase()
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')

  ctx.page.drawText(customerName, { x: M, y: ctx.y, size: 10, font: bold, color: INVOICE_COLORS.text })
  ctx.y -= 14

  if (snap.customer.email) {
    ctx.page.drawText(snap.customer.email, { x: M, y: ctx.y, size: 9, font, color: INVOICE_COLORS.muted })
    ctx.y -= 13
  }
  if (snap.customer.phone) {
    const d = String(snap.customer.phone).replace(/\D/g, '')
    let formatted = snap.customer.phone
    if (/^254\d{9}$/.test(d)) formatted = `+254 ${d.slice(3, 6)} ${d.slice(6, 9)}`
    else if (/^0\d{9}$/.test(d)) formatted = `+254 ${d.slice(1, 4)} ${d.slice(4, 7)} ${d.slice(7)}`
    ctx.page.drawText(formatted, { x: M, y: ctx.y, size: 9, font, color: INVOICE_COLORS.muted })
    ctx.y -= 13
  }
  const address = snap.customer.delivery_address || snap.customer.billing_address || '—'
  ctx.page.drawText(address, { x: M, y: ctx.y, size: 9, font, color: INVOICE_COLORS.muted, maxWidth: CONTENT_W })
  ctx.y -= 22

  line(ctx, M, ctx.y + 4, PAGE_W - M, ctx.y + 4, INVOICE_COLORS.border, 1)
  ctx.y -= 14

  // ============================================================
  // ITEMS TABLE — Navy header
  // ============================================================
  const wProduct = 260
  const wQty = 50
  const wUnit = 95
  const wAmount = CONTENT_W - wProduct - wQty - wUnit
  const cols = [wProduct, wQty, wUnit, wAmount]

  const drawItemsHeader = () => {
    // Navy header row
    ctx.page.drawRectangle({ x: M, y: ctx.y - 6, width: CONTENT_W, height: 24, color: INVOICE_COLORS.navy })
    ctx.page.drawText('DESCRIPTION', { x: M + 8, y: ctx.y, size: 8.5, font: bold, color: INVOICE_COLORS.white })
    ctx.page.drawText('QTY', { x: M + wProduct + 8, y: ctx.y, size: 8.5, font: bold, color: INVOICE_COLORS.white })
    ctx.page.drawText('UNIT PRICE', { x: M + wProduct + wQty + 8, y: ctx.y, size: 8.5, font: bold, color: INVOICE_COLORS.white })
    ctx.page.drawText('AMOUNT', { x: M + wProduct + wQty + wUnit + 8, y: ctx.y, size: 8.5, font: bold, color: INVOICE_COLORS.white })
    ctx.y -= 26
    line(ctx, M, ctx.y + 2, PAGE_W - M, ctx.y + 2, INVOICE_COLORS.border, 1)
  }

  drawItemsHeader()
  ctx.onNewPage = drawItemsHeader

  snap.items.forEach((it, idx) => {
    const desc = [it.model, it.description].filter(Boolean).join(' · ')
    const productName = desc ? `${it.product_name} (${desc})` : it.product_name
    row(ctx, [
      { text: productName },
      { text: String(it.quantity), align: 'right' },
      { text: kes(it.unit_price), align: 'right' },
      { text: kes(it.line_total), align: 'right', bold: true },
    ], cols, idx % 2 === 1 ? INVOICE_COLORS.grey : undefined)
  })
  ctx.onNewPage = undefined
  ctx.y -= 10

  // Table bottom border
  line(ctx, M, ctx.y + 4, PAGE_W - M, ctx.y + 4, INVOICE_COLORS.border, 1.5)
  ctx.y -= 16

  // ============================================================
  // TOTALS — Right-aligned: Subtotal, Delivery, Grand Total
  // ============================================================
  const totalsX = PAGE_W - M - 260
  const totalRows: Array<{ label: string; value: string; strong: boolean; muted?: boolean }> = [
    { label: 'Subtotal', value: kes(snap.subtotal), strong: false },
    { label: 'Delivery', value: kes(snap.delivery_fee), strong: false },
    { label: 'Grand Total', value: kes(snap.total), strong: true },
  ]

  for (const { label, value, strong, muted } of totalRows) {
    ensure(ctx, 20)
    const labelSize = strong ? 11 : 9.5
    const valueSize = strong ? 11 : 9.5
    const labelColor = muted ? INVOICE_COLORS.muted : INVOICE_COLORS.text
    const valueColor = strong ? INVOICE_COLORS.electric : (muted ? INVOICE_COLORS.muted : INVOICE_COLORS.text)
    ctx.page.drawText(label, { x: totalsX, y: ctx.y, size: labelSize, font: strong ? bold : font, color: labelColor })
    const valueWidth = font.widthOfTextAtSize(value, valueSize)
    ctx.page.drawText(value, { x: PAGE_W - M - valueWidth, y: ctx.y, size: valueSize, font: strong ? bold : font, color: valueColor })
    ctx.y -= strong ? 26 : 20
    if (strong) {
      line(ctx, totalsX, ctx.y + 10, PAGE_W - M, ctx.y + 10, INVOICE_COLORS.electric, 2)
      ctx.y -= 4
    }
  }
  ctx.y -= 16

  // ============================================================
  // PAYMENT — Clear status, Amount paid, Balance due
  // ============================================================
  ensure(ctx, 70)
  ctx.page.drawText('PAYMENT', { x: M, y: ctx.y, size: 7.5, font: bold, color: INVOICE_COLORS.electric })
  ctx.y -= 14

  const methodLabel = paymentMethodLabel(snap.payment.method)
  const paymentStatusLabel = paid ? 'PAID' : 'PENDING'
  ctx.page.drawText(`Method: ${methodLabel} · Status: ${paymentStatusLabel}`, { x: M, y: ctx.y, size: 9, font, color: INVOICE_COLORS.text })
  ctx.y -= 16

  // Amount paid and Balance due
  const amountPaid = paid ? snap.amount_paid : 0
  const balanceDue = paid ? 0 : snap.total
  const labelX = M
  const valueX = M + 180
  ctx.page.drawText('Amount paid', { x: labelX, y: ctx.y, size: 9, font, color: INVOICE_COLORS.muted })
  ctx.page.drawText(kes(amountPaid), { x: valueX, y: ctx.y, size: 9, font: bold, color: INVOICE_COLORS.text })
  ctx.y -= 14
  ctx.page.drawText('Balance due', { x: labelX, y: ctx.y, size: 9, font, color: INVOICE_COLORS.muted })
  const balanceColor = balanceDue > 0 ? INVOICE_COLORS.amber : INVOICE_COLORS.success
  ctx.page.drawText(kes(balanceDue), { x: valueX, y: ctx.y, size: 9, font: bold, color: balanceColor })
  ctx.y -= 14

  if (paid && snap.payment.reference) {
    ctx.page.drawText(`Transaction reference: ${snap.payment.reference}`, { x: M, y: ctx.y, size: 8.5, font, color: INVOICE_COLORS.muted })
    ctx.y -= 14
  }

  // ============================================================
  // FOOTER on all pages
  // ============================================================
  const pages = doc.getPages()
  pages.forEach((p, i) => {
    const tempCtx: Ctx = { doc, page: p, font, bold, y: 0 }
    drawFooter(tempCtx, snap, i + 1, pages.length)
  })

  return await doc.save()
}

/** Server-authoritative invoice generation for an order. Idempotent per order. */
export async function generateInvoiceForOrder(service: any, siteUrl: string, order: any): Promise<any> {
  void siteUrl
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const { data: existing } = await service.from('invoices').select('*').eq('order_id', order.id).maybeSingle()
  if (existing) {
    if (existing.payment_status === 'paid') return existing
    const { data: payment } = await service.from('payment_records').select('status, provider, amount, reference, created_at').eq('order_id', order.id).order('created_at', { ascending: false }).limit(1).maybeSingle()
    if (payment?.status !== 'confirmed') return existing
    const snap: InvoiceSnapshot = {
      ...existing.snapshot,
      status: 'paid',
      payment_status: 'paid',
      amount_paid: Number(existing.total),
      balance: 0,
      payment: { ...(existing.snapshot?.payment || {}), status: 'confirmed', paid_at: payment.created_at || new Date().toISOString(), reference: payment.reference ?? existing.snapshot?.payment?.reference ?? null },
    }
    const pdf = await renderInvoicePdf(snap, supabaseUrl, serviceKey)
    const path = existing.pdf_path || `${existing.invoice_number}.pdf`
    await service.storage.from('invoices').upload(path, pdf, { contentType: 'application/pdf', upsert: true })
    const { data: updated } = await service.from('invoices').update({
      status: 'paid', payment_status: 'paid', amount_paid: Number(existing.total), balance: 0,
      payment_reference: snap.payment.reference ?? null, paid_at: snap.payment.paid_at, snapshot: snap, updated_at: new Date().toISOString(),
    }).eq('id', existing.id).select('*').maybeSingle()
    await service.from('invoice_audit').insert({ invoice_id: existing.id, action: 'marked_paid', actor: order.customer_id ?? null, detail: { order_id: order.id, invoice_number: existing.invoice_number } })
    return updated || existing
  }

  const [{ data: items }, { data: payment }, { data: businessRows }] = await Promise.all([
    service.from('order_items').select('product_name, quantity, unit_price, line_total').eq('order_id', order.id).order('id'),
    service.from('payment_records').select('status, provider, amount, reference, created_at').eq('order_id', order.id).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    service.from('business_settings').select('key, value'),
  ])
  const business: Record<string, string> = {}
  for (const r of businessRows ?? []) business[r.key] = r.value

  const paid = payment?.status === 'confirmed'
  const { data: num, error: numErr } = await service.rpc('allocate_invoice_number')
  if (numErr || !num) throw new Error(`Invoice number allocation failed: ${numErr?.message || 'no number returned'}`)
  const invoiceNumber = String(num)
  const snapshot = buildInvoiceSnapshot({ invoiceNumber, order, items: items ?? [], payment, business, paid })

  const pdf = await renderInvoicePdf(snapshot, supabaseUrl, serviceKey)
  const path = `${invoiceNumber}.pdf`
  const { error: upErr } = await service.storage.from('invoices').upload(path, pdf, { contentType: 'application/pdf', upsert: true })
  if (upErr) throw new Error(`PDF storage failed: ${upErr.message}`)

  const { data: inserted, error: insErr } = await service.from('invoices').insert({
    invoice_number: invoiceNumber,
    order_id: order.id,
    customer_id: order.customer_id ?? null,
    guest_name: order.guest_name,
    guest_email: order.guest_email ?? null,
    guest_phone: order.guest_phone,
    status: paid ? 'paid' : 'issued',
    payment_status: paid ? 'paid' : 'pending',
    currency: order.currency || 'KES',
    subtotal: snapshot.subtotal,
    discount: snapshot.discount,
    delivery_fee: snapshot.delivery_fee,
    tax: snapshot.tax,
    total: snapshot.total,
    amount_paid: snapshot.amount_paid,
    balance: snapshot.balance,
    payment_method: snapshot.payment.method || null,
    payment_reference: snapshot.payment.reference ?? null,
    paid_at: paid ? (payment?.created_at || new Date().toISOString()) : null,
    pdf_path: path,
    snapshot,
  }).select('*').maybeSingle()

  if (insErr || !inserted) {
    const { data: again } = await service.from('invoices').select('*').eq('order_id', order.id).maybeSingle()
    if (again) return again
    throw new Error(`Invoice insert failed: ${insErr?.message || 'unknown'}`)
  }
  await service.from('invoice_audit').insert({ invoice_id: inserted.id, action: paid ? 'generated_paid' : 'generated_pending', actor: order.customer_id ?? null, detail: { order_id: order.id, invoice_number: invoiceNumber } })
  return inserted
}