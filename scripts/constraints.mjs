import pg from 'pg'
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()
const r = await c.query("select conname, pg_get_constraintdef(oid) as d from pg_constraint where conrelid='public.payment_records'::regclass and contype='c'")
for (const row of r.rows) console.log(row.conname + ' => ' + row.d)
await c.end()