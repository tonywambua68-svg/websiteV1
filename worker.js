const STOP = new Set(['the','and','with','for','from','core','gen','ram','ssd','gb','tb','inch','laptop','computer','brand','new','original','buy','price','kenya'])

function tokens(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9+]+/g, ' ')
    .split(' ')
    .filter((t) => t && !STOP.has(t) && t.length > 1)
}

function modelOf(text) {
  const m = String(text || '').match(/\b([a-z]{2,}[- ]?\d{2,4}[a-z0-9-]*)\b/i)
  return m ? m[1].toLowerCase().replace(/\s+/g, '') : ''
}

function scoreMatch(query, result) {
  const q = new Set(tokens(query))
  const r = new Set(tokens(`${result.title} ${result.snippet || ''}`))
  if (q.size === 0 || r.size === 0) return 0
  let overlap = 0
  for (const t of q) if (r.has(t)) overlap += 1
  const base = overlap / q.size
  const qm = modelOf(query)
  const rm = modelOf(result.title)
  const modelBonus = qm && rm && (qm === rm || qm.includes(rm) || rm.includes(qm)) ? 0.25 : 0
  const trusted = /amazon|bestbuy|newegg|pcspecialist|dell|lenovo|hp\.com|asus|acer|samsung|logitech|jbl|sony/i.test(result.link || '')
  return Math.max(0, Math.min(1, base + modelBonus + (trusted ? 0.08 : 0)))
}

function extractSpecs(text) {
  const specs = {}
  const cpu = text.match(/(intel\s+core\s+i[3579][^,;|]{0,45}|amd\s+ryzen\s+[3579][^,;|]{0,45}|apple\s+m[1-4][^,;|]{0,25})/i)
  if (cpu) specs.processor_model = cpu[1].trim()
  const ram = text.match(/(\d+)\s*gb\s*(?:of\s*)?(?:ram|memory)/i)
  if (ram) specs.ram = `${ram[1]}GB`
  const disk = text.match(/(\d+)\s*(gb|tb)\s*(?:of\s*)?(?:ssd|nvme|storage|hard)/i)
  if (disk) specs.storage_capacity = `${disk[1]}${disk[2].toUpperCase()}`
  const screen = text.match(/(\d{2}(?:\.\d)?)\s*(?:-?\s*inch|inch|"|″)/i)
  if (screen) specs.screen_size = `${screen[1]}-inch`
  const res = text.match(/\b(1920x1080|2560x1440|3840x2160|1366x768)\b/i)
  if (res) specs.screen_resolution = res[1].replace('x', ' × ')
  const gpu = text.match(/((?:nvidia\s*)?(?:rtx|gtx)\s*\d{3,4}[^,;|]{0,20}|amd\s*radeon[^,;|]{0,25}|intel\s+(?:iris\s*xe|uhd\s*graphics))/i)
  if (gpu) specs.graphics = gpu[1].trim()
  const os = text.match(/windows\s*1[01](?:\s*(?:pro|home))?/i)
  if (os) specs.operating_system = os[0]
  return specs
}

function categoryOf(text) {
  const t = text.toLowerCase()
  if (/tv|television|oled|qled/.test(t)) return 'tvs-displays'
  if (/monitor|display/.test(t)) return 'monitors'
  if (/ssd|nvme|hard drive|memory card/.test(t)) return 'storage-devices'
  if (/router|switch|network/.test(t)) return 'networking-equipment'
  if (/mouse|keyboard|headset|webcam|charger|printer|bag|accessory/.test(t)) return 'computer-accessories'
  if (/workstation|precision|desktop|tower/.test(t)) return 'workstations'
  return 'laptops'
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
  const imgRe = /<img[^>]+src=["']([^"']+)["']/gi
  let m
  while ((m = imgRe.exec(html)) && images.length < 6) {
    try { images.push(new URL(m[1], url).href) } catch { /* ignore */ }
  }
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
  return { title, description, images: Array.from(new Set(images)).slice(0, 6), text }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname === '/api/discover' && request.method === 'POST') {
      if (!env.SERPER_API_KEY) {
        return Response.json({ error: 'SERPER_API_KEY is not configured on the server.' }, { status: 503 })
      }
      let name = ''
      try { name = String((await request.json()).name || '').trim() } catch { /* ignore */ }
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
          .map((r) => ({ ...r, score: scoreMatch(name, r) }))
          .sort((a, b) => b.score - a.score)
        const best = ranked[0]
        if (!best || best.score < 0.35) {
          return Response.json({ error: 'No confident match found.', confidence: best ? Math.round(best.score * 100) : 0 }, { status: 404 })
        }

        const page = await fetchPage(best.link)
        if (!page) return Response.json({ error: 'Source page could not be read.' }, { status: 502 })

        const title = page.title || best.title
        const specs = extractSpecs(`${title} ${page.text.slice(0, 20000)}`)
        const brand = (title.match(/^(hp|dell|lenovo|asus|acer|samsung|apple|msi|logitech|jbl|sony|canon|epson)\b/i) || [])[1] || null
        const queryModel = modelOf(name)
        const titleModel = modelOf(title)
        const conflicts = queryModel && titleModel && queryModel !== titleModel && !queryModel.includes(titleModel) && !titleModel.includes(queryModel)
        const missing = ['processor_model','ram','storage_capacity','screen_size'].filter((k) => !specs[k])

        return Response.json({
          title,
          brand: brand ? brand.toUpperCase() : null,
          categorySlug: categoryOf(`${title} ${name}`),
          description: page.description,
          image: page.images[0] || null,
          images: page.images,
          specs,
          sourceUrl: best.link,
          confidence: Math.round(best.score * 100),
          missingFields: missing,
          conflicts: conflicts ? ['Model in title differs from the supplied name'] : [],
        })
      } catch (err) {
        return Response.json({ error: err instanceof Error ? err.message : 'Discovery failed.' }, { status: 500 })
      }
    }
    return env.ASSETS.fetch(request)
  },
}