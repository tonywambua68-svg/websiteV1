import { useEffect, useState } from 'react'
import { getSupabase } from '@/lib/supabase'
import type { Brand, Category } from '@/lib/domain'
import { CORE_CATEGORIES, LEGACY_CATEGORY_MAP, normalizeCategorySlug } from '@/lib/categories'

export interface NavChild {
  id: string
  name: string
  slug: string
}

export interface Department {
  id: string
  name: string
  slug: string
  description: string
  image_url: string | null
  children: NavChild[]
  brands: string[]
  count: number
  minPrice: number
  maxPrice: number
}

export interface CategoryNav {
  departments: Department[]
  brands: Brand[]
  loading: boolean
}

interface ProductStat {
  category_slug: string
  brand_name: string | null
  selling_price: number
}

let cache: CategoryNav | null = null
let inflight: Promise<CategoryNav> | null = null

export function clearCategoryNavCache() {
  cache = null
}

function buildFallbackDepartments(): Department[] {
  return CORE_CATEGORIES.map((c) => ({
    id: c.slug,
    name: c.name,
    slug: c.slug,
    description: c.description,
    image_url: null,
    children: [],
    brands: [],
    count: 0,
    minPrice: 0,
    maxPrice: 0,
  }))
}

async function loadNav(): Promise<CategoryNav> {
  const supabase = getSupabase()
  if (!supabase) return { departments: buildFallbackDepartments(), brands: [], loading: false }

  const [catRes, brandRes, prodRes] = await Promise.all([
    supabase.from('categories').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
    supabase.from('brands').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
    supabase.from('catalogue_products').select('category_slug, brand_name, selling_price'),
  ])

  const categories = (catRes.data as Category[]) || []
  const brands = (brandRes.data as Brand[]) || []
  const stats = (prodRes.data as ProductStat[]) || []

  // Aggregate product stats by normalized canonical category slug so nothing floats uncounted.
  const bySlug = new Map<string, { brands: Set<string>; count: number; min: number; max: number }>()
  for (const p of stats) {
    const key = normalizeCategorySlug(p.category_slug)
    const entry = bySlug.get(key) || { brands: new Set<string>(), count: 0, min: Infinity, max: 0 }
    entry.count += 1
    if (p.brand_name) entry.brands.add(p.brand_name)
    if (typeof p.selling_price === 'number') {
      entry.min = Math.min(entry.min, p.selling_price)
      entry.max = Math.max(entry.max, p.selling_price)
    }
    bySlug.set(key, entry)
  }

  // Filter out cluttered/redundant legacy categories even if still active in DB
  const legacySlugs = new Set(Object.keys(LEGACY_CATEGORY_MAP))
  const dbRoots = categories.filter((c) => !c.parent_id && !legacySlugs.has(c.slug))

  // Merge DB categories with CORE_CATEGORIES ordering & clean labels
  const dbBySlug = new Map(categories.map((c) => [c.slug, c]))
  const orderedRoots: Array<{ id: string; name: string; slug: string; description: string; image_url: string | null }> = []
  const seenSlugs = new Set<string>()

  for (const core of CORE_CATEGORIES) {
    const dbMatch = dbBySlug.get(core.slug)
    const stat = bySlug.get(core.slug)
    // Include core category if it exists & is active in DB, or has products, or DB has no categories yet
    if (dbMatch || (stat && stat.count > 0) || categories.length === 0) {
      seenSlugs.add(core.slug)
      orderedRoots.push({
        id: dbMatch?.id || core.slug,
        name: dbMatch?.name || core.name,
        slug: core.slug,
        description: dbMatch?.description || core.description,
        image_url: dbMatch?.image_url || null,
      })
    }
  }

  // Also include any custom non-legacy top-level categories the owner explicitly created
  for (const r of dbRoots) {
    if (!seenSlugs.has(r.slug)) {
      seenSlugs.add(r.slug)
      orderedRoots.push({
        id: r.id,
        name: r.name,
        slug: r.slug,
        description: r.description || '',
        image_url: r.image_url || null,
      })
    }
  }

  const departments: Department[] = orderedRoots.map((root) => {
    const children = categories
      .filter((c) => c.parent_id === root.id && !legacySlugs.has(c.slug))
      .map((c) => ({ id: c.id, name: c.name, slug: c.slug }))

    const slugs = [root.slug, ...children.map((c) => c.slug)]
    const brandSet = new Set<string>()
    let count = 0
    let min = Infinity
    let max = 0
    for (const s of slugs) {
      const e = bySlug.get(s)
      if (!e) continue
      count += e.count
      e.brands.forEach((b) => brandSet.add(b))
      if (e.min < min) min = e.min
      if (e.max > max) max = e.max
    }

    return {
      id: root.id,
      name: root.name,
      slug: root.slug,
      description: root.description,
      image_url: root.image_url,
      children,
      brands: Array.from(brandSet).sort((a, b) => a.localeCompare(b)),
      count,
      minPrice: count > 0 && Number.isFinite(min) ? min : 0,
      maxPrice: max,
    }
  })

  return { departments, brands, loading: false }
}

/**
 * Reusable, database-driven category navigation.
 * Fetches active categories, brands and per-category product stats once,
 * then shares the result across every consumer (mega menu, header, drawers).
 */
export function useCategoryNav(): CategoryNav {
  const [state, setState] = useState<CategoryNav>(cache || { departments: buildFallbackDepartments(), brands: [], loading: true })

  useEffect(() => {
    if (cache) {
      setState(cache)
      return
    }
    let active = true
    if (!inflight) {
      inflight = loadNav()
        .then((nav) => { cache = nav; return nav })
        .finally(() => { inflight = null })
    }
    inflight.then((nav) => { if (active) setState(nav) })
    return () => { active = false }
  }, [])

  return state
}

/** Build budget-band links from a department's real price range. */
export function budgetBands(dept: Department): Array<{ label: string; to: string }> {
  if (dept.count === 0) return []
  const base = `/shop?category=${dept.slug}`
  const bands: Array<{ label: string; to: string }> = []
  const mid = 60000
  const high = 100000
  if (dept.minPrice < mid) bands.push({ label: 'Under KSh 60,000', to: `${base}&max=60000` })
  if (dept.maxPrice > mid) {
    bands.push({ label: 'KSh 60,000 – 100,000', to: `${base}&min=60000&max=100000` })
  }
  if (dept.maxPrice > high) bands.push({ label: 'Above KSh 100,000', to: `${base}&min=100000` })
  return bands
}
