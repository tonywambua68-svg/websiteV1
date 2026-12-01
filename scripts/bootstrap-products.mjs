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

// categories
const catMap = new Map((await rest('categories?select=id,slug')).map(c=>[c.slug,c.id]))
const catNames = [...new Set(rows.map(r=>r.category).filter(Boolean))]
let catsCreated=0
for (const name of catNames) {
  const slug = slugify(name)
  if (catMap.has(slug)) continue
  const [created] = await rest('categories', { method:'POST', body: JSON.stringify({ name, slug, is_active:true, menu_group:'catalogue', sort_order: 100 }) })
  catMap.set(slug, created.id); catsCreated++
}

// brands
const brandMap = new Map((await rest('brands?select=id,slug')).map(b=>[b.slug,b.id]))
const brandNames = [...new Set(rows.map(r=>r.brand).filter(Boolean))]
let brandsCreated=0
for (const name of brandNames) {
  const slug = slugify(name)
  if (brandMap.has(slug)) continue
  const [created] = await rest('brands', { method:'POST', body: JSON.stringify({ name, slug, is_active:true, sort_order: 100 }) })
  brandMap.set(slug, created.id); brandsCreated++
}

// existing product slugs
const existing = new Set((await rest('products?select=slug&limit=5000')).map(p=>p.slug))

let created=0, withImg=0, skipped=0, errors=0
for (const r of rows) {
  const name = r.name || r.title || ''
  if (!name) continue
  const slug = slugify(name)
  if (existing.has(slug)) { skipped++; continue }
  const catId = catMap.get(slugify(r.category)) || catMap.get('laptops')
  const brandId = r.brand ? brandMap.get(slugify(r.brand)) || null : null
  const imgs = [r.image_url, r.image_url_2, r.image_url_3].filter(u=>/^https?:\/\//i.test(u||''))
  const seoTitle = name.slice(0,60)
  const seoDesc = (r.description || name).slice(0,160)
  try {
    const [prod] = await rest('products', { method:'POST', body: JSON.stringify({
      slug, name, model: r.model || null, description: r.description || '',
      category_id: catId, brand_id: brandId,
      processor_model: r.processor_model || null, ram: r.ram || null,
      storage_capacity: r.storage_capacity || null, screen_size: r.screen_size || null,
      graphics: r.graphics || null, operating_system: r.operating_system || null,
      laptop_condition: 'new', warranty: r.warranty || null,
      selling_price: Number(r.selling_price || r.price || 0),
      publication_status: 'draft',
      seo_title: seoTitle, seo_description: seoDesc,
    }) })
    existing.add(slug)
    created++
    if (imgs.length) {
      await rest('product_images', { method:'POST', body: JSON.stringify(imgs.map((url,i)=>({ product_id: prod.id, url, alt:`${name} image ${i+1}`, sort_order:i, is_primary:i===0 }))) })
      withImg++
    }
    if (created % 50 === 0) console.log(`created ${created}...`)
  } catch (e) {
    errors++
    if (errors <= 5) console.error('ERR', name, e.message)
  }
}

console.log(`Done. categories +${catsCreated}, brands +${brandsCreated}, products created ${created} (with images ${withImg}), skipped existing ${skipped}, errors ${errors}`)