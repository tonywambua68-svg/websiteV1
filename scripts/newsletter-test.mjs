import pg from 'pg'
const URL = 'https://nhhghvtaithxtklaumbq.supabase.co'
const ANON = process.env.SUPABASE_ANON_KEY
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()
let subId
try {
  const s = await c.query(`insert into public.newsletter_subscriptions (email, status, consent) values ('support@oremitech.co.ke','active',true) returning id`, [])
  subId = s.rows[0].id
  const patch = await fetch(`${URL}/rest/v1/newsletter_subscriptions?id=eq.${subId}`, {
    method: 'PATCH',
    headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify({ status: 'unsubscribed' }),
  })
  const rows = await patch.json().catch(() => [])
  const check = await c.query(`select status from public.newsletter_subscriptions where id=$1`, [subId])
  console.log('unsubscribe http', patch.status, 'db status', check.rows[0]?.status)
  console.log('UNSUBSCRIBE TEST:', check.rows[0]?.status === 'unsubscribed' ? 'PASS' : 'FAIL')

  const unauth = await fetch(`${URL}/functions/v1/send-newsletter-campaign`, {
    method: 'POST',
    headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ campaign_id: '00000000-0000-0000-0000-000000000000' }),
  })
  console.log('campaign unauth status', unauth.status, JSON.stringify(await unauth.json()).slice(0, 120))
  console.log('CAMPAIGN AUTH TEST:', unauth.status === 401 ? 'PASS' : 'FAIL')
} finally {
  if (subId) { await c.query(`delete from public.newsletter_subscriptions where id=$1`, [subId]); console.log('cleaned up') }
  await c.end()
}