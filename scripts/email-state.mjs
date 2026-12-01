import pg from 'pg'
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()
const q = async (label, sql) => { try { const r = await c.query(sql); console.log(label + ':', JSON.stringify(r.rows)) } catch (e) { console.log(label + ': ERROR ' + e.message) } }
await q('outbox_counts', "select status, count(*) from public.email_outbox group by status order by status")
await q('newsletter_sends', "select status, count(*) from public.newsletter_sends group by status order by status")
await q('pg_cron', "select extname from pg_extension where extname in ('pg_cron','pg_net') order by extname")
await q('cron_available', "select count(*) from pg_available_extensions where name='pg_cron'")
await c.end()