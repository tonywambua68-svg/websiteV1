const STOP = new Set(['the','and','with','for','from','core','gen','ram','ssd','gb','tb','inch','laptop','computer','brand','new','original','buy','price','kenya'])

function tokens(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9+]+/g, ' ')
    .split(' ')
    .filter((t) => t && !STOP.has(t) && t.length > 1)
}

function modelOf(text) {
  const m = String(text || '').match(/\b([a-z]{2,}[- ]?\d{3,4}[a-z0-9-]*)\b/i)
  return m ? m[1].toLowerCase().replace(/\s+/g, '') : ''
}

function scoreMatch(query, result) {
  const q = new Set(tokens(query))
  const r = new Set(tokens(`${result.title} ${result.snippet || ''}`))
  if (q.size === 0 || r.size === 0) return { score: 0, flags: ['no_tokens'] }
  let overlap = 0
  for (const t of q) if (r.has(t)) overlap += 1
  const base = overlap / q.size
  const qm = modelOf(query)
  const rm = modelOf(result.title)
  const exactModel = Boolean(qm && rm && qm === rm)
  const modelMismatch = Boolean(qm && rm && !exactModel && !qm.includes(rm) && !rm.includes(qm))
  const brand = (query.match(/^(hp|dell|lenovo|asus|acer|samsung|apple|msi|logitech|jbl|sony)\b/i) || [])[1]
  const resultBrand = (result.title.match(/^(hp|dell|lenovo|asus|acer|samsung|apple|msi|logitech|jbl|sony)\b/i) || [])[1]
  const brandMismatch = Boolean(brand && resultBrand && brand.toLowerCase() !== resultBrand.toLowerCase())
  const queryGen = (query.match(/(\d{1,2}(?:st|nd|rd|th)\s+gen)/i) || [])[1]
  const resultGen = (result.title.match(/(\d{1,2}(?:st|nd|rd|th)\s+gen)/i) || [])[1]
  const generationMismatch = Boolean(queryGen && resultGen && queryGen.toLowerCase() !== resultGen.toLowerCase())
  const genericPage = /\breview\b|\boverview\b|all products|\/shop\b|\/products?\b.*\b(all|shop|store)\b|product-line|shop\/|en-us\/shop|\/news\b/i.test(`${result.link || ''} ${result.title || ''}`)
  const trusted = /amazon|bestbuy|newegg|pcspecialist|dell|lenovo|hp\.com|asus|acer|samsung|logitech|jbl|sony/i.test(result.link || '')
  let score = base * 0.55
  if (exactModel) score += 0.35
  if (qm && !rm) score -= 0.2
  if (modelMismatch) score -= 0.25
  if (brandMismatch) score -= 0.3
  if (generationMismatch) score -= 0.2
  if (genericPage) score -= 0.35
  if (trusted && !genericPage) score += 0.05
  const flags = []
  if (genericPage) flags.push('generic_manufacturer_page')
  if (modelMismatch) flags.push('model_mismatch')
  if (brandMismatch) flags.push('brand_mismatch')
  if (generationMismatch) flags.push('generation_mismatch')
  if (qm && !rm) flags.push('model_not_in_title')
  if (!qm && rm) { flags.push('model_not_in_query'); score = Math.min(score, 0.75) }
  return { score: Math.max(0, Math.min(1, score)), flags }
}

function decode(text) {
  return String(text || '')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
}

