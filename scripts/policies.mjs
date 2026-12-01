import pg from 'pg'
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()
const r = await c.query("select policyname, cmd, roles, qual, with_check from pg_policies where schemaname='public' and tablename='newsletter_subscriptions' order by cmd, policyname")
for (const row of r.rows) console.log(JSON.stringify(row))
const g = await c.query("select privilege_type from information_schema.role_table_grants where table_name='newsletter_subscriptions' and grantee='anon' order by privilege_type")
console.log('anon grants:', g.rows.map((x) => x.privilege_type).join(', '))
await c.end()