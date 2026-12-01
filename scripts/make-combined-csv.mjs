import { readFileSync, writeFileSync } from 'node:fs'

const SRC = process.argv[2] || 'product-import-list-enriched.csv'
const OUT = process.argv[3] || 'product-import-list-combined.csv'

function parseCsv(text) {
  const rows=[]; let field=''; let row=[]; let q=false
  const pf=()=>{row.push(field);field=''}; const pr=()=>{pf(); if(row.some(c=>c.trim()!=='')) rows.push(row); row=[]}
  for (let i=0;i<text.length;i++){ const c=text[i]
    if(q){ if(c==='"'){ if(text[i+1]==='"'){field+='"';i++} else q=false } else field+=c }
    else if(c==='"') q=true
    else if(c===',') pf()
    else if(c==='\n') pr()
    else if(c==='\r'){}
    else field+=c }
  if(field.length>0||row.length>0) pr()
  const headers=rows[0].map(h=>h.replace(/^\uFEFF/,'').trim().toLowerCase())
  return rows.slice(1).map(cells=>{ const r={}; headers.forEach((h,i)=>r[h]=(cells[i]??'').trim()); return r })
}
const esc=(v)=>{ const s=String(v??''); return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s }

const rows = parseCsv(readFileSync(SRC,'utf8'))
const headers = ['name','title','brand','model','category','selling_price','price','currency','competitor_price','comparison_price','condition','warranty','processor_model','processor','ram','storage_capacity','storage','screen_size','display','graphics','operating_system','os','initial_stock','description','image_url','image_url_2','image_url_3','source_url','slug']
const out=[headers.join(',')]
for (const r of rows) {
  const name = r.title || r.name || ''
  const selling = r.price || r.selling_price || ''
  out.push(headers.map(h=>{
    if (h==='name') return esc(name)
    if (h==='selling_price') return esc(selling)
    if (h==='processor_model') return esc(r.processor_model || r.processor || '')
    if (h==='storage_capacity') return esc(r.storage_capacity || r.storage || '')
    if (h==='screen_size') return esc(r.screen_size || r.display || '')
    if (h==='operating_system') return esc(r.operating_system || r.os || '')
    return esc(r[h] ?? '')
  }).join(','))
}
writeFileSync(OUT, out.join('\n')+'\n','utf8')
console.log(`Wrote ${OUT} with ${rows.length} rows (works on both Product Import and Products importers).`)