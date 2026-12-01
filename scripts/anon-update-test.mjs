import pg from 'pg'
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()
let id
try {
  const s = await c.query(`insert into public.newsletter_subscriptions (email, status, consent) values ('support@oremitech.co.ke','active',true) returning id`)
  id = s.rows[0].id
  await c.query('reset role')
  await c.query('set role anon')
  const u = await c.query(`update public.newsletter_subscriptions set status='unsubscribed' where id=$1`, [id])
  await c.query('reset role')
  const check = await c.query(`select status from public.newsletter_subscriptions where id=$1`, [id])
  console.log('anon update rowCount', u.rowCount, 'db status', check.rows[0]?.status)
  console.log('ANON RLS TEST:', check.rows[0]?.status === 'unsubscribed' ? 'PASS' : 'FAIL')
} finally {
  await c.query('reset role')
  if (id) await c.query(`delete from public.newsletter_subscriptions where id=$1`, [id])
  await c.end()
}