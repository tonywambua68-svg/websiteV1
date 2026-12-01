import pg from 'pg'
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()
const q = async (label, sql) => { const r = await c.query(sql); console.log(label + ':', r.rows.map((x) => Object.values(x)[0]).join(', ') || '(none)') }
await q('tables', "select tablename from pg_tables where schemaname='public' and tablename in ('email_outbox','newsletter_sends') order by tablename")
await q('triggers', "select tgname from pg_trigger where not tgisinternal and tgname in ('trg_queue_payment_confirmation','trg_queue_order_status') order by tgname")
await q('functions', "select proname from pg_proc where proname in ('queue_payment_confirmation_email','queue_order_status_email') order by proname")
await c.end()