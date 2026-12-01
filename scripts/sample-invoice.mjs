import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const src = fs.readFileSync('supabase/functions/_shared/invoice.ts', 'utf8')
  .replace("from 'https://esm.sh/pdf-lib@1.17.1'", "from 'pdf-lib'")
const shim = path.resolve('scripts/_invoice_shim.ts')
fs.writeFileSync(shim, src)

const mod = await import(pathToFileURL(shim).href + `?t=${Date.now()}`)
const { renderInvoicePdf } = mod

const snap = {
  invoice_number: 'INV-2026-000123',
  issued_at: new Date().toISOString(),
  order_number: 'ORD-2026-000456',
  status: 'paid',
  payment_status: 'paid',
  currency: 'KES',
  business: {
    name: 'OREMITECH SOLUTIONS',
    website: 'https://oremitech.co.ke',
    email: 'oremitechsolutions@gmail.com',
    phone: '0143198930',
    location: 'Nairobi, Kenya',
    tax_pin: 'P051234567X',
  },
  customer: {
    name: 'Jane A. Wambui',
    email: 'jane.wambui@example.com',
    phone: '0712345678',
    billing_address: 'P.O. Box 12345-00100, Nairobi',
    delivery_address: 'Apartment 14B, Acacia Heights, Waiyaki Way, Westlands, Nairobi, 00100',
  },
  items: [
    { product_name: 'MacBook Pro 14-inch M3 Pro 18GB/512GB Space Black', model: 'MRW13', description: 'Space Black', quantity: 1, unit_price: 289999, line_total: 289999 },
    { product_name: 'Dell UltraSharp 27 4K USB-C Hub Monitor', model: 'U2723QE', description: '27-inch 4K', quantity: 2, unit_price: 54999, line_total: 109998 },
    { product_name: 'Logitech MX Master 3S Wireless Mouse', model: null, description: 'Graphite', quantity: 3, unit_price: 8999, line_total: 26997 },
    { product_name: 'Anker 737 Power Bank 24000mAh 140W', model: 'A1289', description: null, quantity: 1, unit_price: 12999, line_total: 12999 },
  ],
  subtotal: 439993,
  discount: 10000,
  delivery_fee: 500,
  tax: 0,
  total: 430493,
  amount_paid: 430493,
  balance: 0,
  payment: { method: 'mpesa_paybill', reference: 'TCH9A8B7C6D', status: 'confirmed', paid_at: new Date().toISOString() },
}

const pdf = await renderInvoicePdf(snap)
const out = path.resolve('sample-invoice.pdf')
fs.writeFileSync(out, pdf)
fs.unlinkSync(shim)
console.log('wrote', out, 'bytes', pdf.length, 'header', Buffer.from(pdf.slice(0, 5)).toString())