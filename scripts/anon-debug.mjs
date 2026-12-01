import pg from 'pg'
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()
let id
try {
  const s = await c.query(`insert into public.newsletter_subscriptions (email, status, consent) values ('support@oremitech.co.ke','active',true) returning id`)
  id = s.rows[0].id
  await c.query('set role anon')
  const who = await c.query('select current_user')
  console.log('current_user', who.rows[0].current_user)
  const u = await c.query(`update public.newsletter_subscriptions set status='unsubscribed' where email='support@oremitech.co.ke' returning id, status`)
  console.log('anon update returning', JSON.stringify(u.rows), 'rowCount', u.rowCount)
  await c.query('reset role')
  const check = await c.query(`select status from public.newsletter_subscriptions where id=$1`, [id])
  console.log('db status', check.rows[0]?.status)
} finally {
  await c.query('reset role')
  if (id) await c.query(`delete from public.newsletter_subscriptions where id=$1`, [id])
  await c.end()
}