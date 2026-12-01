import pg from 'pg'

const URL = process.env.SUPABASE_URL
const ANON = process.env.SUPABASE_ANON_KEY
const RESEND = process.env.RESEND_API_KEY
const TO = 'oremitechsolutions@gmail.com'

const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()

const orderNumber = 'TEST-TMPL-' + Date.now()
let orderId
let outboxId
try {
  const o = await c.query(
    `insert into public.orders (order_number, guest_name, guest_phone, guest_email, delivery_location, payment_method, subtotal, delivery_fee, total, status)
     values ($1,'Test Customer (Automated)',${'254700000000'},$2,' Nairobi CBD, Kenyatta Ave','mpesa_paybill',98000,500,98500,'pending') returning id`,
    [orderNumber, TO],
  )
  orderId = o.rows[0].id
  await c.query(
    `insert into public.order_items (order_id, product_name, quantity, unit_price, line_total, fulfilment) values
       ($1,'HP EliteBook 840 G8 (Test)',1,80000,80000,'owned'),
       ($2,'Dell 24" Monitor (Test)',2,9000,18000,'owned')`,
    [orderId, orderId],
  )

  const res = await fetch(`${URL}/functions/v1/send-order-confirmation`, {
    method: 'POST',
    headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ order_number: orderNumber, phone: '254700000000' }),
  })
  const body = await res.json()
  console.log('function status', res.status, JSON.stringify(body))

  const ob = await c.query(`select id, status, provider_message_id, last_error from public.email_outbox where idempotency_key=$1`, [`order_confirmation/${orderId}`])
  outboxId = ob.rows[0]?.id
  console.log('outbox:', JSON.stringify(ob.rows[0]))

  const msgId = body.id || ob.rows[0]?.provider_message_id
  if (msgId && RESEND) {
    const r = await fetch(`https://api.resend.com/emails/${msgId}`, { headers: { Authorization: `Bearer ${RESEND}` } })
    const info = await r.json().catch(() => ({}))
    console.log('resend status', r.status, JSON.stringify(info).slice(0, 400))
  } else {
    console.log('no provider id or RESEND_API_KEY missing; skipping resend lookup')
  }

  // Duplicate guard: second call must not send again.
  const res2 = await fetch(`${URL}/functions/v1/send-order-confirmation`, {
    method: 'POST',
    headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ order_number: orderNumber, phone: '254700000000' }),
  })
  console.log('second call', res2.status, JSON.stringify(await res2.json()))

  const cnt = await c.query(`select count(*)::int as n from public.email_outbox where idempotency_key=$1`, [`order_confirmation/${orderId}`])
  console.log('outbox rows for order (expect 1):', cnt.rows[0].n)

  const ok = ob.rows[0]?.status === 'sent' && cnt.rows[0].n === 1
  console.log('TEMPLATE ORDER TEST:', ok ? 'PASS' : 'FAIL')
} finally {
  if (orderId) {
    await c.query(`delete from public.email_outbox where idempotency_key=$1`, [`order_confirmation/${orderId}`])
    await c.query(`delete from public.order_email_dispatches where order_id=$1`, [orderId])
    await c.query(`delete from public.order_items where order_id=$1`, [orderId])
    await c.query(`delete from public.orders where id=$1`, [orderId])
    console.log('cleaned up test order', orderNumber)
  }
  await c.end()
}