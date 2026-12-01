import pg from 'pg'
const URL = 'https://nhhghvtaithxtklaumbq.supabase.co'
const ANON = process.env.SUPABASE_ANON_KEY
const TO = 'oremitechsolutions@gmail.com'
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()
const orderNumber = 'TEST-INVEML-' + Date.now()
let orderId
const runOutbox = async () => {
  const r = await fetch(`${URL}/functions/v1/process-email-outbox`, { method: 'POST', headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, 'Content-Type': 'application/json' }, body: '{}' })
  return { status: r.status, body: await r.json() }
}
try {
  const o = await c.query(`insert into public.orders (order_number, guest_name, guest_phone, guest_email, delivery_location, payment_method, subtotal, delivery_fee, total, status, currency) values ($1,'Test Email Customer','254700000000',$2,'Nairobi','mpesa_paybill',50000,300,50300,'confirmed','KES') returning id`, [orderNumber, TO])
  orderId = o.rows[0].id
  await c.query(`insert into public.order_items (order_id, product_name, quantity, unit_price, line_total, fulfilment) values ($1,'Lenovo ThinkPad (Test)',1,50000,50000,'owned')`, [orderId])
  await c.query(`insert into public.payment_records (order_id, provider, status, amount, currency, reference) values ($1,'mpesa_daraja','confirmed',50300,'KES','INVEMLREF')`, [orderId])

  const r1 = await runOutbox()
  console.log('outbox run 1:', r1.status, JSON.stringify(r1.body))
  const inv = await c.query(`select invoice_number, payment_status, amount_paid, balance from public.invoices where order_id=$1`, [orderId])
  const em = await c.query(`select template, status, provider_message_id, last_error from public.email_outbox where meta->>'order_id'=$1`, [orderId])
  console.log('invoice:', JSON.stringify(inv.rows[0]))
  console.log('emails:', JSON.stringify(em.rows))

  const r2 = await runOutbox()
  console.log('outbox run 2 (duplicate):', r2.status, JSON.stringify(r2.body))
  const cnt = await c.query(`select count(*)::int n from public.invoices where order_id=$1`, [orderId])
  console.log('invoice count after duplicate (expect 1):', cnt.rows[0].n)

  const ok = inv.rows[0]?.payment_status === 'paid' && cnt.rows[0].n === 1 && em.rows.some(e => e.template === 'payment_confirmation' && e.status === 'sent')
  console.log('INVOICE EMAIL TEST:', ok ? 'PASS' : 'FAIL')
} finally {
  if (orderId) {
    const inv = await c.query(`select id, pdf_path from public.invoices where order_id=$1`, [orderId])
    const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY
    for (const row of inv.rows) { if (row.pdf_path) await fetch(`${URL}/storage/v1/object/invoices/${encodeURIComponent(row.pdf_path)}`, { method: 'DELETE', headers: { Authorization: `Bearer ${SERVICE}`, apikey: SERVICE } }); await c.query(`delete from public.invoice_audit where invoice_id=$1`, [row.id]) }
    await c.query(`delete from public.invoices where order_id=$1`, [orderId])
    await c.query(`delete from public.email_outbox where meta->>'order_id'=$1`, [orderId])
    await c.query(`delete from public.order_email_dispatches where order_id=$1`, [orderId])
    await c.query(`delete from public.payment_records where order_id=$1`, [orderId])
    await c.query(`delete from public.order_items where order_id=$1`, [orderId])
    await c.query(`delete from public.orders where id=$1`, [orderId])
    console.log('cleaned up', orderNumber)
  }
  await c.end()
}