function extractSpecs(title, text) {
  title = decode(title)
  text = decode(text)
  const specs = {}
  const cpuTitle = title.match(/(?:intel\s+)?core\s+i[3579][-\s]?\d{4,5}(?:[a-z]\d?|\d?[a-z]?)?(?:\s*,\s*\d{1,2}(?:st|nd|rd|th)\s*gen)?/i)
    || title.match(/(?:amd\s+)?ryzen\s+[3579]\s*\d{4,5}\d?[a-z]?/i)
    || title.match(/(?:apple\s+)?m[1-4](?:\s*(?:pro|max|ultra))?/i)
  const cpu = cpuTitle
  if (cpu) specs.processor_model = cpu[0].trim()
  const gen = title.match(/(\d{1,2}(?:st|nd|rd|th)\s+gen)/i)
  if (gen) specs.processor_generation = gen[1]
  const ram = title.match(/(\d+)\s*gb\s*(?:of\s*)?(?:ram|memory)/i) || text.match(/(\d+)\s*gb\s*(?:of\s*)?(?:ram|memory)/i)
  if (ram) specs.ram = `${ram[1]}GB`
  const disk = title.match(/(\d+)\s*(gb|tb)\s*(?:of\s*)?(?:ssd|nvme|storage|hard)/i) || text.match(/(\d+)\s*(gb|tb)\s*(?:of\s*)?(?:ssd|nvme|storage|hard)/i)
  if (disk) specs.storage_capacity = `${disk[1]}${disk[2].toUpperCase()}`
  if (!specs.ram) {
    const loose = title.match(/(\d+)\s*gb/i)
    if (loose && loose[1] !== (disk ? disk[1] : '')) specs.ram = `${loose[1]}GB`
  }
  const screen = title.match(/(\d{2}(?:\.\d)?)\s*(?:-?\s*inch|inch|"|â€³)/i)
  if (screen) specs.screen_size = `${screen[1]}-inch`
  const res = title.match(/\b(1920x1080|1920×1080|2560x1440|2560×1440|3840x2160|3840×2160|1366x768|1366×768)\b/i)
  if (res) specs.screen_resolution = res[1].replace(/[xÃ—]/, ' Ã— ')
  const gpu = title.match(/((?:nvidia\s*)?(?:rtx|gtx)\s*\d{3,4}[^,;|]{0,15}|amd\s*radeon[^,;|]{0,20}|intel\s+(?:iris\s*xe|uhd\s*graphics))/i)
  if (gpu) specs.graphics = gpu[1].trim()
  const os = title.match(/windows\s*1[01](?:\s*(?:pro|home))?/i)
  if (os) specs.operating_system = os[0]
  return specs
}

function categoryOf(title, text) {
  const t = title.toLowerCase()
  if (/laptop|notebook|elitebook|thinkpad|latitude|probook|zbook|precision|macbook|ideapad|pavilion/.test(t)) return /workstation|zbook|precision/.test(t) ? 'workstations' : 'laptops'
  if (/tv|television|oled|qled/.test(t)) return 'tvs-displays'
  if (/monitor|display/.test(t)) return 'monitors'
  if (/ssd|nvme|hard drive|memory card/.test(t)) return 'storage-devices'
  if (/router|switch|network/.test(t)) return 'networking-equipment'
  if (/mouse|keyboard|headset|webcam|charger|printer|bag|accessory/.test(t)) return 'computer-accessories'
  if (/workstation|desktop|tower/.test(t)) return 'workstations'
  return 'laptops'
}

// Seller / store branding and generic chrome that must never be imported as a
// product image. Returns { accepted, skipped } so the importer can show a
// collapsed "Skipped by importer" list with the reason for each drop.
const IMAGE_URL_BLOCK = [
  [/\.svg(\?|#|$)/i, 'svg'],
  [/facebook|twitter\.com\/|x\.com\/|instagram|youtube|pinterest|linkedin/i, 'social'],
  [/whatsapp|wa\.me|t\.me\/|telegram/i, 'chat'],
  [/logo|brand-mark|wordmark/i, 'logo'],
  [/\bicon\b|sprite|symbol|badge|ribbon/i, 'icon_or_badge'],
  [/favicon/i, 'favicon'],
  [/avatar|profile-pic|user-image/i, 'avatar'],
  [/banner|hero-image|promo|advert|carousel|slider/i, 'banner'],
  [/placeholder|default-product|no-image|coming-soon|dummy|fallback/i, 'placeholder'],
  [/shipping|delivery|free-shipping|cod|cash-on-delivery/i, 'shipping_graphic'],
  [/return-policy|returns|warranty-badge|warranty-sticker/i, 'policy_graphic'],
  [/payment|visa|mastercard|mpesa|m-pesa|paypal|amex|card-icons/i, 'payment_graphic'],
  [/header|footer|navbar|top-bar|sidebar|menu-|navigation/i, 'page_chrome'],
  [/customer|review-star|rating-star|testimonial/i, 'review_graphic'],
  [/supplier|vendor|seller|store-|shop-|quality-electronics/i, 'seller_branding'],
  [/ssl-images-amazon|fls-na\.amazon|uedata|tracking|pixel|analytics/i, 'third_party_tracking'],
  [/\/news\/|\/blog\/|\/category\/|\/collection\//i, 'listing_page'],
]

function cleanImages(images) {
  const accepted = []
  const skipped = []
  const seen = new Set()
  for (const raw of images) {
    const u = String(raw || '').trim()
    if (!u) continue
    let reason = ''
    for (const [re, label] of IMAGE_URL_BLOCK) {
      if (re.test(u)) { reason = label; break }
    }
    if (reason) {
      skipped.push({ url: u, reason })
      continue
    }
    const key = u.toLowerCase()
    if (seen.has(key)) { skipped.push({ url: u, reason: 'duplicate' }); continue }
    seen.add(key)
    accepted.push(u)
  }
  return { accepted, skipped }
}

// Remove seller / store branding and contact noise from product text.
// blockedNames is a list of seller/store names supplied by the admin.
function cleanProductText(text, blockedNames) {
  let out = decode(text)
  const names = (blockedNames || []).map((n) => String(n || '').trim()).filter((n) => n.length >= 3)
  for (const name of names) {
    const safe = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    out = out.replace(new RegExp(`(^|[\\s|,;:-])${safe}(?=$|[\\s|,;.:\\-]|$)`, 'gi'), '$1')
    out = out.replace(new RegExp(`\\s*[|\\-:]\\s*${safe}\\s*$`, 'i'), '')
  }
  out = out
    .replace(/\bfor sale in (nairobi|kenya|mom(《)?basa)\b/gi, '')
    .replace(/\b(call us|call|sms|text|whats\s?app|phone|tel|mobile)\b\s*[:\-]?\s*\+?\d[\d\s\-]{6,}/gi, '')
    .replace(/\+?\d[\d\s\-]{7,}\d/g, '')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/\bwhats\s?app\b\s*[:\-]?\s*\+?\d*/gi, '')
    .replace(/\b(?:nairobi|kenya)\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.|])/g, '$1')
    .replace(/([|])\s*([|])+/g, '$1')
    .trim()
    .replace(/^[\s|,:\-]+|[\s|,:\-]+$/g, '')
  return out
}

async function fetchPage(url) {
  const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 OREMITECHDiscovery/1.0', accept: 'text/html' }, redirect: 'follow' })
  if (!res.ok) return null
  const html = await res.text()
  const meta = (prop) => {
    const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`, 'i'))
    return m ? m[1] : null
  }
  const title = (html.match(/<title[^>]*>([^<]+)<\/title>/i) || [])[1] || null
  const description = meta('description') || meta('og:description')
  const ogImage = meta('og:image')
  const images = []
  if (ogImage) images.push(ogImage)
  const collect = (attr) => {
    const re = new RegExp(`<img[^>]+${attr}=["']([^"']+)["']`, 'gi')
    let m
    while ((m = re.exec(html)) && images.length < 24) {
      try { images.push(new URL(m[1], url).href) } catch { /* ignore */ }
    }
  }
  collect('src')
  collect('data-src')
  collect('data-original')
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
  return { title, description, images: Array.from(new Set(images)).slice(0, 12), text }
}

// ---- Dynamic XML sitemap (public, published content only) -------------------
const SITEMAP_CORE = [
  ['/', 'daily', '1.0'],
  ['/shop', 'daily', '0.9'],
  ['/categories', 'weekly', '0.8'],
  ['/blog', 'daily', '0.8'],
  ['/laptop-finder', 'monthly', '0.7'],
  ['/help', 'monthly', '0.6'],
  ['/how-to-order', 'monthly', '0.6'],
  ['/returns', 'monthly', '0.6'],
  ['/about', 'monthly', '0.6'],
  ['/faq', 'monthly', '0.6'],
  ['/contact', 'monthly', '0.6'],
]

function sitemapEscape(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function sitemapDate(value) {
  if (!value) return ''
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '' : d.toISOString()
}

async function sitemapRest(env, path) {
  // Public (RLS-protected) project URL + publishable key so the sitemap works
  // even when the Worker has no Supabase env vars configured.
  const base = env.SUPABASE_URL || env.VITE_SUPABASE_URL || 'https://nhhghvtaithxtklaumbq.supabase.co'
  const key = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_0fZuUM8PolJhZMDwEp8ZXg_AsbZdI1a'
  if (!base || !key) return []
  try {
    const res = await fetch(`${base.replace(/\/$/, '')}/rest/v1/${path}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: 'application/json' },
    })
    if (!res.ok) return []
    const data = await res.json()
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

async function buildSitemap(env) {
  const site = (env.SITE_URL || 'https://oremitech.co.ke').replace(/\/+$/, '')
  const [products, categories, articles] = await Promise.all([
    sitemapRest(env, 'products?select=slug,published_at&publication_status=eq.published&deleted_at=is.null&order=published_at.desc&limit=5000'),
    sitemapRest(env, 'categories?select=slug&is_active=eq.true&order=sort_order.asc'),
    sitemapRest(env, 'blog_articles?select=slug,updated_at,published_at&publication_status=eq.published&order=published_at.desc&limit=2000'),
  ])

  const entries = SITEMAP_CORE.map(([path, changefreq, priority]) => ({ loc: `${site}${path}`, changefreq, priority }))

  for (const c of categories) {
    if (!c.slug) continue
    entries.push({ loc: `${site}/category/${encodeURIComponent(c.slug)}`, changefreq: 'weekly', priority: '0.7' })
  }
  for (const a of articles) {
    if (!a.slug) continue
    entries.push({ loc: `${site}/blog/${a.slug}`, changefreq: 'monthly', priority: '0.8', lastmod: a.updated_at || a.published_at })
  }
  for (const p of products) {
    if (!p.slug) continue
    entries.push({ loc: `${site}/product/${encodeURIComponent(p.slug)}`, changefreq: 'weekly', priority: '0.7', lastmod: p.published_at })
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
  .map(
    (e) =>
      `  <url>\n    <loc>${sitemapEscape(e.loc)}</loc>${sitemapDate(e.lastmod) ? `\n    <lastmod>${sitemapDate(e.lastmod)}</lastmod>` : ''}\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>`,
  )
  .join('\n')}
</urlset>
`
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=1800' },
  })
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname === '/sitemap.xml') return buildSitemap(env)
    if (url.pathname === '/api/discover' && request.method === 'POST') {
      if (!env.SERPER_API_KEY) {
        return Response.json({ error: 'SERPER_API_KEY is not configured on the server.' }, { status: 503 })
      }
      let name = ''
      let blockedNames = []
      try {
        const body = await request.json()
        name = String(body.name || '').trim()
        if (Array.isArray(body.blockedNames)) blockedNames = body.blockedNames
      } catch { /* ignore */ }
      if (!name) return Response.json({ error: 'Product name is required.' }, { status: 400 })

      try {
        const searchRes = await fetch('https://google.serper.dev/search', {
          method: 'POST',
          headers: { 'X-API-KEY': env.SERPER_API_KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({ q: name, num: 10, gl: 'ke', hl: 'en' }),
        })
        if (!searchRes.ok) return Response.json({ error: `Search provider error ${searchRes.status}` }, { status: 502 })
        const data = await searchRes.json()
        const results = (data.organic || []).filter((r) => r && r.link && r.title)
        const ranked = results
          .map((r) => ({ ...r, ...scoreMatch(name, r) }))
          .sort((a, b) => b.score - a.score)
        const candidates = ranked.filter((r) => r.score >= 0.45 && !r.flags?.includes('generic_manufacturer_page')).slice(0, 4)
        if (candidates.length === 0) {
          return Response.json({ error: 'No confident specific match found.', confidence: ranked[0] ? Math.round(ranked[0].score * 100) : 0, flags: ranked[0]?.flags || [] }, { status: 404 })
        }
        let best = null
        let page = null
        for (const candidate of candidates) {
          page = await fetchPage(candidate.link)
          if (page) { best = candidate; break }
        }
        if (!page || !best) return Response.json({ error: 'Source pages could not be read.' }, { status: 502 })

        const title = page.title || best.title
        const cleanedImages = cleanImages(page.images)
        const cleanedTitle = cleanProductText(title, blockedNames)
        const cleanedDescription = page.description ? cleanProductText(page.description, blockedNames) : null
        const specs = extractSpecs(cleanedTitle || title, page.text.slice(0, 20000))
        const brand = (title.match(/^(hp|dell|lenovo|asus|acer|samsung|apple|msi|logitech|jbl|sony|canon|epson)\b/i) || [])[1] || null
        const queryModel = modelOf(name)
        const titleModel = modelOf(cleanedTitle || title)
        const conflicts = []
        if (queryModel && titleModel && queryModel !== titleModel && !queryModel.includes(titleModel) && !titleModel.includes(queryModel)) conflicts.push('Model in title differs from the supplied name')
        const queryGen = (name.match(/(\d{1,2}(?:st|nd|rd|th)\s+gen)/i) || [])[1]
        if (queryGen && specs.processor_generation && queryGen.toLowerCase() !== specs.processor_generation.toLowerCase()) conflicts.push(`Generation differs: supplied ${queryGen}, source ${specs.processor_generation}`)
        const queryCpu = (name.match(/i[3579]/i) || [])[0]
        const sourceCpu = ((specs.processor_model || '').match(/i[3579]/i) || [])[0]
        if (queryCpu && sourceCpu && queryCpu.toLowerCase() !== sourceCpu.toLowerCase()) conflicts.push(`CPU class differs: supplied ${queryCpu}, source ${sourceCpu}`)
        const missing = ['processor_model','ram','storage_capacity','screen_size'].filter((k) => !specs[k])

        return Response.json({
          title: cleanedTitle || title,
          brand: brand ? brand.toUpperCase() : null,
          categorySlug: categoryOf(title, name),
          description: cleanedDescription,
          image: cleanedImages.accepted[0] || null,
          images: cleanedImages.accepted,
          imageSkipped: cleanedImages.skipped,
          specs,
          sourceUrl: best.link,
          confidence: Math.min(99, Math.round(best.score * 100)),
          flags: best.flags || [],
          missingFields: missing,
          conflicts,
        })
      } catch (err) {
        return Response.json({ error: err instanceof Error ? err.message : 'Discovery failed.' }, { status: 500 })
      }
    }
    return env.ASSETS.fetch(request)
  },
}


