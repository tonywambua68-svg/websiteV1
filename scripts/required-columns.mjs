import pg from 'pg'
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()
for (const t of ['orders', 'payment_records']) {
  const r = await c.query(
    "select column_name, data_type, column_default from information_schema.columns where table_schema='public' and table_name=$1 and is_nullable='NO' order by ordinal_position",
    [t],
  )
  console.log('== ' + t + ' required ==')
  for (const row of r.rows) console.log(`  ${row.column_name} ${row.data_type} default=${row.column_default ?? 'NONE'}`)
}
await c.end()