import { readFileSync } from 'node:fs'
import pg from 'pg'

const conn = process.env.DATABASE_URL
const file = process.argv[2]
if (!conn || !file) { console.error('Set DATABASE_URL and pass migration path.'); process.exit(1) }
const sql = readFileSync(file, 'utf8')
const client = new pg.Client({ connectionString: conn, ssl: { rejectUnauthorized: false } })
await client.connect()
try {
  await client.query(sql)
  console.log('Migration applied successfully.')
} finally {
  await client.end()
}