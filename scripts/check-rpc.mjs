import pg from 'pg'
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()
const r = await c.query("select proname from pg_proc where proname in ('public_business_settings','finance_summary') order by proname")
console.log('functions:', r.rows.map((x) => x.proname).join(', ') || '(none)')
const t = await c.query("select tablename from pg_tables where schemaname='public' and tablename in ('business_settings','order_email_dispatches') order by tablename")
console.log('tables:', t.rows.map((x) => x.tablename).join(', '))
await c.end()