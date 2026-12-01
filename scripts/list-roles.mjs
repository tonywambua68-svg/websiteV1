import pg from 'pg'
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()
const r = await c.query("select enumlabel from pg_enum e join pg_type t on t.oid=e.enumtypid where t.typname='app_role' order by e.enumsortorder")
console.log(r.rows.map((x) => x.enumlabel).join(', '))
await c.end()