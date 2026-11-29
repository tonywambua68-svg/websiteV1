export interface DiscoveryResult {
  title: string
  brand: string | null
  categorySlug: string
  description: string | null
  image: string | null
  images: string[]
  specs: Record<string, string>
  sourceUrl: string
  confidence: number
  missingFields?: string[]
  conflicts?: string[]
  flags?: string[]
}

export async function discoverProduct(name: string): Promise<DiscoveryResult | null> {
  try {
    const response = await fetch('/api/discover', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    })
    if (!response.ok) return null
    const data = (await response.json()) as Partial<DiscoveryResult>
    if (!data || !data.title || !data.sourceUrl) return null
    return {
      title: data.title,
      brand: data.brand ?? null,
      categorySlug: data.categorySlug || 'laptops',
      description: data.description ?? null,
      image: data.image ?? null,
      images: Array.isArray(data.images) ? data.images : [],
      specs: data.specs && typeof data.specs === 'object' ? data.specs : {},
      sourceUrl: data.sourceUrl,
      confidence: Math.max(0, Math.min(100, Number(data.confidence) || 0)),
      missingFields: Array.isArray(data.missingFields) ? data.missingFields : [],
      conflicts: Array.isArray(data.conflicts) ? data.conflicts : [],
      flags: Array.isArray(data.flags) ? data.flags : [],
    }
  } catch {
    return null
  }
}

export function discoveryConfigured(): boolean {
  return true
}