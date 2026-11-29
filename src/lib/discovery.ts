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
}

const ENDPOINT = (import.meta as unknown as { env: Record<string, string | undefined> }).env.VITE_DISCOVERY_ENDPOINT

export async function discoverProduct(name: string): Promise<DiscoveryResult | null> {
  if (!ENDPOINT) return null
  const response = await fetch(ENDPOINT, {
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
  }
}

export function discoveryConfigured(): boolean {
  return Boolean(ENDPOINT)
}