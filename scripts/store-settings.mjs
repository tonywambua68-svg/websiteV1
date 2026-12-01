import pg from 'pg'
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()
const r = await c.query("select key, value from public.business_settings where key in ('store_email','support_email','whatsapp_e164','tagline')")
console.log(JSON.stringify(r.rows))
await c.end()