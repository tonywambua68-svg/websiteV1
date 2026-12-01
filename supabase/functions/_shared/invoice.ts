// OREMITECH master invoice: snapshot builder + A4 PDF renderer (pdf-lib).
// One design for every customer/order. Server-authoritative data only.
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'https://esm.sh/pdf-lib@1.17.1'

export const INVOICE_COLORS = {
  navy: rgb(0x10 / 255, 0x1d / 255, 0x38 / 255),
  electric: rgb(0x16 / 255, 0x74 / 255, 0xe8 / 255),
  blue: rgb(0x39 / 255, 0x8c / 255, 0xff / 255),
  grey: rgb(0xf5 / 255, 0xf7 / 255, 0xfa / 255),
  border: rgb(0xe5 / 255, 0xee / 255, 0xee / 255),
  text: rgb(0x10 / 255, 0x1d / 255, 0x38 / 255),
  muted: rgb(0x58 / 255, 0x71 / 255, 0x6a / 255),
  white: rgb(1, 1, 1),
  green: rgb(0x0f / 255, 0x9d / 255, 0x58 / 255),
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
const M = 46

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

function text(ctx: Ctx, value: string, x: number, opts: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb>; maxWidth?: number; align?: 'left' | 'right' } = {}) {
  const size = opts.size ?? 10
  const font = opts.bold ? ctx.bold : ctx.font
  const color = opts.color ?? INVOICE_COLORS.text
  const maxWidth = opts.maxWidth ?? (PAGE_W - x - M)
  const words = String(value ?? '').split(/\s+/)
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    const test = line ? `${line} ${w}` : w
    if (font.widthOfTextAtSize(test, size) > maxWidth && line) { lines.push(line); line = w } else line = test
  }
  if (line) lines.push(line)
  for (const ln of lines) {
    ensure(ctx, size + 4)
    const width = font.widthOfTextAtSize(ln, size)
    const drawX = opts.align === 'right' ? x + maxWidth - width : x
    ctx.page.drawText(ln, { x: drawX, y: ctx.y, size, font, color })
    ctx.y -= size + 4
  }
}

function line(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, color = INVOICE_COLORS.border, thickness = 1) {
  ctx.page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, color, thickness })
}

