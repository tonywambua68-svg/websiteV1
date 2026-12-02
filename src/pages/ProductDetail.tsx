import { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom'
import { useProductStore } from '@/store/productStore'
import { useCartStore } from '@/store/cartStore'
import { useWishlistStore } from '@/store/wishlistStore'
import { useAuthStore } from '@/store/authStore'
import { usePageMeta } from '@/components/Analytics'
import { useSettingsStore } from '@/store/settingsStore'
import type { CatalogueProduct } from '@/lib/domain'
import { getSupabase } from '@/lib/supabase'
import ProductRow from '@/components/ProductRow/ProductRow'
import type { ProductRowItem } from '@/components/ProductRow/ProductCard'
import RecentlyViewed, { recordRecentlyViewed } from '@/components/RecentlyViewed'
import { formatKES, whatsappHref, clampQuantity, availableUnits } from '@/lib/commerce'
import { KENYA_COUNTIES } from '@/lib/kenyaCounties'
import DOMPurify from 'dompurify'
import parse from 'html-react-parser'
import {
  Heart,
  ShoppingCart,
  Truck,
  ShieldCheck,
  CheckCircle2,
  Phone,
  ArrowLeft,
  Minus,
  Plus,
  Share2,
  Star,
  User,
  Flag,
  MapPin,
  Store,
  RotateCcw,
  X,
  MessageSquare,
  CreditCard,
  Send,
  Tag,
  Zap,
  Home,
  ChevronRight,
  ThumbsUp,
  ThumbsDown,
} from 'lucide-react'

const PLACEHOLDER = '/images/products/laptop-placeholder.svg'

function toRowItem(p: CatalogueProduct): ProductRowItem {
  return {
    id: p.id,
    name: p.name,
    price: p.selling_price,
    old_price: p.comparison_price ?? 0,
    rating: (p as { rating?: number }).rating ?? 0,
    reviews: (p as { review_count?: number }).review_count ?? 0,
    image: p.image_url ?? '',
    link: `/product/${p.slug}`,
  }
}

export default function ProductDetail() {
  const supportPhone = useSettingsStore((state) => state.settings.whatsapp_e164)
  const { user } = useAuthStore()
  const { slug, id } = useParams<{ slug?: string; id?: string }>()
  const identifier = slug || id
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const buyIntent = searchParams.get('buy') === '1'
  const buyHandled = useRef(false)

  const { fetchProductBySlug, fetchRelated } = useProductStore()
  const addItem = useCartStore((state) => state.addItem)
  const inWishlist = useWishlistStore((state) => (identifier ? state.has(identifier) : false))
  const toggleWishlist = useWishlistStore((state) => state.toggle)

  const [product, setProduct] = useState<CatalogueProduct | null>(null)
  const [related, setRelated] = useState<CatalogueProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [quantity, setQuantity] = useState(1)
  const [feedback, setFeedback] = useState<string | null>(null)

  // Gallery
  const [mainImg, setMainImg] = useState(0)
  const [zoomOpen, setZoomOpen] = useState(false)

  // Reviews
  const [reviews, setReviews] = useState<Array<{ id: string; rating: number; body: string; created_at: string; profiles?: { full_name: string | null } | null }>>([])
  const [avgRating, setAvgRating] = useState(0)
  const [reviewCount, setReviewCount] = useState(0)
  const [userReview, setUserReview] = useState<{ id: string; rating: number; body: string; status: string } | null>(null)
  const [reviewRating, setReviewRating] = useState(0)
  const [hoverRating, setHoverRating] = useState(0)
  const [reviewBody, setReviewBody] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)
  const [reviewFeedback, setReviewFeedback] = useState<string | null>(null)
  const [canReview, setCanReview] = useState<boolean | null>(null)

  // Enquire / request a call
  const [enqName, setEnqName] = useState('')
  const [enqPhone, setEnqPhone] = useState('')
  const [enqMessage, setEnqMessage] = useState('')
  const [submittingEnq, setSubmittingEnq] = useState(false)
  const [enqFeedback, setEnqFeedback] = useState<string | null>(null)

  // Report incorrect product information
  const [reportOpen, setReportOpen] = useState(false)
  const [reportReason, setReportReason] = useState('spec')
  const [reportDetails, setReportDetails] = useState('')
  const [reportName, setReportName] = useState('')
  const [reportContact, setReportContact] = useState('')
  const [reportState, setReportState] = useState<'idle' | 'sending' | 'done'>('idle')
  const [reportError, setReportError] = useState<string | null>(null)

  // Tabs
  const [activeTab, setActiveTab] = useState<'description' | 'specifications' | 'reviews'>('description')
  const [specsExpanded, setSpecsExpanded] = useState(false)
  const [specTemplate, setSpecTemplate] = useState<Array<{ key: string; label: string }>>([])

  // Delivery location
  const [deliveryCounty, setDeliveryCounty] = useState('Nairobi')
  const [deliveryArea, setDeliveryArea] = useState('')
  const [deliveryInfo, setDeliveryInfo] = useState<{
    supported: boolean
    fee: number
    zone: string | null
    message: string | null
    cod: boolean
    method: string | null
  } | null>(null)
  const [deliveryLoading, setDeliveryLoading] = useState(false)

  // Flash sale
  const [flashSale, setFlashSale] = useState<{
    promo_price: number
    ends_at: string
    stock_limit: number | null
    units_sold: number
  } | null>(null)

  // Sticky sidebar state
  const [isSidebarSticky, setIsSidebarSticky] = useState(false)
  const sidebarRef = useRef<HTMLDivElement>(null)
  const mainContentRef = useRef<HTMLDivElement>(null)

  const pageTitle = product ? (product.seo_title || product.name) : 'Product · OREMITECH'
  const pageDescription = product ? (product.seo_description || product.description || '') : ''
  usePageMeta(pageTitle, pageDescription)

  useEffect(() => {
    if (!product?.category_slug) { setSpecTemplate([]); return }
    let active = true
    const supabase = getSupabase()
    if (!supabase) return
    supabase.from('spec_templates').select('fields, categories!inner(slug)').eq('categories.slug', product.category_slug).eq('is_active', true).limit(1).maybeSingle()
      .then(({ data }) => { if (active) setSpecTemplate((data?.fields as Array<{ key: string; label: string }>) || []) })
    return () => { active = false }
  }, [product?.category_slug])

  useEffect(() => {
    let isMounted = true
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setMainImg(0)
    if (!identifier) {
      setLoading(false)
      return
    }
    setLoading(true)
    fetchProductBySlug(identifier).then(async (found) => {
      if (!isMounted) return
      setProduct(found)
      if (found) {
        recordRecentlyViewed(found.id)
        const supabase = getSupabase()
        if (supabase) {
          const nowIso = new Date().toISOString()
          supabase
            .from('flash_sales')
            .select('promo_price, ends_at, stock_limit, units_sold')
            .eq('product_id', found.id)
            .eq('is_active', true)
            .lte('starts_at', nowIso)
            .gt('ends_at', nowIso)
            .order('created_at', { ascending: false })
            .limit(1)
            .then(({ data }) => {
              if (isMounted) setFlashSale(data && data[0] ? (data[0] as typeof flashSale) : null)
            })
        }
        fetchRelated(found).then((rel) => {
          if (isMounted) setRelated(rel)
        })
        await loadReviews(found.id)
      }
      setLoading(false)
    })
    return () => {
      isMounted = false
    }
  }, [identifier, fetchProductBySlug, fetchRelated])

  // Delivery fee calculation
  useEffect(() => {
    if (!product || !deliveryArea.trim()) {
      setDeliveryInfo(null)
      return
    }
    const supabase = getSupabase()
    if (!supabase) return
    let active = true
    setDeliveryLoading(true)
    supabase.functions
      .invoke('get-delivery-fees', {
        body: { county: deliveryCounty, town: deliveryArea.trim(), subtotal: product.selling_price },
      })
      .then(({ data, error }) => {
        if (!active) return
        if (error || !data) {
          setDeliveryInfo({ supported: false, fee: 0, zone: null, message: 'Delivery is temporarily unavailable. Please try again later.', cod: false, method: null })
        } else {
          setDeliveryInfo({
            supported: data.supported ?? false,
            fee: data.delivery_fee ?? 0,
            zone: data.zone_name ?? null,
            message: data.message ?? null,
            cod: data.cod_eligible ?? false,
            method: data.delivery_method ?? null,
          })
        }
      })
      .catch(() => {
        if (active) setDeliveryInfo({ supported: false, fee: 0, zone: null, message: 'Delivery is temporarily unavailable.', cod: false, method: null })
      })
      .finally(() => {
        if (active) setDeliveryLoading(false)
      })
    return () => {
      active = false
    }
  }, [product, deliveryCounty, deliveryArea])

  // Sticky sidebar observer
  useEffect(() => {
    const sidebar = sidebarRef.current
    const mainContent = mainContentRef.current
    if (!sidebar || !mainContent) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsSidebarSticky(!entry.isIntersecting)
      },
      { rootMargin: '0px', threshold: 0 }
    )

    observer.observe(mainContent)
    return () => observer.disconnect()
  }, [])

  // Resume "Buy Now" after login
  useEffect(() => {
    if (!buyIntent || !user || !product || buyHandled.current) return
    const max = availableUnits(product.owned_available, product.supplier_available)
    if (max <= 0) return
    buyHandled.current = true
    addItem(product, 1).then((ok) => {
      if (ok) navigate('/checkout')
      else navigate('/cart')
    })
  }, [buyIntent, user, product, addItem, navigate])

  const loadReviews = async (productId: string) => {
    const supabase = getSupabase()
    if (!supabase) return
    try {
      const [publishedRes, ownRes] = await Promise.all([
        supabase
          .from('product_reviews')
          .select(`id, rating, body, created_at, profiles(full_name)`)
          .eq('product_id', productId)
          .eq('status', 'published')
          .order('created_at', { ascending: false }),
        user
          ? supabase.from('product_reviews').select('id, rating, body, status').eq('product_id', productId).eq('user_id', user.id).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ])
      if (publishedRes.error) throw publishedRes.error
      const rows = (publishedRes.data ?? []) as unknown as Array<{ id: string; rating: number; body: string; created_at: string; profiles?: { full_name: string | null } | null }>
      setReviews(rows)
      setReviewCount(rows.length)
      setAvgRating(rows.length > 0 ? Math.round((rows.reduce((s, r) => s + r.rating, 0) / rows.length) * 10) / 10 : 0)
      if (ownRes && !ownRes.error && ownRes.data) setUserReview(ownRes.data as { id: string; rating: number; body: string; status: string })
      if (user) {
        const { data: eligible, error: eligErr } = await supabase.rpc('has_purchased_product', { p_product_id: productId })
        if (!eligErr) setCanReview(Boolean(eligible))
      }
    } catch (err: any) {
      setReviewFeedback(`Could not load reviews: ${err.message}`)
    }
  }

  // SEO meta tags
  useEffect(() => {
    if (!product) return
    const head = document.head
    const baseUrl = window.location.origin
    const productUrl = `${baseUrl}/product/${product.slug}`
    const title = product.seo_title || `${product.name} · OREMITECH`
    const description = product.seo_description || product.description || ''
    const imageUrl = product.images?.[0]?.url || product.image_url || ''
    head.querySelectorAll('[data-seo]').forEach((el) => el.remove())
    const addMeta = (name: string, content: string, property?: boolean) => {
      const meta = document.createElement('meta')
      meta.setAttribute('data-seo', 'true')
      if (property) meta.setAttribute('property', name)
      else meta.setAttribute('name', name)
      meta.setAttribute('content', content)
      head.appendChild(meta)
    }
    document.title = title
    const existingCanonical = head.querySelector('link[rel="canonical"][data-seo]')
    if (!existingCanonical) {
      const link = document.createElement('link')
      link.setAttribute('rel', 'canonical')
      link.setAttribute('href', productUrl)
      link.setAttribute('data-seo', 'true')
      head.appendChild(link)
    }
    addMeta('description', description)
    addMeta('robots', 'index,follow')
    addMeta('og:type', 'product', true)
    addMeta('og:title', product.seo_social_title || title, true)
    addMeta('og:description', product.seo_social_description || description, true)
    addMeta('og:url', productUrl, true)
    if (imageUrl) addMeta('og:image', imageUrl, true)
    addMeta('og:price:amount', String(product.selling_price), true)
    addMeta('og:price:currency', 'KES', true)
    addMeta('product:price:amount', String(product.selling_price), true)
    addMeta('product:price:currency', 'KES', true)
    addMeta('product:availability', product.availability, true)
    const jsonLd = document.createElement('script')
    jsonLd.setAttribute('type', 'application/ld+json')
    jsonLd.setAttribute('data-seo', 'true')
    const offerAvailability =
      product.availability === 'in_stock'
        ? 'https://schema.org/InStock'
        : product.availability === 'supplier'
          ? 'https://schema.org/LimitedAvailability'
          : 'https://schema.org/OutOfStock'
    const structuredData: Record<string, unknown> = {
      '@context': 'https://schema.org/',
      '@type': 'Product',
      name: product.name,
      image: imageUrl || null,
      description: description || null,
      brand: { '@type': 'Brand', name: product.brand_name || null },
      offers: { '@type': 'Offer', price: String(product.selling_price), priceCurrency: 'KES', availability: offerAvailability, url: productUrl },
    }
    if (product.comparison_price && product.comparison_price > product.selling_price) {
      structuredData.aggregateOffer = { '@type': 'AggregateOffer', lowPrice: String(product.selling_price), highPrice: String(product.comparison_price), priceCurrency: 'KES' }
    }
    jsonLd.textContent = JSON.stringify(structuredData)
    head.appendChild(jsonLd)
    return () => {
      head.querySelectorAll('[data-seo]').forEach((el) => el.remove())
    }
  }, [product])

  if (loading) {
    return (
      <div className="wrap py-8">
        {/* Header skeleton */}
        <div className="mb-8 animate-pulse">
          <div className="h-6 w-48 bg-muted/50 rounded mb-2" />
          <div className="h-4 w-64 bg-muted/50 rounded" />
        </div>
        {/* Gallery + Info skeleton */}
        <div className="grid gap-8 lg:grid-cols-[1fr_420px_360px]">
          {/* Gallery skeleton */}
          <div className="lg:col-span-1">
            <div className="aspect-square rounded-xl border border-line bg-muted/50 mb-3" />
            <div className="flex gap-2">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="w-20 rounded-lg border border-line bg-muted/50 shrink-0" />
              ))}
            </div>
          </div>
          {/* Info skeleton */}
          <div className="lg:col-span-1 space-y-4">
            <div className="h-4 w-32 bg-muted/50 rounded" />
            <div className="h-8 w-full bg-muted/50 rounded" />
            <div className="flex items-center gap-2">
              <div className="h-5 w-20 bg-muted/50 rounded" />
              <div className="h-5 w-24 bg-muted/50 rounded" />
            </div>
            <div className="h-10 w-32 bg-muted/50 rounded" />
            <div className="h-12 w-full bg-muted/50 rounded" />
            <div className="h-12 w-48 bg-primary/10 rounded animate-pulse" />
          </div>
          {/* Sidebar skeleton */}
          <div className="lg:col-span-1">
            <div className="h-fit sticky top-24 rounded-xl border border-line bg-white p-5 shadow-sm space-y-4 animate-pulse">
              <div className="h-10 w-full bg-muted/50 rounded" />
              <div className="h-10 w-full bg-muted/50 rounded" />
              <div className="h-10 w-full bg-muted/50 rounded" />
              <div className="h-10 w-full bg-muted/50 rounded" />
              <div className="h-12 w-full bg-primary/10 rounded" />
            </div>
          </div>
        </div>
        {/* Description/Tabs skeleton */}
        <div className="mt-8 space-y-4 animate-pulse">
          <div className="flex gap-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-8 w-24 bg-muted/50 rounded" />
            ))}
          </div>
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-6 w-full bg-muted/50 rounded" />
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (!product) {
    return (
      <div className="jumia-page py-16">
        <div className="wrap text-center">
          <h1 className="text-2xl font-bold text-[#313133]">Product Not Found</h1>
          <p className="mt-2 text-[#75757A]">The requested product could not be found or may no longer be available.</p>
          <Link to="/shop" className="jumia-btn-primary mt-6 inline-flex">
            <ShoppingCart className="h-5 w-5 mr-2" />
            Browse All Products
          </Link>
        </div>
      </div>
    )
  }

  const maxStock = availableUnits(product.owned_available, product.supplier_available)
  const isAvailable = maxStock > 0
  const images = product.images?.length > 0
    ? product.images.map((img) => ({ url: img.url, alt: img.alt || product.name }))
    : [{ url: product.image_url || PLACEHOLDER, alt: product.name }]
  const activeImg = images[mainImg] || images[0]
  const discountPercent = product.comparison_price && product.comparison_price > product.selling_price
    ? Math.round((1 - product.selling_price / product.comparison_price) * 100)
    : 0

  const handleAddToCart = async () => {
    if (!isAvailable) return
    const success = await addItem(product, quantity)
    if (success) {
      setFeedback(`Added ${quantity} item(s) to your cart!`)
      setTimeout(() => setFeedback(null), 3500)
    } else {
      setFeedback('Unable to add item. Check available stock.')
    }
  }

  const handleBuyNow = async () => {
    if (!isAvailable) return
    if (!user) {
      navigate('/login', { state: { from: `/product/${product.slug}?buy=1` } })
      return
    }
    const success = await addItem(product, quantity)
    if (success) navigate('/checkout')
  }

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault()
    setReportError(null)
    if (!product) return
    setReportState('sending')
    const supabase = getSupabase()
    if (!supabase) { setReportError('Database not configured.'); setReportState('idle'); return }
    const { error } = await supabase.from('product_reports').insert({
      product_id: product.id,
      reason: reportReason,
      details: reportDetails.trim() || null,
      name: reportName.trim() || null,
      contact: reportContact.trim() || null,
    })
    if (error) { setReportError(error.message); setReportState('idle'); return }
    setReportState('done')
  }

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({ title: product.name, url: window.location.href }).catch(() => {})
    } else {
      navigator.clipboard.writeText(window.location.href)
      setFeedback('Link copied!')
      setTimeout(() => setFeedback(null), 2000)
    }
  }

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) { setReviewFeedback('Please sign in to leave a review.'); return }
    if (userReview) { setReviewFeedback('You have already submitted a review for this product.'); return }
    if (!reviewRating || reviewRating < 1 || reviewRating > 5) { setReviewFeedback('Please select a rating between 1 and 5 stars.'); return }
    if (!reviewBody || reviewBody.trim().length < 2) { setReviewFeedback('Please write a short review (2+ characters).'); return }
    const supabase = getSupabase()
    if (!supabase) return
    setSubmittingReview(true)
    setReviewFeedback(null)
    try {
      const { error } = await supabase.from('product_reviews').insert({ product_id: product!.id, user_id: user.id, rating: reviewRating, body: reviewBody.trim() })
      if (error) throw error
      setReviewFeedback('Thanks! Your review is pending approval before it appears.')
      setReviewRating(0)
      setReviewBody('')
      setUserReview({ id: '', rating: reviewRating, body: reviewBody.trim(), status: 'pending' })
      await loadReviews(product!.id)
    } catch (err: any) {
      setReviewFeedback(`Could not submit review: ${err.message}`)
    } finally {
      setSubmittingReview(false)
    }
  }

  const handleSubmitEnquiry = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!enqName || enqName.trim().length < 2) { setEnqFeedback('Please enter your name.'); return }
    if (!enqMessage || enqMessage.trim().length < 5) { setEnqFeedback('Please write a short message (5+ characters).'); return }
    const supabase = getSupabase()
    if (!supabase) return
    setSubmittingEnq(true)
    setEnqFeedback(null)
    try {
      const { error } = await supabase.from('customer_inquiries').insert({ name: enqName.trim(), phone: enqPhone.trim() || null, message: enqMessage.trim(), product_id: product!.id })
      if (error) throw error
      setEnqFeedback('Your enquiry has been logged. We\'ll contact you shortly.')
      setEnqName(''); setEnqPhone(''); setEnqMessage('')
    } catch (err: any) {
      setEnqFeedback(`Could not log enquiry: ${err.message}`)
    } finally {
      setSubmittingEnq(false)
    }
  }

  const waText = `Hello OREMITECH, I am interested in: ${product.name} (Price: ${formatKES(product.selling_price)}). Is it currently available for delivery?`
  const waLink = supportPhone ? whatsappHref(supportPhone, waText) : null

  const stockLabel = !isAvailable ? 'Out of stock' : maxStock <= 3 ? `Only ${maxStock} left` : 'In stock'
  const stockColor = !isAvailable ? 'text-[#EB5757]' : maxStock <= 3 ? 'text-[#F68B1E]' : 'text-[#27AE60]'

  const fallbackSpecs: Record<string, string> = {
    processor_model: product.processor_model || '',
    ram: product.ram ? `${product.ram} ${product.ram_type || ''}`.trim() : '',
    storage_capacity: product.storage_capacity ? `${product.storage_capacity} ${product.storage_type || ''}`.trim() : '',
    screen_size: product.screen_size || '',
    screen_resolution: product.screen_resolution || '',
    graphics: product.graphics || '',
    operating_system: product.operating_system || '',
    battery_condition: product.battery_condition || '',
    keyboard_layout: product.keyboard_layout || '',
    warranty: product.warranty || '',
    weight: product.weight || '',
    colour: product.colour || '',
  }
  const specs: Array<{ label: string; value: string }> = []
  if (product.brand_name) specs.push({ label: 'Brand', value: product.brand_name })
  if (specTemplate.length > 0) {
    for (const f of specTemplate) {
      const value = product.extra_specs?.[f.key] || fallbackSpecs[f.key] || ''
      if (value) specs.push({ label: f.label, value })
    }
  } else {
    if (product.operating_system) specs.push({ label: 'Operating System', value: product.operating_system })
    if (product.processor_model) specs.push({ label: 'Processor', value: product.processor_model })
    if (product.ram) specs.push({ label: 'RAM', value: `${product.ram} ${product.ram_type || ''}`.trim() })
    if (product.storage_capacity) specs.push({ label: 'Storage', value: `${product.storage_capacity} ${product.storage_type || ''}`.trim() })
    if (product.screen_size) specs.push({ label: 'Screen Size', value: product.screen_size })
    if (product.graphics) specs.push({ label: 'Graphics', value: product.graphics })
    if (product.battery_condition) specs.push({ label: 'Battery', value: product.battery_condition })
    if (product.keyboard_layout) specs.push({ label: 'Keyboard', value: product.keyboard_layout })
    if (product.warranty) specs.push({ label: 'Warranty', value: product.warranty })
    if (product.weight) specs.push({ label: 'Weight', value: product.weight })
    if (product.colour) specs.push({ label: 'Colour', value: product.colour })
  }

  // Delivery options for sidebar
  const deliveryOptions = [
    {
      id: 'express',
      icon: Zap,
      title: 'Express Delivery',
      subtitle: 'Fastest delivery option',
      fee: deliveryInfo?.fee || 0,
      date: 'Tomorrow, 9AM - 1PM',
      badge: 'Recommended',
      highlight: true,
    },
    {
      id: 'pickup',
      icon: Store,
      title: 'Pickup Station',
      subtitle: 'Collect from nearest station',
      fee: Math.max(0, (deliveryInfo?.fee || 200) - 100),
      date: 'Tomorrow, 10AM - 6PM',
      badge: 'Save KES 100',
      highlight: false,
    },
    {
      id: 'door',
      icon: Home,
      title: 'Door Delivery',
      subtitle: 'Delivered to your address',
      fee: deliveryInfo?.fee || 200,
      date: 'Tomorrow - Day after, 8AM - 8PM',
      badge: 'Standard',
      highlight: false,
    },
  ]

  return (
    <div className="jumia-page">
      {/* Main Content Grid */}
      <div className="wrap py-6">
        {/* Breadcrumb - Mobile only (desktop has it in header) */}
        <div className="md:hidden mb-4">
          <nav className="flex flex-wrap items-center gap-1 text-sm text-[#75757A]" aria-label="Breadcrumb">
            <Link to="/" className="hover:text-[#F68B1E]">Home</Link>
            <ChevronRight className="h-4 w-4" />
            <Link to="/shop" className="hover:text-[#F68B1E]">Shop</Link>
            <ChevronRight className="h-4 w-4" />
            <Link to={`/shop?category=${product.category_slug}`} className="hover:text-[#F68B1E]">{product.category_name}</Link>
            <ChevronRight className="h-4 w-4" />
            <span className="text-[#313133] truncate max-w-[200px]">{product.name}</span>
          </nav>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
          {/* LEFT COLUMN: Product Gallery */}
          <div className="lg:col-span-1">
            <div className="jumia-card p-4">
              {/* Main Image */}
              <div className="aspect-square relative overflow-hidden rounded-lg bg-[#F1F1F2] mb-4">
                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  className="w-full h-full"
                  aria-label="Zoom image"
                >
                  <img
                    src={activeImg.url}
                    alt={activeImg.alt}
                    className="w-full h-full object-contain p-4"
                    onError={(e) => { e.currentTarget.src = PLACEHOLDER }}
                  />
                </button>
                {flashSale && (
                  <div className="absolute top-3 left-3">
                    <span className="bg-[#EB5757] text-white text-xs font-bold px-2 py-1 rounded">
                      FLASH SALE
                    </span>
                  </div>
                )}
                {discountPercent > 0 && !flashSale && (
                  <div className="absolute top-3 left-3">
                    <span className="bg-[#F68B1E] text-white text-xs font-bold px-2 py-1 rounded">
                      -{discountPercent}%
                    </span>
                  </div>
                )}
              </div>

              {/* Thumbnail Carousel */}
              {images.length > 1 && (
                <div className="relative">
                  <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                    {images.map((img, i) => (
                      <button
                        key={`${img.url}-${i}`}
                        type="button"
                        onClick={() => setMainImg(i)}
                        aria-label={`View image ${i + 1}`}
                        className={`h-20 w-20 shrink-0 overflow-hidden rounded-lg border-2 bg-white p-1 ${
                          mainImg === i ? 'border-[#F68B1E]' : 'border-transparent hover:border-[#E0E0E0]'
                        }`}
                      >
                        <img src={img.url} alt="" loading="lazy" className="h-full w-full object-contain" onError={(e) => { e.currentTarget.src = PLACEHOLDER }} />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Social Share */}
              <div className="mt-4 flex items-center gap-3">
                <span className="text-sm text-[#75757A]">Share:</span>
                <div className="flex gap-2">
                  <button onClick={handleShare} className="p-2 rounded border border-[#E0E0E0] hover:bg-[#F1F1F2] transition-colors" aria-label="Share">
                    <Share2 className="h-5 w-5 text-[#75757A]" />
                  </button>
                  {waLink && (
                    <a href={waLink} target="_blank" rel="noreferrer" className="p-2 rounded border border-[#E0E0E0] hover:bg-[#F1F1F2] transition-colors" aria-label="Share on WhatsApp">
                      <MessageSquare className="h-5 w-5 text-[#25D366]" />
                    </a>
                  )}
                  <button className="p-2 rounded border border-[#E0E0E0] hover:bg-[#F1F1F2] transition-colors" aria-label="Share on Facebook">
                    <svg className="h-5 w-5 text-[#1877F2]" viewBox="0 0 24 24" fill="currentColor"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>
                  </button>
                  <button className="p-2 rounded border border-[#E0E0E0] hover:bg-[#F1F1F2] transition-colors" aria-label="Share on X">
                    <svg className="h-5 w-5 text-[#1DA1F2]" viewBox="0 0 24 24" fill="currentColor"><path d="M23 3a10.9 10.9 0 0 1-3.14 1.53 4.48 4.48 0 0 0-7.86 3v1A10.66 10.66 0 0 1 3 4s-4 9 5 13a11.64 11.64 0 0 1-7 2c9 5 20 0 20-11.5a4.5 4.5 0 0 0-.08-.83A7.72 7.72 0 0 0 23 3z"/></svg>
                  </button>
                </div>
              </div>

              {/* Report Button */}
              <button
                type="button"
                onClick={() => setReportOpen(true)}
                className="mt-3 w-full flex items-center justify-center gap-2 text-sm font-medium text-[#F68B1E] hover:text-[#E67700]"
              >
                <Flag className="h-4 w-4" />
                Report incorrect product information
              </button>
            </div>
          </div>

          {/* CENTER COLUMN: Product Info */}
          <div className="lg:col-span-1 min-w-0">
            <div className="jumia-card p-5">
              {/* Badges */}
              <div className="flex flex-wrap items-center gap-2 mb-3">
                {flashSale && (
                  <span className="bg-[#EB5757] text-white text-[10px] font-bold px-2 py-1 rounded">
                    Flash Sale
                  </span>
                )}
                <span className="bg-[#EBF5FB] text-[#1877F2] text-[10px] font-bold px-2 py-1 rounded">
                  {product.brand_name || 'Verified Tech'}
                </span>
                <span className="bg-[#F1F1F2] text-[#75757A] text-[10px] font-semibold px-2 py-1 rounded">
                  {product.laptop_condition === 'new' ? 'Brand New' : product.laptop_condition === 'refurbished' ? 'Certified Refurbished' : 'Open Box'}
                </span>
              </div>

              {/* Title & Wishlist */}
              <div className="flex items-start justify-between gap-3 mb-3">
                <h1 className="text-xl font-bold text-[#313133] leading-snug flex-1 pr-4">
                  {product.name}
                </h1>
                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  className={`p-2 rounded border transition-colors ${
                    inWishlist ? 'border-[#F68B1E] text-[#F68B1E] bg-[#FEF3E9]' : 'border-[#E0E0E0] text-[#75757A] hover:border-[#F68B1E] hover:text-[#F68B1E]'
                  }`}
                  aria-label={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
                >
                  <Heart className={`h-5 w-5 ${inWishlist ? 'fill-current' : ''}`} />
                </button>
              </div>

              {/* Subtitle */}
              <p className="text-sm text-[#75757A] mb-3 truncate">
                {product.brand_name} · {product.category_name}
              </p>

              {/* Rating */}
              <div className="flex items-center gap-2 mb-4">
                <div className="flex gap-0.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`h-5 w-5 ${s <= Math.round(avgRating) ? 'fill-[#F68B1E] text-[#F68B1E]' : 'text-[#E0E0E0]'}`}
                    />
                  ))}
                </div>
                <span className="font-bold text-[#313133]">{avgRating > 0 ? avgRating.toFixed(1) : 'New'}</span>
                <button
                  type="button"
                  onClick={() => setActiveTab('reviews')}
                  className="text-[#F68B1E] hover:underline text-sm font-medium"
                >
                  ({reviewCount} reviews)
                </button>
                <span className="jumia-badge-green ml-2">
                  <CheckCircle2 className="h-3 w-3 mr-1" /> Genuine Product
                </span>
              </div>

              {/* Price Block */}
              <div className="flex items-end gap-3 flex-wrap mb-4">
                <span className="jumia-price">
                  KES {product.selling_price.toLocaleString()}
                </span>
                {product.comparison_price && product.comparison_price > product.selling_price && (
                  <span className="jumia-old-price self-end">
                    KES {product.comparison_price.toLocaleString()}
                  </span>
                )}
                {discountPercent > 0 && (
                  <span className="jumia-discount-badge self-end">
                    -{discountPercent}%
                  </span>
                )}
              </div>

              {/* Flash Sale Countdown */}
              {flashSale && (() => {
                const left = flashSale.stock_limit ? Math.max(0, flashSale.stock_limit - flashSale.units_sold) : Math.max(0, maxStock)
                const limit = flashSale.stock_limit ?? Math.max(left, 1)
                const pct = Math.min(100, Math.round((left / limit) * 100))
                return (
                  <div className="mb-4 p-3 bg-[#FFF8F0] border border-[#F68B1E] rounded-lg">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-sm font-bold text-[#F68B1E]">Flash Sale</span>
                      <FlashCountdown endsAt={flashSale.ends_at} />
                    </div>
                    <div className="h-2 w-full bg-[#E0E0E0] rounded-full overflow-hidden">
                      <div className="h-full bg-[#F68B1E] rounded-full transition-all" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="mt-1 text-xs text-[#75757A]">{left > 0 ? `${left} items left at this price` : 'Sold out'}</p>
                  </div>
                )
              })()}

              {/* Quick Specs */}
              {specs.length > 0 && (
                <div className="mb-4">
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                    {(specsExpanded ? specs : specs.slice(0, 6)).map((s) => (
                      <div key={s.label} className="flex justify-between gap-2 border-b border-[#E0E0E0] pb-1">
                        <dt className="text-[#75757A] font-medium">{s.label}</dt>
                        <dd className="text-right font-medium text-[#313133]">{s.value}</dd>
                      </div>
                    ))}
                  </dl>
                  {specs.length > 6 && (
                    <button
                      type="button"
                      onClick={() => setSpecsExpanded((v) => !v)}
                      className="mt-2 text-sm font-medium text-[#F68B1E] hover:underline"
                    >
                      {specsExpanded ? 'See less' : 'See more specifications'}
                    </button>
                  )}
                </div>
              )}

              {/* Description Preview */}
              {product.description && (
                <div className="mb-4 pt-4 border-t border-[#E0E0E0]">
                  <h3 className="text-sm font-bold text-[#313133] mb-2">About this item</h3>
                  <div className="prose prose-sm max-w-none text-[#313133] line-clamp-4">
                    {parse(DOMPurify.sanitize(product.description))}
                  </div>
                </div>
              )}

              {/* Trust Indicators */}
              <div className="flex items-center gap-2 rounded-lg border border-[#F68B1E] bg-[#FEF3E9] p-3 mb-4">
                <ShieldCheck className="h-5 w-5 text-[#F68B1E] shrink-0" />
                <span className="text-sm font-semibold text-[#313133]">Pay easily with M-Pesa. Confirm payment on your phone.</span>
              </div>

              {/* WhatsApp CTA */}
              {waLink && (
                <a href={waLink} target="_blank" rel="noreferrer" className="jumia-btn-secondary w-full gap-2">
                  <Phone className="h-5 w-5 text-[#25D366]" />
                  Inquire via WhatsApp
                </a>
              )}

              {/* Main CTA Buttons */}
              <div className="mt-4 space-y-3">
                <div className="flex items-center gap-3">
                  <label className="text-sm font-bold text-[#75757A]">Qty</label>
                  <div className="flex items-center border border-[#E0E0E0] rounded-lg overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => clampQuantity(q - 1, maxStock))}
                      disabled={quantity <= 1}
                      className="h-12 w-12 flex items-center justify-center hover:bg-[#F1F1F2] disabled:opacity-40"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-5 w-5" />
                    </button>
                    <span className="w-12 text-center font-bold text-[#313133] border-x border-[#E0E0E0]">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => clampQuantity(q + 1, maxStock))}
                      disabled={quantity >= maxStock}
                      className="h-12 w-12 flex items-center justify-center hover:bg-[#F1F1F2] disabled:opacity-40"
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-5 w-5" />
                    </button>
                  </div>
                  <span className="text-sm text-[#75757A]">Max {Math.min(10, maxStock)}</span>
                </div>

                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={!isAvailable}
                  className="jumia-btn-primary w-full gap-2"
                >
                  <ShoppingCart className="h-5 w-5" />
                  Add to Cart
                </button>

                <button
                  type="button"
                  onClick={handleBuyNow}
                  disabled={!isAvailable}
                  className="jumia-btn-secondary w-full gap-2"
                >
                  Buy Now
                </button>

                {feedback && (
                  <div className="rounded-lg border border-[#F68B1E] bg-[#FEF3E9] p-2 text-center text-sm font-bold text-[#F68B1E]">
                    {feedback}
                  </div>
                )}
              </div>

              {/* Seller Info */}
              <div className="mt-6 pt-4 border-t border-[#E0E0E0] space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-[#75757A]">Sold by</span>
                  <span className="font-semibold text-[#313133]">OREMITECH SOLUTIONS</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-[#75757A]">Returns</span>
                  <Link to="/policies/returns" className="font-semibold text-[#F68B1E] hover:underline">Easy returns</Link>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-[#75757A]">Warranty</span>
                  <span className="font-semibold text-[#313133]">{product.warranty || 'See specifications'}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-[#75757A]">Payment</span>
                  <Link to="/policies/payment" className="font-semibold text-[#F68B1E] hover:underline">M-Pesa, Pay on Delivery</Link>
                </div>
              </div>

              {/* Wishlist Button */}
              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                className="jumia-btn-secondary w-full mt-4 gap-2"
              >
                <Heart className={`h-5 w-5 ${inWishlist ? 'fill-current' : ''}`} />
                {inWishlist ? 'Saved to Wishlist' : 'Add to Wishlist'}
              </button>
            </div>
          </div>

          {/* RIGHT SIDEBAR: Delivery & Seller */}
          <div className="lg:col-span-1" ref={sidebarRef}>
            <div className="sticky top-24 space-y-4">
              {/* Delivery Card */}
              <div className="jumia-card p-4">
                <h3 className="jumia-card-title flex items-center gap-2">
                  <Truck className="h-5 w-5 text-[#F68B1E]" />
                  Delivery & Returns
                </h3>
                
                <div className="space-y-3 mb-4">
                  <label className="text-sm font-bold text-[#75757A] block mb-1">City / Region</label>
                  <select
                    value={deliveryCounty}
                    onChange={(e) => setDeliveryCounty(e.target.value)}
                    className="jumia-select"
                  >
                    {KENYA_COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                
                <div className="space-y-3 mb-4">
                  <label className="text-sm font-bold text-[#75757A] block mb-1">Area / Pickup Zone</label>
                  <input
                    type="text"
                    value={deliveryArea}
                    onChange={(e) => setDeliveryArea(e.target.value)}
                    placeholder="e.g. Westlands, CBD, Ruiru"
                    className="jumia-input"
                  />
                </div>

                {deliveryLoading && (
                  <div className="text-center text-sm text-[#75757A] py-4">
                    <div className="inline-flex items-center gap-2">
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#F68B1E] border-t-transparent" />
                      Checking delivery options...
                    </div>
                  </div>
                )}

                {!deliveryLoading && deliveryInfo && (
                  <>
                    {deliveryInfo.supported ? (
                      deliveryOptions.map((opt) => (
                        <label
                          key={opt.id}
                          className={`relative flex items-start gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${
                            opt.highlight ? 'border-[#F68B1E] bg-[#FEF3E9]' : 'border-[#E0E0E0] hover:border-[#F68B1E]'
                          }`}
                        >
                          <input
                            type="radio"
                            name="delivery"
                            className="mt-1 h-4 w-4 text-[#F68B1E] focus:ring-[#F68B1E]"
                          />
                          <opt.icon className="h-6 w-6 text-[#F68B1E] shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-[#313133]">{opt.title}</span>
                              {opt.badge && (
                                <span className="jumia-badge-orange text-[10px]">{opt.badge}</span>
                              )}
                            </div>
                            <p className="text-sm text-[#75757A] mt-0.5">{opt.subtitle}</p>
                            <div className="flex items-center justify-between mt-2">
                              <span className="font-bold text-[#313133]">
                                KES {opt.fee.toLocaleString()}
                                {opt.fee === 0 && <span className="text-[#27AE60] ml-1">Free</span>}
                              </span>
                              <span className="text-sm text-[#75757A]">{opt.date}</span>
                            </div>
                          </div>
                        </label>
                      ))
                    ) : (
                      <p className="text-sm text-[#75757A]">{deliveryInfo.message || 'Enter your area to see delivery options.'}</p>
                    )}
                  </>
                )}

                {!deliveryLoading && !deliveryInfo && (
                  <p className="text-sm text-[#75757A]">Select your city and area to see delivery options.</p>
                )}

                <div className="mt-4 pt-4 border-t border-[#E0E0E0]">
                  <div className="flex items-start gap-2 text-sm">
                    <RotateCcw className="h-5 w-5 text-[#27AE60] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-[#313133]">7-Day Return Policy</p>
                      <p className="text-[#75757A]">Free returns within 7 days. <Link to="/policies/returns" className="text-[#F68B1E] hover:underline">Details</Link></p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Seller Card */}
              <div className="jumia-card p-4">
                <h3 className="jumia-card-title flex items-center gap-2">
                  <Store className="h-5 w-5 text-[#F68B1E]" />
                  Seller Information
                </h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-[#F1F1F2] flex items-center justify-center">
                        <Store className="h-5 w-5 text-[#75757A]" />
                      </div>
                      <div>
                        <p className="font-bold text-[#313133]">OREMITECH SOLUTIONS</p>
                        <p className="text-sm text-[#75757A]">Official Store</p>
                      </div>
                    </div>
                    <button className="jumia-btn-secondary text-sm px-3 h-8">Follow</button>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2 bg-[#F1F1F2] rounded">
                      <p className="text-xl font-bold text-[#F68B1E]">98%</p>
                      <p className="text-[10px] text-[#75757A]">Seller Score</p>
                    </div>
                    <div className="p-2 bg-[#F1F1F2] rounded">
                      <p className="text-xl font-bold text-[#F68B1E]">12.5k</p>
                      <p className="text-[10px] text-[#75757A]">Followers</p>
                    </div>
                    <div className="p-2 bg-[#F1F1F2] rounded">
                      <p className="text-xl font-bold text-[#F68B1E]">4.8</p>
                      <p className="text-[10px] text-[#75757A]">Rating</p>
                    </div>
                  </div>
                  <div className="space-y-2 pt-2 border-t border-[#E0E0E0]">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-[#75757A]">Shipping Speed</span>
                      <span className="flex items-center gap-1 text-[#27AE60]">
                        <ThumbsUp className="h-4 w-4" /> Excellent
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-[#75757A]">Quality Score</span>
                      <span className="flex items-center gap-1 text-[#27AE60]">
                        <ThumbsUp className="h-4 w-4" /> Excellent
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-[#75757A]">Customer Rating</span>
                      <span className="flex items-center gap-1 text-[#27AE60]">
                        <ThumbsUp className="h-4 w-4" /> Excellent
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Promotions Card */}
              <div className="jumia-card p-4">
                <h3 className="jumia-card-title flex items-center gap-2">
                  <Tag className="h-5 w-5 text-[#F68B1E]" />
                  Promotions
                </h3>
                <div className="space-y-3 text-sm">
                  <div className="flex items-start gap-2">
                    <CreditCard className="h-5 w-5 text-[#F68B1E] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-[#313133]">Bank Offers</p>
                      <p className="text-[#75757A]">Up to 10% off with selected bank cards</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Send className="h-5 w-5 text-[#F68B1E] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-[#313133]">Free Delivery</p>
                      <p className="text-[#75757A]">On orders over KES 5,000</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Zap className="h-5 w-5 text-[#F68B1E] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-[#313133]">Flash Sales</p>
                      <p className="text-[#75757A]">Limited time deals daily</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* BELOW THE FOLD: Tabs & Sticky Mini Sidebar */}
        <div className="mt-8" ref={mainContentRef}>
          <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
            {/* Main Content Tabs */}
            <div className="lg:col-span-1">
              {/* Tab Navigation */}
              <div className="jumia-card overflow-hidden">
                <div className="border-b border-[#E0E0E0]">
                  <nav className="flex gap-1" role="tablist" aria-label="Product information tabs">
                    <button
                      role="tab"
                      aria-selected={activeTab === 'description'}
                      onClick={() => setActiveTab('description')}
                      className={`px-6 py-4 text-sm font-semibold border-b-2 transition-colors ${
                        activeTab === 'description'
                          ? 'border-[#F68B1E] text-[#F68B1E]'
                          : 'border-transparent text-[#75757A] hover:text-[#313133]'
                      }`}
                    >
                      Product Details
                    </button>
                    <button
                      role="tab"
                      aria-selected={activeTab === 'specifications'}
                      onClick={() => setActiveTab('specifications')}
                      className={`px-6 py-4 text-sm font-semibold border-b-2 transition-colors ${
                        activeTab === 'specifications'
                          ? 'border-[#F68B1E] text-[#F68B1E]'
                          : 'border-transparent text-[#75757A] hover:text-[#313133]'
                      }`}
                    >
                      Specifications
                    </button>
                    <button
                      role="tab"
                      aria-selected={activeTab === 'reviews'}
                      onClick={() => setActiveTab('reviews')}
                      className={`px-6 py-4 text-sm font-semibold border-b-2 transition-colors ${
                        activeTab === 'reviews'
                          ? 'border-[#F68B1E] text-[#F68B1E]'
                          : 'border-transparent text-[#75757A] hover:text-[#313133]'
                      }`}
                    >
                      Customer Feedback ({reviewCount})
                    </button>
                  </nav>
                </div>

                {/* Tab Panels */}
                <div className="p-6">
                  {activeTab === 'description' && (
                    <div className="prose prose-lg max-w-none text-[#313133]">
                      {product.description ? parse(DOMPurify.sanitize(product.description)) : (
                        <p className="text-[#75757A]">No description available for this product.</p>
                      )}
                    </div>
                  )}

                  {activeTab === 'specifications' && (
                    <div className="space-y-6">
                      {specs.length > 0 ? (
                        <div className="grid gap-4 md:grid-cols-2">
                          <div className="jumia-card p-4">
                            <h4 className="font-bold text-[#313133] mb-3">Key Features</h4>
                            <ul className="space-y-2">
                              {specs.slice(0, Math.ceil(specs.length / 2)).map((s) => (
                                <li key={s.label} className="flex justify-between gap-4 text-sm">
                                  <span className="text-[#75757A]">{s.label}</span>
                                  <span className="font-medium text-[#313133] text-right">{s.value}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                          <div className="jumia-card p-4">
                            <h4 className="font-bold text-[#313133] mb-3">What's in the Box</h4>
                            <ul className="space-y-2">
                              {specs.slice(Math.ceil(specs.length / 2)).map((s) => (
                                <li key={s.label} className="flex justify-between gap-4 text-sm">
                                  <span className="text-[#75757A]">{s.label}</span>
                                  <span className="font-medium text-[#313133] text-right">{s.value}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      ) : (
                        <p className="text-[#75757A]">No specifications available.</p>
                      )}
                    </div>
                  )}

                  {activeTab === 'reviews' && (
                    <div className="space-y-4">
                      {reviews.length === 0 ? (
                        <div className="text-center py-12">
                          <Star className="h-12 w-12 text-[#E0E0E0] mx-auto mb-4" />
                          <h3 className="text-lg font-bold text-[#313133] mb-2">No reviews yet</h3>
                          <p className="text-[#75757A]">Be the first to review this product!</p>
                        </div>
                      ) : (
                        reviews.map((r) => (
                          <div key={r.id} className="jumia-card p-4">
                            <div className="flex items-center justify-between mb-2">
                              <span className="font-bold text-[#313133]">{r.profiles?.full_name || 'Verified Buyer'}</span>
                              <span className="text-sm text-[#75757A]">{r.created_at.slice(0, 10)}</span>
                            </div>
                            <div className="flex gap-0.5 mb-2">
                              {[1, 2, 3, 4, 5].map((s) => (
                                <Star
                                  key={s}
                                  className={`h-5 w-5 ${s <= r.rating ? 'fill-[#F68B1E] text-[#F68B1E]' : 'text-[#E0E0E0]'}`}
                                />
                              ))}
                            </div>
                            <p className="text-[#313133]">{r.body}</p>
                          </div>
                        ))
                      )}

                      {/* Write Review Form */}
                      {user && !userReview && canReview !== false && (
                        <div className="jumia-card p-4 mt-4">
                          <h3 className="font-bold text-[#313133] mb-4">Write a Review</h3>
                          <form onSubmit={handleSubmitReview} className="space-y-4">
                            <div>
                              <label className="block text-sm font-medium text-[#75757A] mb-2">Your Rating</label>
                              <div className="flex gap-1" onMouseLeave={() => setHoverRating(0)}>
                                {[1, 2, 3, 4, 5].map((s) => (
                                  <button
                                    key={s}
                                    type="button"
                                    onMouseEnter={() => setHoverRating(s)}
                                    onFocus={() => setHoverRating(s)}
                                    onBlur={() => setHoverRating(0)}
                                    onClick={() => setReviewRating(s)}
                                    aria-label={`Rate ${s} stars`}
                                    aria-pressed={reviewRating === s}
                                    className={`p-1 rounded transition-colors ${
                                      s <= (hoverRating || reviewRating)
                                        ? 'text-[#F68B1E]'
                                        : 'text-[#E0E0E0]'
                                    }`}
                                  >
                                    <Star className={`h-7 w-7 ${s <= (hoverRating || reviewRating) ? 'fill-[#F68B1E]' : ''}`} />
                                  </button>
                                ))}
                              </div>
                            </div>
                            <textarea
                              value={reviewBody}
                              onChange={(e) => setReviewBody(e.target.value)}
                              rows={4}
                              placeholder="Share your experience with this product..."
                              className="jumia-input resize-none"
                            />
                            {reviewFeedback && <p className="text-sm font-semibold text-[#EB5757]">{reviewFeedback}</p>}
                            <button
                              type="submit"
                              disabled={submittingReview || !reviewRating || !reviewBody.trim()}
                              className="jumia-btn-primary w-full"
                            >
                              {submittingReview ? 'Submitting...' : 'Submit Review'}
                            </button>
                          </form>
                        </div>
                      )}
                      {user && userReview && (
                        <p className="text-sm font-semibold text-[#27AE60]">Your review is pending approval.</p>
                      )}
                      {!user && (
                        <p className="text-sm text-[#75757A] text-center py-4">
                          <Link to="/login" className="text-[#F68B1E] hover:underline">Sign in</Link> to leave a review.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Similar Products */}
              {related.length > 0 && (
                <div className="mt-6">
                  <ProductRow
                    config={{
                      title: 'Similar Products',
                      subtitle: 'More from this category.',
                      color: 'green',
                      see_all_link: `/shop?category=${product.category_slug}`,
                      products: related.map(toRowItem),
                    }}
                  />
                </div>
              )}

              {/* Recently Viewed */}
              <RecentlyViewed currentProductId={product.id} />
            </div>

            {/* Sticky Mini Sidebar on Scroll */}
            <div className="lg:col-span-1 hidden lg:block">
              <div
                className={`sticky top-24 transition-all duration-300 ${
                  isSidebarSticky ? 'shadow-lg' : ''
                }`}
              >
                {/* Quick Nav */}
                <div className="jumia-card p-3 mb-3">
                  <nav className="space-y-1" role="navigation" aria-label="Quick jump">
                    <button
                      onClick={() => document.getElementById('tab-description')?.scrollIntoView({ behavior: 'smooth' })}
                      className={`w-full text-left px-3 py-2 rounded text-sm font-medium transition-colors ${
                        activeTab === 'description' ? 'bg-[#FEF3E9] text-[#F68B1E]' : 'text-[#75757A] hover:bg-[#F1F1F2] hover:text-[#313133]'
                      }`}
                    >
                      Product Details
                    </button>
                    <button
                      onClick={() => document.getElementById('tab-specifications')?.scrollIntoView({ behavior: 'smooth' })}
                      className={`w-full text-left px-3 py-2 rounded text-sm font-medium transition-colors ${
                        activeTab === 'specifications' ? 'bg-[#FEF3E9] text-[#F68B1E]' : 'text-[#75757A] hover:bg-[#F1F1F2] hover:text-[#313133]'
                      }`}
                    >
                      Specifications
                    </button>
                    <button
                      onClick={() => document.getElementById('tab-reviews')?.scrollIntoView({ behavior: 'smooth' })}
                      className={`w-full text-left px-3 py-2 rounded text-sm font-medium transition-colors ${
                        activeTab === 'reviews' ? 'bg-[#FEF3E9] text-[#F68B1E]' : 'text-[#75757A] hover:bg-[#F1F1F2] hover:text-[#313133]'
                      }`}
                    >
                      Customer Feedback
                    </button>
                  </nav>
                </div>

                {/* Mini Product Card */}
                <div className="jumia-card p-4">
                  <div className="flex gap-3">
                    <img
                      src={activeImg.url}
                      alt={product.name}
                      className="h-20 w-20 object-contain rounded bg-white"
                      onError={(e) => { e.currentTarget.src = PLACEHOLDER }}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#313133] line-clamp-1">{product.name}</p>
                      <p className="jumia-price-small mt-1">
                        KES {product.selling_price.toLocaleString()}
                        {product.comparison_price && product.comparison_price > product.selling_price && (
                          <span className="jumia-old-price-small">KES {product.comparison_price.toLocaleString()}</span>
                        )}
                        {discountPercent > 0 && (
                          <span className="jumia-discount-badge ml-2">-{discountPercent}%</span>
                        )}
                      </p>
                      <p className={`text-xs mt-1 ${stockColor}`}>
                        {stockLabel}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddToCart}
                    disabled={!isAvailable}
                    className="jumia-btn-primary w-full mt-3 gap-2"
                  >
                    <ShoppingCart className="h-5 w-5" />
                    Add to Cart
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Sticky Bottom Bar */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-[#E0E0E0] shadow-lg p-3 z-50">
        <div className="wrap grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={!isAvailable}
            className="jumia-btn-secondary h-12 gap-2"
          >
            <ShoppingCart className="h-5 w-5" />
            Add to Cart
          </button>
          <button
            type="button"
            onClick={handleBuyNow}
            disabled={!isAvailable}
            className="jumia-btn-primary h-12 gap-2"
          >
            Buy Now
          </button>
        </div>
      </div>

      {/* Mobile Bottom Padding for Sticky Bar */}
      <div className="lg:hidden h-20" />

      {/* Zoom Modal */}
      {zoomOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4" onClick={() => setZoomOpen(false)} role="dialog" aria-modal="true">
          <button type="button" onClick={() => setZoomOpen(false)} aria-label="Close" className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/10 text-white">
            <X className="h-5 w-5" />
          </button>
          <img src={activeImg.url} alt={activeImg.alt} className="max-h-[90vh] max-w-full rounded-lg object-contain" onError={(e) => { e.currentTarget.src = PLACEHOLDER }} />
        </div>
      )}

      {/* Report Modal */}
      {reportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setReportOpen(false)} role="dialog" aria-modal="true">
          <div className="bg-white rounded-lg max-w-md w-full p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#313133]">Report Incorrect Information</h2>
              <button onClick={() => setReportOpen(false)} className="p-1 text-[#75757A] hover:text-[#313133]"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={submitReport} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#75757A] mb-1">Reason</label>
                <select value={reportReason} onChange={(e) => setReportReason(e.target.value)} className="jumia-select">
                  <option value="spec">Wrong specifications</option>
                  <option value="price">Wrong price</option>
                  <option value="image">Wrong image</option>
                  <option value="desc">Wrong description</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#75757A] mb-1">Details</label>
                <textarea value={reportDetails} onChange={(e) => setReportDetails(e.target.value)} rows={3} placeholder="Describe the issue..." className="jumia-input" />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#75757A] mb-1">Your Name (optional)</label>
                <input type="text" value={reportName} onChange={(e) => setReportName(e.target.value)} placeholder="Your name" className="jumia-input" />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#75757A] mb-1">Contact (optional)</label>
                <input type="tel" value={reportContact} onChange={(e) => setReportContact(e.target.value)} placeholder="Phone or email" className="jumia-input" />
              </div>
              {reportError && <p className="text-sm text-[#EB5757]">{reportError}</p>}
              {reportState === 'done' && <p className="text-sm text-[#27AE60]">Report submitted. Thank you!</p>}
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setReportOpen(false)} className="jumia-btn-secondary flex-1">Cancel</button>
                <button type="submit" disabled={reportState === 'sending'} className="jumia-btn-primary flex-1">{reportState === 'sending' ? 'Sending...' : 'Submit Report'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Enquiry Modal */}
      {(enqName || enqPhone || enqMessage) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-lg max-w-md w-full p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#313133]">Product Enquiry</h2>
            </div>
            <form onSubmit={handleSubmitEnquiry} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#75757A] mb-1">Name</label>
                <input type="text" value={enqName} onChange={(e) => setEnqName(e.target.value)} placeholder="Your name" className="jumia-input" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#75757A] mb-1">Phone</label>
                <input type="tel" value={enqPhone} onChange={(e) => setEnqPhone(e.target.value)} placeholder="Your phone" className="jumia-input" />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#75757A] mb-1">Message</label>
                <textarea value={enqMessage} onChange={(e) => setEnqMessage(e.target.value)} rows={3} placeholder="Your question about this product..." className="jumia-input" required />
              </div>
              {enqFeedback && <p className="text-sm text-[#EB5757]">{enqFeedback}</p>}
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => { setEnqName(''); setEnqPhone(''); setEnqMessage(''); }} className="jumia-btn-secondary flex-1">Cancel</button>
                <button type="submit" disabled={submittingEnq} className="jumia-btn-primary flex-1">{submittingEnq ? 'Sending...' : 'Send Enquiry'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

function FlashCountdown({ endsAt }: { endsAt: string }) {
  const end = new Date(endsAt).getTime()
  const [remaining, setRemaining] = useState(() => Math.max(0, end - Date.now()))
  useEffect(() => {
    const t = setInterval(() => setRemaining(Math.max(0, end - Date.now())), 1000)
    return () => clearInterval(t)
  }, [end])
  if (remaining <= 0) return <span className="text-sm font-bold text-[#EB5757]">Sale ended</span>
  const d = Math.floor(remaining / 86400000)
  const h = Math.floor((remaining % 86400000) / 3600000)
  const m = Math.floor((remaining % 3600000) / 60000)
  const s = Math.floor((remaining % 60000) / 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return <span className="text-sm font-bold text-[#F68B1E]">Ends in: {d ? `${d}d ` : ''}{pad(h)}:{pad(m)}:{pad(s)}</span>
}