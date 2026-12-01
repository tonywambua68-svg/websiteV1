import pg from 'pg'

const URL = 'https://nhhghvtaithxtklaumbq.supabase.co'
const ANON = process.env.SUPABASE_ANON_KEY
const TO = 'oremitechsolutions@gmail.com'
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()

const orderNumber = 'TEST-INV-' + Date.now()
let orderId
const call = async (body) => {
  const r = await fetch(`${URL}/functions/v1/generate-invoice`, {
    method: 'POST',
    headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  return { status: r.status, body: await r.json() }
}

try {
  const o = await c.query(
    `insert into public.orders (order_number, guest_name, guest_phone, guest_email, delivery_location, payment_method, subtotal, delivery_fee, total, status, currency)
     values ($1,'Test Invoice Customer','254700000000',$2,'Nairobi CBD','mpesa_paybill',98000,500,98500,'pending','KES') returning id`,
    [orderNumber, TO],
  )
  orderId = o.rows[0].id
  await c.query(
    `insert into public.order_items (order_id, product_name, quantity, unit_price, line_total, fulfilment) values
       ($1,'HP EliteBook 840 G8 (Test)',1,80000,80000,'owned'),
       ($2,'Dell 24" Monitor (Test)',2,9000,18000,'owned')`,
    [orderId, orderId],
  )

  const r1 = await call({ order_number: orderNumber, phone: '254700000000' })
  if (r1.status !== 200) console.log('RAW ERROR:', JSON.stringify(r1.body))
  console.log('pending generate:', r1.status, JSON.stringify({ number: r1.body.invoice?.invoice_number, status: r1.body.invoice?.payment_status, total: r1.body.invoice?.total, has_url: !!r1.body.download_url }))
  const inv1 = r1.body.invoice

  if (r1.body.download_url) {
    const pdf = await fetch(r1.body.download_url)
    const buf = new Uint8Array(await pdf.arrayBuffer())
    const head = String.fromCharCode(...buf.slice(0, 5))
    console.log('pdf fetch:', pdf.status, 'header=', head, 'bytes=', buf.length, 'content-type=', pdf.headers.get('content-type'))
  }

  // Confirm payment
  await c.query(`insert into public.payment_records (order_id, provider, status, amount, currency, reference) values ($1,'mpesa_daraja','confirmed',$2,'KES','TESTREF123')`, [orderId, 98500])

  const r2 = await call({ order_number: orderNumber, phone: '254700000000' })
  console.log('paid generate:', r2.status, JSON.stringify({ number: r2.body.invoice?.invoice_number, status: r2.body.invoice?.payment_status, paid_at: !!r2.body.invoice?.paid_at, balance: r2.body.invoice?.balance }))

  const r3 = await call({ order_number: orderNumber, phone: '254700000000' })
  console.log('immutable re-generate:', r3.status, JSON.stringify({ number: r3.body.invoice?.invoice_number, status: r3.body.invoice?.payment_status }))

  const cnt = await c.query(`select count(*)::int n, count(distinct invoice_number)::int dn from public.invoices where order_id=$1`, [orderId])
  const audit = await c.query(`select action from public.invoice_audit where invoice_id=(select id from public.invoices where order_id=$1)`, [orderId])
  console.log('invoice rows (expect 1/1):', JSON.stringify(cnt.rows[0]), 'audit:', audit.rows.map(x => x.action).join(','))

  const ok = r1.body.invoice?.payment_status === 'pending' && r2.body.invoice?.payment_status === 'paid' && r2.body.invoice?.invoice_number === inv1.invoice_number && cnt.rows[0].n === 1 && cnt.rows[0].dn === 1
  console.log('INVOICE TEST:', ok ? 'PASS' : 'FAIL')
} finally {
  if (orderId) {
    const inv = await c.query(`select id, pdf_path from public.invoices where order_id=$1`, [orderId])
    for (const row of inv.rows) { await c.query(`delete from public.invoice_audit where invoice_id=$1`, [row.id]); if (row.pdf_path) await c.query(`delete from storage.objects where bucket_id='invoices' and name=$1`, [row.pdf_path]) }
    await c.query(`delete from public.invoices where order_id=$1`, [orderId])
    await c.query(`delete from public.payment_records where order_id=$1`, [orderId])
    await c.query(`delete from public.order_items where order_id=$1`, [orderId])
    await c.query(`delete from public.orders where id=$1`, [orderId])
    console.log('cleaned up', orderNumber)
  }
  await c.end()
}