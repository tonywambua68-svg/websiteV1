import pg from 'pg'
const URL = 'https://nhhghvtaithxtklaumbq.supabase.co'
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()
const inv = await c.query(`select i.id, i.pdf_path, o.id oid from public.invoices i join public.orders o on o.id=i.order_id where o.order_number like 'TEST-INV-%'`)
for (const row of inv.rows) {
  if (row.pdf_path) {
    const del = await fetch(`${URL}/storage/v1/object/invoices/${encodeURIComponent(row.pdf_path)}`, { method: 'DELETE', headers: { Authorization: `Bearer ${SERVICE}`, apikey: SERVICE } })
    console.log('storage delete', row.pdf_path, del.status)
  }
  await c.query(`delete from public.invoice_audit where invoice_id=$1`, [row.id])
  await c.query(`delete from public.invoices where id=$1`, [row.id])
  await c.query(`delete from public.payment_records where order_id=$1`, [row.oid])
  await c.query(`delete from public.order_items where order_id=$1`, [row.oid])
  await c.query(`delete from public.orders where id=$1`, [row.oid])
}
await c.query(`delete from public.invoices where order_id in (select id from public.orders where order_number like 'TEST-INV-%')`)
console.log('remaining test orders:', (await c.query(`select count(*)::int n from public.orders where order_number like 'TEST-INV-%'`)).rows[0].n)
await c.end()