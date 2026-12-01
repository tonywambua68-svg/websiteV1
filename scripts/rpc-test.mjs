import pg from 'pg'
const URL = 'https://nhhghvtaithxtklaumbq.supabase.co'
const ANON = process.env.SUPABASE_ANON_KEY
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()
let id
try {
  const s = await c.query(`insert into public.newsletter_subscriptions (email, status, consent) values ('support@oremitech.co.ke','active',true) returning id`)
  id = s.rows[0].id
  const res = await fetch(`${URL}/rest/v1/rpc/newsletter_unsubscribe`, {
    method: 'POST',
    headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_email: 'support@oremitech.co.ke' }),
  })
  console.log('rpc status', res.status, 'body', JSON.stringify(await res.json()).slice(0, 100))
  const check = await c.query(`select status from public.newsletter_subscriptions where id=$1`, [id])
  console.log('db status', check.rows[0]?.status)
  console.log('UNSUBSCRIBE RPC TEST:', check.rows[0]?.status === 'unsubscribed' ? 'PASS' : 'FAIL')
} finally {
  if (id) await c.query(`delete from public.newsletter_subscriptions where id=$1`, [id])
  await c.end()
}