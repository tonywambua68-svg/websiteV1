import pg from 'pg'
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()
const cols = await c.query(`select column_name from information_schema.columns where table_schema='public' and table_name='payment_settings' order by ordinal_position`)
console.log('payment_settings cols:', cols.rows.map(r => r.column_name).join(','))
const row = await c.query(`select * from public.payment_settings limit 1`)
console.log('payment_settings row:', JSON.stringify(row.rows[0]))
const fn = await c.query(`select p.proname, pg_get_functiondef(p.oid) def from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='place_order'`)
for (const r of fn.rows) { console.log('\n## place_order'); console.log(r.def) }
const dcols = await c.query(`select column_name from information_schema.columns where table_schema='public' and table_name='delivery_settings' order by ordinal_position`)
console.log('\ndelivery_settings cols:', dcols.rows.map(r => r.column_name).join(','))
await c.end()