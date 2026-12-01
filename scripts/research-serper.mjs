const KEY = process.env.SERPER_KEY
const URL = 'https://nhhghvtaithxtklaumbq.supabase.co'
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY
import pg from 'pg'
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()

const queries = [
  'HP EliteBook 840 G8 laptop price Kenya',
  'Dell Latitude 5300 laptop price Kenya',
  'Lenovo ThinkPad T480 laptop price Kenya',
  'HP ProBook 450 G9 laptop price Kenya',
  'Samsung 24 inch monitor price Kenya',
  'HP LaserJet M404 printer price Kenya',
  'TP-Link Archer router price Kenya',
  'Kingston 1TB NVMe SSD price Kenya',
  'Logitech wireless mouse price Kenya',
  'Lenovo IdeaPad Slim 3 price Kenya',
]

const search = async (q) => {
  const r = await fetch('https://google.serper.dev/search', {
    method: 'POST',
    headers: { 'X-API-KEY': KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ q, gl: 'ke', num: 6 }),
  })
  if (!r.ok) return []
  const j = await r.json()
  return (j.organic || []).filter(o => /(\.co\.ke|jumia|kilimall|facebook|computers|electronics)/i.test(o.link || ''))
}

let inserted = 0
for (const q of queries) {
  const results = await search(q)
  for (const o of results.slice(0, 3)) {
    const title = (o.title || '').slice(0, 200)
    const sourceUrl = o.link
    if (!title || !sourceUrl) continue
    const exists = await c.query(`select 1 from public.product_imports where source_url=$1 limit 1`, [sourceUrl])
    if (exists.rowCount) continue
    await c.query(
      `insert into public.product_imports
        (source_type, source_url, supplier_name, source_kind, title, category_slug, description,
         availability_status, availability_verified, extraction_status, extraction_notes,
         completeness_score, status, discovery_confidence, discovery_source, image_query)
       values ($1,$2,$3,$4,$5,$6,$7,$8,false,'pending',$9,10,'draft',$10,'serper',$11)`,
      ['url', sourceUrl, null, 'marketplace', title, /laptop|elitebook|latitude|thinkpad|probook|ideapad/i.test(q) ? 'laptops' : 'accessories',
        (o.snippet || '').slice(0, 500),
        'supplier',
        `Discovered via Serper for query "${q}". Price/stock NOT verified.`,
        40, q],
    )
    inserted++
  }
}
console.log('inserted draft imports:', inserted)
console.log('total imports now:', (await c.query(`select count(*)::int n from public.product_imports`)).rows[0].n)
await c.end()