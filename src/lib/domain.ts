export type StaffRole =
  | 'owner'
  | 'manager'
  | 'product_researcher'
  | 'inventory_assistant'
  | 'sales_assistant'
  | 'customer'

export interface Profile {
  id: string
  full_name: string
  email: string | null
  phone: string | null
  avatar_url: string | null
  role: StaffRole
  account_status: 'active' | 'suspended'
  created_at: string
  updated_at: string
}

export interface Category {
  id: string
  parent_id: string | null
  name: string
  slug: string
  description: string
  menu_group: string
  sort_order: number
  is_active: boolean
  image_url?: string | null
  seo_title: string | null
  seo_description: string | null
  seo_focus_keyword: string | null
  seo_social_title: string | null
  seo_social_description: string | null
}

export interface Brand {
  id: string
  name: string
  slug: string
  is_active: boolean
  sort_order: number
}

export interface CatalogueImage {
  url: string
  alt: string
}

export interface CatalogueVariant {
  id: string
  label: string
  selling_price: number
  ram: string | null
  storage_capacity: string | null
}

export type Availability = 'in_stock' | 'supplier' | 'unavailable'

export interface CatalogueProduct {
  id: string
  slug: string
  name: string
  model: string | null
  description: string
  selling_price: number
  comparison_price: number | null
  reference_price_basis: string | null
  collections: string[] | null
  featured: boolean
  laptop_condition: string
  warranty: string | null
  processor_manufacturer: string | null
  processor_model: string | null
  processor_generation: string | null
  ram: string | null
  ram_type: string | null
  storage_capacity: string | null
  storage_type: string | null
  screen_size: string | null
  screen_resolution: string | null
  graphics: string | null
  operating_system: string | null
  keyboard_layout: string | null
  battery_condition: string | null
  weight: string | null
  colour: string | null
  seo_title: string | null
  seo_description: string | null
  seo_focus_keyword: string | null
  seo_secondary_keywords: string | null
  seo_social_title: string | null
  seo_social_description: string | null
  publication_status: string
  published_at: string | null
  created_at: string
  brand_name: string | null
  brand_slug: string | null
  category_name: string
  category_slug: string
  menu_group: string
  owned_available: number
  supplier_available: number
  availability: Availability
  image_url: string | null
  images: CatalogueImage[]
  variants: CatalogueVariant[]
  extra_specs: Record<string, string>
  search_text: string
  rating?: number | null
  review_count?: number | null
}

export interface PublicSettings {
  business_name: string
  tagline: string
  currency: string
  timezone: string
  whatsapp_e164: string
  store_email: string
  store_location: string
  ga_measurement_id: string
  gsc_verification: string
  social_x_url: string
  social_facebook_url: string
  payment_announcement_enabled: string
  payment_announcement_title: string
  payment_announcement_body: string
  menu_links: string
}

export interface DeliveryZone {
  id: string
  name: string
  counties: string[]
  towns: string[]
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface DeliveryRate {
  id: string
  zone_id: string
  min_order: number
  max_order: number | null
  rate_kes: number
  cod_eligible: boolean
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface DeliveryManagementSettings {
  coordination_fee_enabled: boolean
  coordination_fee_default_kes: number
  outside_nairobi_manual_only: boolean
}

export interface OrderDeliveryFields {
  rider_quotation_kes: number | null
  coordination_fee_kes: number
  delivery_fee_override_kes: number | null
  delivery_fee_confirmed_by_customer: boolean
  delivery_confirmed_at: string | null
  delivery_notes: string | null
  delivery_status: string | null
  is_outside_nairobi: boolean
}

export interface ShopQuery {
  q?: string
  category?: string
  brand?: string
  min?: string
  max?: string
  processor?: string
  ram?: string
  storage?: string
  condition?: string
  availability?: string
  offers?: string
  featured?: string
  sort?: string
  page?: string
  pageSize?: number
}

import { getCategoryMeta, normalizeCategorySlug } from '@/lib/categories'

export const PAGE_SIZE = 24

export function asCatalogue(row: Record<string, unknown>): CatalogueProduct {
  const images = Array.isArray(row.images) ? row.images : []
  const variants = Array.isArray(row.variants) ? row.variants : []
  const specs = row.extra_specs && typeof row.extra_specs === 'object' ? row.extra_specs : {}
  const rawCatSlug = String(row.category_slug || '')
  const canonicalSlug = normalizeCategorySlug(rawCatSlug)
  const catMeta = getCategoryMeta(canonicalSlug)
  return {
    ...(row as unknown as CatalogueProduct),
    category_slug: canonicalSlug,
    category_name: catMeta.slug === canonicalSlug ? catMeta.name : String(row.category_name || catMeta.name),
    selling_price: Number(row.selling_price),
    comparison_price: row.comparison_price == null ? null : Number(row.comparison_price),
    reference_price_basis: (row.reference_price_basis as string) || null,
    collections: Array.isArray(row.collections) ? (row.collections as string[]) : null,
    owned_available: Number(row.owned_available ?? 0),
    supplier_available: Number(row.supplier_available ?? 0),
    images: images as CatalogueProduct['images'],
    variants: variants as CatalogueProduct['variants'],
    extra_specs: specs as Record<string, string>,
  }
}

export const CONDITION_OPTIONS = [
  'new',
  'refurbished',
] as const

export interface BlogCategory {
  id: string
  name: string
  slug: string
  description: string
  seo_title: string | null
  seo_description: string | null
  seo_focus_keyword: string | null
  seo_social_title: string | null
  seo_social_description: string | null
  sort_order: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface BlogFaqItem {
  question: string
  answer: string
}

export interface BlogArticle {
  id: string
  title: string
  slug: string
  excerpt: string
  content: string
  featured_image_url: string | null
  featured_image_alt: string | null
  category_id: string | null
  category: BlogCategory | null
  author_id: string | null
  author_name: string | null
  is_featured: boolean
  tags: string[]
  faq: BlogFaqItem[]
  related_product_ids: string[]
  reading_minutes: number | null
  seo_title: string | null
  seo_description: string | null
  seo_focus_keyword: string | null
  seo_secondary_keywords: string | null
  seo_social_title: string | null
  seo_social_description: string | null
  publication_status: 'draft' | 'published' | 'archived' | 'scheduled'
  published_at: string | null
  scheduled_at: string | null
  created_at: string
  updated_at: string
}
