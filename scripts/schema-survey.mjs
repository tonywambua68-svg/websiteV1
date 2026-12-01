import pg from 'pg'
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()
const tables = ['orders','order_items','payment_records','profiles','business_settings','payment_settings','store_settings','order_email_dispatches','email_outbox','invoices']
for (const t of tables) {
  const r = await c.query(`select column_name, data_type, is_nullable from information_schema.columns where table_schema='public' and table_name=$1 order by ordinal_position`, [t])
  if (!r.rows.length) { console.log(`\n## ${t}: MISSING`); continue }
  console.log(`\n## ${t}`)
  for (const row of r.rows) console.log(`  ${row.column_name} ${row.data_type} ${row.is_nullable==='NO'?'NOT NULL':''}`)
}
const b = await c.query(`select id, public from storage.buckets order by id`)
console.log('\n## storage buckets')
for (const row of b.rows) console.log(`  ${row.id} public=${row.public}`)
await c.end()