function drawLogo(ctx: Ctx, x: number, y: number, size: number) {
  const s = size / 32
  ctx.page.drawSvgPath('M7 0 H25 A7 7 0 0 1 32 7 V25 A7 7 0 0 1 25 32 H7 A7 7 0 0 1 0 25 V7 A7 7 0 0 1 7 0 Z', { x, y, scale: s, color: INVOICE_COLORS.logoNavy })
  ctx.page.drawRectangle({ x: x + 10 * s, y: y + 10 * s, width: 4 * s, height: 12 * s, color: INVOICE_COLORS.logoBlue })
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
  const rowH = Math.max(22, maxLines * (size + 3) + 8)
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

export async function renderInvoicePdf(snap: InvoiceSnapshot, logoPng?: ArrayBuffer | null): Promise<Uint8Array> {
  void logoPng // logo is rendered as vectors for consistency; raster embedding optional
  const doc = await PDFDocument.create()
  doc.setTitle(`Invoice ${snap.invoice_number}`)
  doc.setAuthor(snap.business.name)
  doc.setCreator('OREMITECH Invoice System')
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const ctx: Ctx = { doc, page: doc.addPage([PAGE_W, PAGE_H]), font, bold, y: PAGE_H - M }

  // Header band
  ctx.page.drawRectangle({ x: 0, y: PAGE_H - 124, width: PAGE_W, height: 124, color: INVOICE_COLORS.navy })
  ctx.page.drawRectangle({ x: 0, y: PAGE_H - 128, width: PAGE_W, height: 4, color: INVOICE_COLORS.electric })
  drawLogo(ctx, M, PAGE_H - 100, 58)
  const brandX = M + 74
  ctx.page.drawText(snap.business.name, { x: brandX, y: PAGE_H - 60, size: 21, font: bold, color: INVOICE_COLORS.white })
  ctx.page.drawText('TECHNOLOGY SOLUTIONS', { x: brandX, y: PAGE_H - 76, size: 7.5, font: bold, color: INVOICE_COLORS.logoCyan })
  ctx.page.drawText(snap.business.website, { x: brandX, y: PAGE_H - 92, size: 9, font, color: rgb(0.62, 0.68, 0.76) })
  ctx.page.drawText('INVOICE', { x: PAGE_W - M - bold.widthOfTextAtSize('INVOICE', 22), y: PAGE_H - 60, size: 22, font: bold, color: INVOICE_COLORS.white })
  ctx.page.drawText(snap.invoice_number, { x: PAGE_W - M - font.widthOfTextAtSize(snap.invoice_number, 10.5), y: PAGE_H - 80, size: 10.5, font: bold, color: rgb(0.62, 0.68, 0.76) })
  ctx.y = PAGE_H - 158

  // Status badge
  const paid = snap.payment_status === 'paid'
  const badgeText = paid ? 'PAID' : 'PENDING'
  const badgeColor = paid ? INVOICE_COLORS.green : INVOICE_COLORS.amber
  const bw = bold.widthOfTextAtSize(badgeText, 10) + 20
  ctx.page.drawRectangle({ x: PAGE_W - M - bw, y: ctx.y - 6, width: bw, height: 20, color: badgeColor })
  ctx.page.drawText(badgeText, { x: PAGE_W - M - bw + 10, y: ctx.y, size: 10, font: bold, color: INVOICE_COLORS.white })

  // Meta
  text(ctx, `Order reference: ${snap.order_number}`, M, { size: 10, bold: true, maxWidth: 320 })
  text(ctx, `Invoice date: ${formatDate(snap.issued_at)}`, M, { size: 9, color: INVOICE_COLORS.muted, maxWidth: 320 })
  if (snap.payment.paid_at) text(ctx, `Payment date: ${formatDate(snap.payment.paid_at)}`, M, { size: 9, color: INVOICE_COLORS.muted, maxWidth: 320 })
  ctx.y -= 6

  // Customer / delivery (two independent columns)
  const colW = (PAGE_W - 2 * M) / 2
  const colTop = ctx.y
  const drawColumn = (x: number, title: string, lines: string[]): number => {
    ctx.page.drawText(title, { x, y: colTop, size: 8.5, font: bold, color: INVOICE_COLORS.electric })
    let y = colTop - 14
    for (const l of lines) {
      const words = l.split(/\s+/); let ln = ''; const out: string[] = []
      for (const w of words) { const t = ln ? `${ln} ${w}` : w; if (font.widthOfTextAtSize(t, 9) > colW - 12 && ln) { out.push(ln); ln = w } else ln = t }
      if (ln) out.push(ln)
      for (const x2 of out) { ctx.page.drawText(x2, { x, y, size: 9, font, color: INVOICE_COLORS.text }); y -= 13 }
    }
    return y
  }
  const yLeft = drawColumn(M, 'BILL TO', [snap.customer.name, snap.customer.email || '', snap.customer.phone, snap.customer.billing_address || ''].filter(Boolean) as string[])
  const yRight = drawColumn(M + colW, 'DELIVER TO', [snap.customer.name, snap.customer.delivery_address || ''].filter(Boolean) as string[])
  ctx.y = Math.min(yLeft, yRight) - 10
  line(ctx, M, ctx.y, PAGE_W - M, ctx.y)
  ctx.y -= 16

  // Items table (header repeats on each new page)
  const wProduct = 250, wQty = 55, wUnit = 90, wAmount = PAGE_W - 2 * M - wProduct - wQty - wUnit
  const cols = [wProduct, wQty, wUnit, wAmount]
  const drawItemsHeader = () => row(ctx, [
    { text: 'PRODUCT', bold: true, color: INVOICE_COLORS.muted },
    { text: 'QTY', align: 'right', bold: true, color: INVOICE_COLORS.muted },
    { text: 'UNIT PRICE', align: 'right', bold: true, color: INVOICE_COLORS.muted },
    { text: 'AMOUNT', align: 'right', bold: true, color: INVOICE_COLORS.muted },
  ], cols, INVOICE_COLORS.grey)
  drawItemsHeader()
  ctx.onNewPage = drawItemsHeader
  snap.items.forEach((it, idx) => {
    const desc = [it.model, it.description].filter(Boolean).join(' · ')
    row(ctx, [
      { text: desc ? `${it.product_name} (${desc})` : it.product_name },
      { text: String(it.quantity), align: 'right' },
      { text: kes(it.unit_price), align: 'right' },
      { text: kes(it.line_total), align: 'right', bold: true },
    ], cols, idx % 2 === 1 ? INVOICE_COLORS.grey : undefined)
  })
  ctx.onNewPage = undefined
  ctx.y -= 10

  // Totals
  const totalsX = PAGE_W - M - 260
  const totalRows: Array<[string, string, boolean]> = [
    ['Subtotal', kes(snap.subtotal), false],
    ...(snap.discount ? [['Discount', `-${kes(snap.discount)}`, false] as [string, string, boolean]] : []),
    ['Delivery', kes(snap.delivery_fee), false],
    ...(snap.tax ? [['Tax', kes(snap.tax), false] as [string, string, boolean]] : []),
    ['Grand total', kes(snap.total), true],
    ...(paid ? [['Amount paid', kes(snap.amount_paid), false] as [string, string, boolean]] : []),
    ...(paid && snap.balance > 0 ? [['Balance due', kes(snap.balance), false] as [string, string, boolean]] : []),
  ]
  for (const [label, value, strong] of totalRows) {
    ensure(ctx, 18)
    ctx.page.drawText(label, { x: totalsX, y: ctx.y, size: strong ? 11 : 9.5, font: strong ? bold : font, color: INVOICE_COLORS.text })
    ctx.page.drawText(value, { x: PAGE_W - M - font.widthOfTextAtSize(value, strong ? 11 : 9.5), y: ctx.y, size: strong ? 11 : 9.5, font: strong ? bold : font, color: strong ? INVOICE_COLORS.electric : INVOICE_COLORS.text })
    ctx.y -= strong ? 22 : 17
    if (strong) line(ctx, totalsX, ctx.y + 8, PAGE_W - M, ctx.y + 8, INVOICE_COLORS.border, 1.5)
  }
  ctx.y -= 8

  // Payment info
  ensure(ctx, 70)
  text(ctx, 'PAYMENT INFORMATION', M, { size: 8.5, bold: true, color: INVOICE_COLORS.electric })
  const methodLabel = paymentMethodLabel(snap.payment.method)
  text(ctx, `Method: ${methodLabel}    Status: ${paid ? 'Paid and confirmed' : 'Pending'}`, M, { size: 9, maxWidth: PAGE_W - 2 * M })
  if (snap.payment.reference) text(ctx, `Transaction reference: ${snap.payment.reference}`, M, { size: 9, color: INVOICE_COLORS.muted, maxWidth: PAGE_W - 2 * M })
  if (snap.business.tax_pin) text(ctx, `Tax PIN: ${snap.business.tax_pin}`, M, { size: 9, color: INVOICE_COLORS.muted, maxWidth: PAGE_W - 2 * M })
  ctx.y -= 10

  // Footer on every page
  const pages = doc.getPages()
  pages.forEach((p, i) => {
    p.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: 64, color: INVOICE_COLORS.grey })
    p.drawLine({ start: { x: M, y: 64 }, end: { x: PAGE_W - M, y: 64 }, color: INVOICE_COLORS.border, thickness: 1 })
    p.drawText(`${snap.business.name} · ${snap.business.website}`, { x: M, y: 48, size: 8, font: bold, color: INVOICE_COLORS.navy })
    const contact = [snap.business.email, snap.business.phone].filter(Boolean).join('  ·  ')
    if (contact) p.drawText(contact, { x: M, y: 36, size: 8, font, color: INVOICE_COLORS.muted })
    p.drawText(`Page ${i + 1} of ${pages.length}`, { x: PAGE_W - M - font.widthOfTextAtSize(`Page ${i + 1} of ${pages.length}`, 8), y: 48, size: 8, font, color: INVOICE_COLORS.muted })
    p.drawText('Computer-generated invoice. Tax details shown only when verified and configured.', { x: M, y: 20, size: 7, font, color: INVOICE_COLORS.muted })
  })

  return await doc.save()
}

/** Server-authoritative invoice generation for an order. Idempotent per order. */
export async function generateInvoiceForOrder(service: any, siteUrl: string, order: any): Promise<any> {
  void siteUrl // reserved for future absolute-URL needs; logo is vector-rendered
  const { data: existing } = await service.from('invoices').select('*').eq('order_id', order.id).maybeSingle()
  if (existing) {
    // Immutable once paid; a pending invoice may be finalized to PAID on verified payment.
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
    const pdf = await renderInvoicePdf(snap)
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

  const pdf = await renderInvoicePdf(snapshot)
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