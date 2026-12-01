import pg from 'pg'
const URL = 'https://nhhghvtaithxtklaumbq.supabase.co'
const ANON = process.env.SUPABASE_ANON_KEY
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()
const orderNumber = 'TEST-PIPE-' + Date.now()
let orderId
try {
  const o = await c.query(
    `insert into public.orders (order_number, guest_name, guest_phone, guest_email, delivery_location, subtotal, total, status)
     values ($1,'Test Customer','254700000000','support@oremitech.co.ke','Test Location',100,100,'pending') returning id`,
    [orderNumber],
  )
  orderId = o.rows[0].id
  await c.query(`insert into public.payment_records (order_id, provider, status, amount, reference) values ($1,'mpesa_daraja','pending',100,'TESTREF')`, [orderId])
  await c.query(`update public.payment_records set status='confirmed' where order_id=$1`, [orderId])
  await c.query(`update public.orders set status='confirmed' where id=$1`, [orderId])

  const queued = await c.query(`select template from public.email_outbox where meta->>'order_id'=$1 order by created_at`, [orderId])
  console.log('queued:', JSON.stringify(queued.rows.map((r) => r.template)))

  const res = await fetch(`${URL}/functions/v1/process-email-outbox`, {
    method: 'POST',
    headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, 'Content-Type': 'application/json' },
    body: '{}',
  })
  console.log('processor status', res.status, JSON.stringify(await res.json()).slice(0, 200))

  const sent = await c.query(`select template, status, provider_message_id, last_error from public.email_outbox where meta->>'order_id'=$1 order by created_at`, [orderId])
  console.log('after process:', JSON.stringify(sent.rows))
  const ok = sent.rows.every((r) => r.status === 'sent')
  console.log('PIPELINE TEST:', ok ? 'PASS' : 'FAIL')
} finally {
  if (orderId) {
    await c.query(`delete from public.email_outbox where meta->>'order_id'=$1`, [orderId])
    await c.query(`delete from public.payment_records where order_id=$1`, [orderId])
    await c.query(`delete from public.orders where id=$1`, [orderId])
    console.log('cleaned up')
  }
  await c.end()
}