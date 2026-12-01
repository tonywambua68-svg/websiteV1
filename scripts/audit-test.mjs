import pg from 'pg'
const URL = 'https://nhhghvtaithxtklaumbq.supabase.co'
const ANON = process.env.SUPABASE_ANON_KEY
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY
const TO = 'oremitechsolutions@gmail.com'
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()

const call = async (body, headers = {}) => {
  const r = await fetch(`${URL}/functions/v1/generate-invoice`, {
    method: 'POST',
    headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })
  return { status: r.status, body: await r.json().catch(() => ({})) }
}

const mkOrder = async (num, phone, email, subtotal, fee, total) => {
  const o = await c.query(`insert into public.orders (order_number, guest_name, guest_phone, guest_email, delivery_location, payment_method, subtotal, discount, delivery_fee, total, status, currency) values ($1,'Audit Customer',$2,$3,'Nairobi','mpesa_paybill',$4,0,$5,$6,'pending','KES') returning id`, [num, phone, email, subtotal, fee, total])
  const id = o.rows[0].id
  await c.query(`insert into public.order_items (order_id, product_name, quantity, unit_price, line_total, fulfilment) values ($1,'Audit Product A',2,10000,20000,'owned'),($2,'Audit Product B',1,5000,5000,'owned')`, [id, id])
  return id
}

const cleanup = async (ids) => {
  for (const id of ids) {
    const inv = await c.query(`select id, pdf_path from public.invoices where order_id=$1`, [id])
    for (const row of inv.rows) {
      if (row.pdf_path) await fetch(`${URL}/storage/v1/object/invoices/${encodeURIComponent(row.pdf_path)}`, { method: 'DELETE', headers: { Authorization: `Bearer ${SERVICE}`, apikey: SERVICE } })
      await c.query(`delete from public.invoice_audit where invoice_id=$1`, [row.id])
      await c.query(`delete from public.invoices where id=$1`, [row.id])
    }
    await c.query(`delete from public.order_email_dispatches where order_id=$1`, [id])
    await c.query(`delete from public.email_outbox where meta->>'order_id'=$1`, [id])
    await c.query(`delete from public.payment_records where order_id=$1`, [id])
    await c.query(`delete from public.order_items where order_id=$1`, [id])
    await c.query(`delete from public.orders where id=$1`, [id])
  }
}

const ids = []
try {
  const A = 'AUDIT-A-' + Date.now()
  const B = 'AUDIT-B-' + Date.now()
  const aId = await mkOrder(A, '254700000001', TO, 25000, 300, 25300)
  const bId = await mkOrder(B, '254700000002', TO, 25000, 300, 25300)
  ids.push(aId, bId)

  // Pending invoice for A
  const r1 = await call({ order_number: A, phone: '254700000001' })
  const inv = r1.body.invoice
  console.log('A pending:', r1.status, JSON.stringify({ number: inv?.invoice_number, status: inv?.payment_status, subtotal: inv?.subtotal, total: inv?.total, amount_paid: inv?.amount_paid, balance: inv?.balance }))
  console.log('number format ok (INV-YYYY-######)?', /^INV-\d{4}-\d{6}$/.test(inv?.invoice_number || ''))

  // PDF checks
  if (r1.body.download_url) {
    const p = await fetch(r1.body.download_url)
    const buf = new Uint8Array(await p.arrayBuffer())
    const txt = new TextDecoder('latin1').decode(buf)
    const box = txt.match(/\/MediaBox\s*\[([^\]]+)\]/)
    console.log('pdf:', p.status, 'header=', String.fromCharCode(...buf.slice(0, 5)), 'bytes=', buf.length, 'MediaBox=', box ? box[1].trim() : 'n/a', 'pages~', (txt.match(/\/Type\s*\/Page[^s]/g) || []).length)
  }

  // Confirm payment for A with reference
  await c.query(`insert into public.payment_records (order_id, provider, status, amount, currency, reference) values ($1,'mpesa_daraja','confirmed',25300,'KES','AUDITREF-777')`, [aId])
  const r2 = await call({ order_number: A, phone: '254700000001' })
  console.log('A paid:', r2.status, JSON.stringify({ number: r2.body.invoice?.invoice_number, status: r2.body.invoice?.payment_status, amount_paid: r2.body.invoice?.amount_paid, balance: r2.body.invoice?.balance, ref: r2.body.invoice?.payment_reference, paid_at: !!r2.body.invoice?.paid_at }))

  // Immutability: change order total AFTER paid, re-generate
  await c.query(`update public.orders set total=99999, subtotal=99999 where id=$1`, [aId])
  const r3 = await call({ order_number: A, phone: '254700000001' })
  console.log('A after order change (immutable):', r3.status, JSON.stringify({ number: r3.body.invoice?.invoice_number, total: r3.body.invoice?.total, status: r3.body.invoice?.payment_status }))

  // Cross-access: B invoice with A's phone, wrong phone, and order_id without JWT
  const x1 = await call({ order_number: B, phone: '254700000001' })
  const x2 = await call({ order_number: B, phone: '000000000000' })
  const x3 = await call({ order_id: bId })
  console.log('cross-access B/A-phone:', x1.status, '| B/wrong-phone:', x2.status, '| B/order_id no-JWT:', x3.status)

  // Uniqueness
  const u = await c.query(`select count(*)::int n, count(distinct invoice_number)::int dn from public.invoices where order_id in ($1,$2)`, [aId, bId])
  console.log('uniqueness (n/dn):', JSON.stringify(u.rows[0]))

  const ok = inv?.payment_status === 'pending' && r2.body.invoice?.payment_status === 'paid' && r2.body.invoice?.payment_reference === 'AUDITREF-777' && r3.body.invoice?.total === 25300 && x1.status === 404 && x2.status === 404 && x3.status === 404
  console.log('AUDIT CALC/SEC TEST:', ok ? 'PASS' : 'FAIL')
} finally {
  await cleanup(ids)
  console.log('cleaned up audit test rows')
  await c.end()
}