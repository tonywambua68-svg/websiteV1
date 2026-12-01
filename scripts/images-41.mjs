import pg from 'pg'
const KEY = process.env.SERPER_KEY
const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } })
await c.connect()

const stop = new Set(['core','gen','ram','ssd','gb','tb','inch','touch','touchscreen','non','with','and','the','for','laptop','notebook','pc','computer'])
const tokens = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').filter(t => t && !stop.has(t) && !/^\d+$/.test(t))
const overlap = (a, b) => {
  const A = new Set(tokens(a)), B = new Set(tokens(b))
  if (A.size === 0) return 0
  let hit = 0
  A.forEach(t => { if (B.has(t)) hit++ })
  return hit / A.size
}

const products = (await c.query(`
  select p.id, p.name, p.slug,
    (select count(*) from public.product_images i where i.product_id=p.id)::int imgs
  from public.products p
  where p.publication_status='published'
    and (select count(*) from public.product_images i where i.product_id=p.id) < 3
  order by p.name`)).rows

const report = []
for (const p of products) {
  const need = 3 - p.imgs
  let added = 0
  try {
    const r = await fetch('https://google.serper.dev/images', {
      method: 'POST',
      headers: { 'X-API-KEY': KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: `${p.name} Kenya`, gl: 'ke', num: 10 }),
    })
    if (r.ok) {
      const j = await r.json()
      const seen = new Set((await c.query(`select url from public.product_images where product_id=$1`, [p.id])).rows.map(x => x.url))
      for (const img of (j.images || [])) {
        if (added >= need) break
        const title = img.title || ''
        if (overlap(p.name, title) < 0.6) continue
        if (!img.imageUrl || seen.has(img.imageUrl)) continue
        const sort = (await c.query(`select coalesce(max(sort_order),0)+1 n from public.product_images where product_id=$1`, [p.id])).rows[0].n
        await c.query(`insert into public.product_images (product_id, url, alt, sort_order, is_primary) values ($1,$2,$3,$4,false)`,
          [p.id, img.imageUrl, `${p.name} — ${title}`.slice(0, 200), sort])
        seen.add(img.imageUrl)
        added++
      }
    }
  } catch { /* ignore */ }
  const now = (await c.query(`select count(*)::int n from public.product_images where product_id=$1`, [p.id])).rows[0].n
  report.push({ name: p.name, slug: p.slug, before: p.imgs, added, after: now, status: now >= 3 ? 'ok' : 'manual_review' })
}

console.log(JSON.stringify(report, null, 2))
console.log('summary', JSON.stringify({
  reviewed: report.length,
  fixed: report.filter(r => r.status === 'ok').length,
  manual: report.filter(r => r.status !== 'ok').length,
}))
await c.end()