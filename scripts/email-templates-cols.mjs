import pg from 'pg'
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()
const r = await c.query("select column_name, data_type from information_schema.columns where table_schema='public' and table_name='email_templates' order by ordinal_position")
for (const row of r.rows) console.log(row.column_name + ' ' + row.data_type)
await c.end()