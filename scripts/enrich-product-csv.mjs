import { readFileSync, writeFileSync } from 'node:fs'

const SERPER_KEY = process.env.SERPER_KEY
if (!SERPER_KEY) { console.error('Set SERPER_KEY environment variable before running.'); process.exit(1) }
const SRC = process.argv[2] || 'product-import-list.csv'
const OUT = process.argv[3] || 'product-import-list-enriched.csv'
const CONCURRENCY = 6

const STOP = new Set(['the','and','with','for','from','core','gen','ram','ssd','gb','tb','inch','laptop','computer','brand','new','original','buy','price','kenya'])
const tokens = (text) => String(text||'').toLowerCase().replace(/[^a-z0-9+]+/g,' ').split(' ').filter(t=>t&&!STOP.has(t)&&t.length>1)
const modelOf = (text) => { const m = String(text||'').match(/\b([a-z]{2,}[- ]?\d{3,4}[a-z0-9-]*)\b/i); return m ? m[1].toLowerCase().replace(/\s+/g,'') : '' }

function scoreMatch(query, result) {
  const q = new Set(tokens(query)); const r = new Set(tokens(`${result.title} ${result.snippet||''}`))
  if (q.size===0||r.size===0) return { score:0, flags:['no_tokens'] }
  let overlap=0; for (const t of q) if (r.has(t)) overlap+=1
  const base = overlap/q.size
  const qm=modelOf(query), rm=modelOf(result.title)
  const exactModel=Boolean(qm&&rm&&qm===rm)
  const modelMismatch=Boolean(qm&&rm&&!exactModel&&!qm.includes(rm)&&!rm.includes(qm))
  const brand=(query.match(/^(hp|dell|lenovo|asus|acer|samsung|apple|msi|logitech|jbl|sony)\b/i)||[])[1]
  const resultBrand=(result.title.match(/^(hp|dell|lenovo|asus|acer|samsung|apple|msi|logitech|jbl|sony)\b/i)||[])[1]
  const brandMismatch=Boolean(brand&&resultBrand&&brand.toLowerCase()!==resultBrand.toLowerCase())
  const queryGen=(query.match(/(\d{1,2}(?:st|nd|rd|th)\s+gen)/i)||[])[1]
  const resultGen=(result.title.match(/(\d{1,2}(?:st|nd|rd|th)\s+gen)/i)||[])[1]
  const generationMismatch=Boolean(queryGen&&resultGen&&queryGen.toLowerCase()!==resultGen.toLowerCase())
  const genericPage=/\breview\b|\boverview\b|all products|\/shop\b|\/products?\b.*\b(all|shop|store)\b|product-line|shop\/|en-us\/shop|\/news\b/i.test(`${result.link||''} ${result.title||''}`)
  const trusted=/amazon|bestbuy|newegg|pcspecialist|dell|lenovo|hp\.com|asus|acer|samsung|logitech|jbl|sony/i.test(result.link||'')
  let score=base*0.55
  if (exactModel) score+=0.35
  if (qm&&!rm) score-=0.2
  if (modelMismatch) score-=0.25
  if (brandMismatch) score-=0.3
  if (generationMismatch) score-=0.2
  if (genericPage) score-=0.35
  if (trusted&&!genericPage) score+=0.05
  const flags=[]
  if (genericPage) flags.push('generic_manufacturer_page')
  if (modelMismatch) flags.push('model_mismatch')
  if (brandMismatch) flags.push('brand_mismatch')
  if (generationMismatch) flags.push('generation_mismatch')
  return { score:Math.max(0,Math.min(1,score)), flags }
}

const decode = (t) => String(t||'').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&nbsp;/g,' ')

