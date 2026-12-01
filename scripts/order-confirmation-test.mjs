import pg from 'pg'
const URL = 'https://nhhghvtaithxtklaumbq.supabase.co'
const ANON = process.env.SUPABASE_ANON_KEY
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()
const orderNumber = 'TEST-CONF-' + Date.now()
let orderId
try {
  const o = await c.query(
    `insert into public.orders (order_number, guest_name, guest_phone, guest_email, delivery_location, payment_method, subtotal, total, status)
     values ($1,'Test Customer','254700000000','support@oremitech.co.ke','Test Location','mpesa_paybill',100,100,'pending') returning id`,
    [orderNumber],
  )
  orderId = o.rows[0].id
  await c.query(`insert into public.order_items (order_id, product_name, quantity, unit_price, line_total, fulfilment) values ($1,'Test Product',1,100,100,'owned')`, [orderId])

  const res = await fetch(`${URL}/functions/v1/send-order-confirmation`, {
    method: 'POST',
    headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ order_number: orderNumber, phone: '254700000000' }),
  })
  console.log('function status', res.status, JSON.stringify(await res.json()).slice(0, 200))

  const d = await c.query(`select status, sent_at from public.order_email_dispatches where order_id=$1`, [orderId])
  console.log('dispatch:', JSON.stringify(d.rows))
  console.log('ORDER CONFIRMATION TEST:', d.rows[0]?.status === 'sent' ? 'PASS' : 'FAIL')
} finally {
  if (orderId) {
    await c.query(`delete from public.order_email_dispatches where order_id=$1`, [orderId])
    await c.query(`delete from public.order_items where order_id=$1`, [orderId])
    await c.query(`delete from public.orders where id=$1`, [orderId])
    console.log('cleaned up')
  }
  await c.end()
}