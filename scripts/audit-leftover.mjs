import pg from 'pg'
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()
const q = async (s) => (await c.query(s)).rows[0]
console.log('TEST/AUDIT orders:', JSON.stringify(await q(`select count(*)::int n from public.orders where order_number like 'TEST-%' or order_number like 'AUDIT-%'`)))
console.log('invoices:', JSON.stringify(await q(`select count(*)::int n from public.invoices`)))
console.log('email_outbox rows:', JSON.stringify(await q(`select count(*)::int n from public.email_outbox`)))
console.log('storage invoices objects:', JSON.stringify(await q(`select count(*)::int n from storage.objects where bucket_id='invoices'`)))
console.log('invoice_number_seq:', JSON.stringify(await q(`select last_value, is_called from public.invoice_number_seq`)))
await c.end()