function extractSpecs(title, text) {
  title=decode(title); text=decode(text); const specs={}
  const cpuTitle=title.match(/(?:intel\s+)?core\s+i[3579][-\s]?\d{4,5}(?:[a-z]\d?|\d?[a-z]?)?(?:\s*,\s*\d{1,2}(?:st|nd|rd|th)\s*gen)?/i)||title.match(/(?:amd\s+)?ryzen\s+[3579]\s*\d{4,5}\d?[a-z]?/i)||title.match(/(?:apple\s+)?m[1-4](?:\s*(?:pro|max|ultra))?/i)
  if (cpuTitle) specs.processor_model=cpuTitle[0].trim()
  const gen=title.match(/(\d{1,2}(?:st|nd|rd|th)\s+gen)/i); if (gen) specs.processor_generation=gen[1]
  const ram=title.match(/(\d+)\s*gb\s*(?:of\s*)?(?:ram|memory)/i)||text.match(/(\d+)\s*gb\s*(?:of\s*)?(?:ram|memory)/i); if (ram) specs.ram=`${ram[1]}GB`
  const disk=title.match(/(\d+)\s*(gb|tb)\s*(?:of\s*)?(?:ssd|nvme|storage|hard)/i)||text.match(/(\d+)\s*(gb|tb)\s*(?:of\s*)?(?:ssd|nvme|storage|hard)/i); if (disk) specs.storage_capacity=`${disk[1]}${disk[2].toUpperCase()}`
  if (!specs.ram) { const loose=title.match(/(\d+)\s*gb/i); if (loose&&loose[1]!==(disk?disk[1]:'')) specs.ram=`${loose[1]}GB` }
  const screen=title.match(/(\d{2}(?:\.\d)?)\s*(?:-?\s*inch|inch|"|â€³)/i); if (screen) specs.screen_size=`${screen[1]}-inch`
  const gpu=title.match(/((?:nvidia\s*)?(?:rtx|gtx)\s*\d{3,4}[^,;|]{0,15}|amd\s*radeon[^,;|]{0,20}|intel\s+(?:iris\s*xe|uhd\s*graphics))/i); if (gpu) specs.graphics=gpu[1].trim()
  const os=title.match(/windows\s*1[01](?:\s*(?:pro|home))?/i); if (os) specs.operating_system=os[0]
  return specs
}

const IMAGE_URL_BLOCK = [
  [/\.svg(\?|#|$)/i,'svg'],[/facebook|twitter\.com\/|x\.com\/|instagram|youtube|pinterest|linkedin/i,'social'],
  [/whatsapp|wa\.me|t\.me\/|telegram/i,'chat'],[/logo|brand-mark|wordmark/i,'logo'],[/\bicon\b|sprite|symbol|badge|ribbon/i,'icon_or_badge'],
  [/favicon/i,'favicon'],[/avatar|profile-pic|user-image/i,'avatar'],[/banner|hero-image|promo|advert|carousel|slider/i,'banner'],
  [/placeholder|default-product|no-image|coming-soon|dummy|fallback/i,'placeholder'],[/shipping|delivery|free-shipping|cod|cash-on-delivery/i,'shipping_graphic'],
  [/return-policy|returns|warranty-badge|warranty-sticker/i,'policy_graphic'],[/payment|visa|mastercard|mpesa|m-pesa|paypal|amex|card-icons/i,'payment_graphic'],
  [/header|footer|navbar|top-bar|sidebar|menu-|navigation/i,'page_chrome'],[/customer|review-star|rating-star|testimonial/i,'review_graphic'],
  [/supplier|vendor|seller|store-|shop-|quality-electronics/i,'seller_branding'],[/ssl-images-amazon|fls-na\.amazon|uedata|tracking|pixel|analytics/i,'third_party_tracking'],
  [/\/news\/|\/blog\/|\/category\/|\/collection\//i,'listing_page'],
]
function cleanImages(images) {
  const accepted=[]; const seen=new Set()
  for (const raw of images) {
    const u=String(raw||'').trim(); if (!u) continue
    let reason=''; for (const [re,label] of IMAGE_URL_BLOCK) { if (re.test(u)) { reason=label; break } }
    if (reason) continue
    const key=u.toLowerCase(); if (seen.has(key)) continue; seen.add(key); accepted.push(u)
  }
  return accepted
}

async function fetchPage(url) {
  const res = await fetch(url,{headers:{'user-agent':'Mozilla/5.0 OREMITECHDiscovery/1.0',accept:'text/html'},redirect:'follow'})
  if (!res.ok) return null
  const html = await res.text()
  const meta=(prop)=>{ const m=html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`,'i')); return m?m[1]:null }
  const title=(html.match(/<title[^>]*>([^<]+)<\/title>/i)||[])[1]||null
  const description=meta('description')||meta('og:description')
  const ogImage=meta('og:image'); const images=[]
  if (ogImage) images.push(ogImage)
  const collect=(attr)=>{ const re=new RegExp(`<img[^>]+${attr}=["']([^"']+)["']`,'gi'); let m; while((m=re.exec(html))&&images.length<24){ try{ images.push(new URL(m[1],url).href) }catch{} } }
  collect('src'); collect('data-src'); collect('data-original')
  const text=html.replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ')
  return { title, description, images:Array.from(new Set(images)).slice(0,12), text }
}

// --- minimal CSV parse/serialize ---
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
  const headers=rows[0].map(h=>h.trim().toLowerCase())
  return rows.slice(1).map(cells=>{ const r={}; headers.forEach((h,i)=>r[h]=(cells[i]??'').trim()); return r })
}
const esc=(v)=>{ const s=String(v??''); return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s }

async function enrich(row) {
  try {
    const searchRes = await fetch('https://google.serper.dev/search',{method:'POST',headers:{'X-API-KEY':SERPER_KEY,'Content-Type':'application/json'},body:JSON.stringify({q:row.title,num:10,gl:'ke',hl:'en'})})
    if (!searchRes.ok) return row
    const data = await searchRes.json()
    const results=(data.organic||[]).filter(r=>r&&r.link&&r.title)
    const ranked=results.map(r=>({...r,...scoreMatch(row.title,r)})).sort((a,b)=>b.score-a.score)
    const candidates=ranked.filter(r=>r.score>=0.45&&!r.flags?.includes('generic_manufacturer_page')).slice(0,4)
    if (!candidates.length) return row
    let best=null,page=null
    for (const c of candidates){ page=await fetchPage(c.link); if(page){best=c;break} }
    if (!page||!best) return row
    const imgs=cleanImages(page.images)
    const specs=extractSpecs(page.title||row.title, page.text.slice(0,20000))
    row.source_url=best.link
    row.image_url=imgs[0]||''
    row.image_url_2=imgs[1]||''
    row.image_url_3=imgs[2]||''
    row.processor=specs.processor_model||row.processor||''
    row.ram=specs.ram||row.ram||''
    row.storage=specs.storage_capacity||row.storage||''
    row.display=specs.screen_size||row.display||''
    row.graphics=specs.graphics||row.graphics||''
    row.os=specs.operating_system||row.os||''
    if (!row.description || row.description.startsWith(row.title+' -')) row.description=page.description?decode(page.description):row.description
    return row
  } catch { return row }
}

const rows = parseCsv(readFileSync(SRC,'utf8'))
const headers = ['title','brand','model','category','price','currency','competitor_price','condition','warranty','description','image_url','image_url_2','image_url_3','source_url','processor','ram','storage','display','graphics','os']
let done=0, withImg=0
const queue=[...rows]
async function worker(){ while(queue.length){ const r=queue.shift(); const e=await enrich(r); if(e.image_url) withImg++; done++; if(done%25===0) console.log(`progress ${done}/${rows.length} (images ${withImg})`) } }
await Promise.all(Array.from({length:CONCURRENCY},worker))
const out=[headers.join(',')]
for (const r of rows) out.push(headers.map(h=>esc(r[h]??'')).join(','))
writeFileSync(OUT, out.join('\n')+'\n','utf8')
console.log(`Done. ${rows.length} rows, ${withImg} with image links -> ${OUT}`)