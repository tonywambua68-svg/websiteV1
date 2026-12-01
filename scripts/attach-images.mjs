import { readFileSync } from 'node:fs'

const URL = process.env.SUPA_URL || 'https://nhhghvtaithxtklaumbq.supabase.co'
const KEY = process.env.SUPA_KEY
if (!KEY) { console.error('Set SUPA_KEY (service_role) env var.'); process.exit(1) }
const SRC = process.argv[2] || 'product-import-list-combined.csv'

const slugify = (t) => String(t||'').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,80)

function parseCsv(text) {
  const rows=[]; let f=''; let row=[]; let q=false
  const pf=()=>{row.push(f);f=''}; const pr=()=>{pf(); if(row.some(c=>c.trim()!=='')) rows.push(row); row=[]}
  for (let i=0;i<text.length;i++){ const c=text[i]
    if(q){ if(c==='"'){ if(text[i+1]==='"'){f+='"';i++} else q=false } else f+=c }
    else if(c==='"') q=true
    else if(c===',') pf()
    else if(c==='\n') pr()
    else if(c==='\r'){}
    else f+=c }
  if(f.length>0||row.length>0) pr()
  const h=rows[0].map(x=>x.replace(/^\uFEFF/,'').trim().toLowerCase())
  return rows.slice(1).map(c=>{ const r={}; h.forEach((k,i)=>r[k]=(c[i]??'').trim()); return r })
}

async function rest(path, opts={}) {
  const res = await fetch(`${URL}/rest/v1/${path}`, {
    ...opts,
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(opts.headers||{}) },
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`${res.status} ${text}`)
  return text ? JSON.parse(text) : null
}

const rows = parseCsv(readFileSync(SRC,'utf8'))
let prodWithImg=0, impWithImg=0, skippedNoImg=0, notFound=0, errors=0
const seenSlug = new Set()

for (const r of rows) {
  const name = r.name || r.title || ''
  if (!name) continue
  const imgs = [r.image_url, r.image_url_2, r.image_url_3].filter(u => /^https?:\/\//i.test(u||''))
  if (!imgs.length) { skippedNoImg++; continue }
  const slug = slugify(name)
  try {
    // 1) existing product by slug
    const products = await rest(`products?select=id,slug&slug=eq.${encodeURIComponent(slug)}&limit=1`)
    if (products && products.length) {
      const pid = products[0].id
      if (seenSlug.has(pid)) continue
      seenSlug.add(pid)
      const existing = await rest(`product_images?select=id&product_id=eq.${pid}&limit=1`)
      if (existing && existing.length) continue
      const payload = imgs.map((url,i)=>({ product_id: pid, url, alt: `${name} image ${i+1}`, sort_order: i, is_primary: i===0 }))
      await rest('product_images', { method:'POST', body: JSON.stringify(payload) })
      prodWithImg++
      continue
    }
    // 2) import queue by title
    const imports = await rest(`product_imports?select=id,title&title=ilike.${encodeURIComponent(name)}&limit=1`)
    if (imports && imports.length) {
      const iid = imports[0].id
      const existing = await rest(`product_import_images?select=id&import_id=eq.${iid}&limit=1`)
      if (existing && existing.length) continue
      const payload = imgs.map((url,i)=>({ import_id: iid, url, alt: `${name} image ${i+1}`, sort_order: i, is_primary: i===0, status:'pending', relevance:'unverified', method:'csv' }))
      await rest('product_import_images', { method:'POST', body: JSON.stringify(payload) })
      impWithImg++
      continue
    }
    notFound++
  } catch (e) {
    errors++
    if (errors <= 5) console.error('ERR', name, e.message)
  }
}

console.log(`Done. products updated: ${prodWithImg}, imports updated: ${impWithImg}, no-image rows: ${skippedNoImg}, not found: ${notFound}, errors: ${errors}`)