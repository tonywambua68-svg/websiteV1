import pg from 'pg'
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()
const r = await c.query(`select conname, pg_get_constraintdef(oid) as def from pg_constraint where conrelid='public.email_outbox'::regclass and contype='c'`)
for (const row of r.rows) console.log(row.conname, '=>', row.def)
const cols = await c.query(`select column_name from information_schema.columns where table_schema='public' and table_name='email_outbox' order by ordinal_position`)
console.log('cols:', cols.rows.map(x=>x.column_name).join(','))
await c.end()