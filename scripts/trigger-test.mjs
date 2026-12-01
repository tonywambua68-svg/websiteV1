import pg from 'pg'
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()
const orderNumber = 'TEST-TRIGGER-' + Date.now()
let orderId
try {
  const o = await c.query(
    `insert into public.orders (order_number, guest_name, guest_phone, guest_email, delivery_location, subtotal, total, status)
     values ($1,'Test Customer','254700000000','oremitech.test@example.com','Test Location',100,100,'pending') returning id`,
    [orderNumber],
  )
  orderId = o.rows[0].id
  await c.query(
    `insert into public.payment_records (order_id, provider, status, amount, reference) values ($1,'mpesa_daraja','pending',100,'TESTREF')`,
    [orderId],
  )
  await c.query(`update public.payment_records set status='confirmed' where order_id=$1`, [orderId])
  const pay = await c.query(`select status, template from public.email_outbox where meta->>'order_id'=$1 order by created_at`, [orderId])
  console.log('after payment confirm, outbox:', JSON.stringify(pay.rows))

  await c.query(`update public.orders set status='confirmed' where id=$1`, [orderId])
  const st = await c.query(`select status, template from public.email_outbox where meta->>'order_id'=$1 order by created_at`, [orderId])
  console.log('after status change, outbox:', JSON.stringify(st.rows))

  const ok = pay.rows.some((r) => r.template === 'payment_confirmation') && st.rows.some((r) => r.template === 'order_status')
  console.log('TRIGGER TEST:', ok ? 'PASS' : 'FAIL')
} finally {
  if (orderId) {
    await c.query(`delete from public.email_outbox where meta->>'order_id'=$1`, [orderId])
    await c.query(`delete from public.payment_records where order_id=$1`, [orderId])
    await c.query(`delete from public.orders where id=$1`, [orderId])
    console.log('cleaned up test data')
  }
  await c.end()
}