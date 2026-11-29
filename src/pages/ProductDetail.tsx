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
import ProductCard from '@/components/ProductCard'
import ProductRow from '@/components/ProductRow/ProductRow'
import type { ProductRowItem } from '@/components/ProductRow/ProductCard'
import RecentlyViewed, { recordRecentlyViewed } from '@/components/RecentlyViewed'
import { formatKES, availabilityLabel, conditionLabel, whatsappHref, clampQuantity, availableUnits } from '@/lib/commerce'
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
  Facebook,
  Twitter,
  MessageCircle,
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
  const [activeTab, setActiveTab] = useState<'description' | 'reviews'>('description')
  const [specsExpanded, setSpecsExpanded] = useState(false)
  const [specTemplate, setSpecTemplate] = useState<Array<{ key: string; label: string }>>([])

  useEffect(() => {
    if (!product?.category_slug) { setSpecTemplate([]); return }
    let active = true
    const supabase = getSupabase()
    if (!supabase) return
    supabase.from('spec_templates').select('fields, categories!inner(slug)').eq('categories.slug', product.category_slug).eq('is_active', true).limit(1).maybeSingle()
      .then(({ data }) => { if (active) setSpecTemplate((data?.fields as Array<{ key: string; label: string }>) || []) })
    return () => { active = false }
  }, [product?.category_slug])

  // Delivery location (shared 47-county list + server delivery rules)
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

  // Genuine flash sale
  const [flashSale, setFlashSale] = useState<{
    promo_price: number
    ends_at: string
    stock_limit: number | null
    units_sold: number
  } | null>(null)

  const pageTitle = product ? (product.seo_title || product.name) : 'Product · OREMITECH'
  const pageDescription = product ? (product.seo_description || product.description || '') : ''
  usePageMeta(pageTitle, pageDescription)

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identifier, fetchProductBySlug, fetchRelated])

  // Server-calculated delivery for the chosen location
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

  // Resume a "Buy Now" that was interrupted by the login requirement.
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
      <div className="wrap py-16 text-center">
        <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        <p className="mt-4 font-display text-sm font-semibold text-muted">Loading product specifications…</p>
      </div>
    )
  }

  if (!product) {
    return (
      <div className="wrap py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-ink">Product Not Found</h1>
        <p className="mt-2 text-sm text-muted">The requested product could not be found or may no longer be published.</p>
        <Link to="/shop" className="btn btn-primary mt-6">Browse All Products</Link>
      </div>
    )
  }

  const maxStock = availableUnits(product.owned_available, product.supplier_available)
  const isAvailable = maxStock > 0
  const images = product.images?.length > 0
    ? product.images.map((img) => ({ url: img.url, alt: img.alt || product.name }))
    : [{ url: product.image_url || PLACEHOLDER, alt: product.name }]
  const activeImg = images[mainImg] || images[0]
  const off = product.comparison_price && product.comparison_price > product.selling_price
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
      setEnqFeedback('Your enquiry has been logged. We’ll contact you shortly.')
      setEnqName(''); setEnqPhone(''); setEnqMessage('')
    } catch (err: any) {
      setEnqFeedback(`Could not log enquiry: ${err.message}`)
    } finally {
      setSubmittingEnq(false)
    }
  }

  const waText = `Hello OREMITECH, I am interested in: ${product.name} (Price: ${formatKES(product.selling_price)}). Is it currently available for delivery?`
  const waLink = supportPhone ? whatsappHref(supportPhone, waText) : null

  const stockLabel = !isAvailable ? 'Sold out' : maxStock <= 3 ? `Only ${maxStock} left` : 'In Stock'
  const stockColor = !isAvailable ? 'text-error' : maxStock <= 3 ? 'text-amberdeep' : 'text-success'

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
    if (product.processor_model) specs.push({ label: 'CPU Model', value: product.processor_model })
    if (product.ram) specs.push({ label: 'RAM', value: `${product.ram} ${product.ram_type || ''}`.trim() })
    if (product.storage_capacity) specs.push({ label: 'Storage', value: `${product.storage_capacity} ${product.storage_type || ''}`.trim() })
    if (product.screen_size) specs.push({ label: 'Screen Size', value: product.screen_size })
    if (product.graphics) specs.push({ label: 'Graphics', value: product.graphics })
    if (product.battery_condition) specs.push({ label: 'Battery Condition', value: product.battery_condition })
    if (product.keyboard_layout) specs.push({ label: 'Keyboard', value: product.keyboard_layout })
    if (product.warranty) specs.push({ label: 'Warranty', value: product.warranty })
    if (product.weight) specs.push({ label: 'Weight', value: product.weight })
    if (product.colour) specs.push({ label: 'Colour', value: product.colour })
  }

  return (
    <div className="min-h-screen bg-slate-100 py-6 pb-24 lg:pb-6">
      <div className="mx-auto max-w-[1280px] px-4">
        <div className="mb-4 flex items-center justify-between gap-2">
          <nav className="flex flex-wrap items-center gap-1 text-xs text-muted">
            <Link to="/" className="hover:text-primary">Home</Link>
            <span>/</span>
            <Link to="/shop" className="hover:text-primary">Shop</Link>
            <span>/</span>
            <Link to={`/shop?category=${product.category_slug}`} className="hover:text-primary">{product.category_name}</Link>
            <span>/</span>
            <span className="line-clamp-1 text-ink">{product.name}</span>
          </nav>
          <button type="button" onClick={() => navigate(-1)} className="inline-flex items-center gap-1.5 text-xs font-bold text-muted hover:text-ink">
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
        </div>

        <div className="grid gap-4 lg:grid-cols-[35%_40%_25%] lg:items-start">
          {/* BOX 1: GALLERY */}
          <section className="rounded-xl border border-line bg-white p-4 shadow-sm">
            <div className="flex gap-3">
              <div className="flex max-h-[420px] flex-col gap-2 overflow-y-auto no-scrollbar">
                {images.map((img, i) => (
                  <button
                    key={`${img.url}-${i}`}
                    type="button"
                    onClick={() => setMainImg(i)}
                    aria-label={`View image ${i + 1}`}
                    className={`h-14 w-14 shrink-0 overflow-hidden rounded-md border bg-slate-50 p-0.5 ${mainImg === i ? 'border-primary ring-1 ring-primary/40' : 'border-line hover:border-muted'}`}
                  >
                    <img src={img.url} alt="" loading="lazy" className="h-full w-full object-contain" onError={(e) => { e.currentTarget.src = PLACEHOLDER }} />
                  </button>
                ))}
              </div>
              <div className="relative flex-1">
                <button type="button" onClick={() => setZoomOpen(true)} className="block w-full" aria-label="Zoom image">
                  <span className="block aspect-square w-full overflow-hidden rounded-lg border border-line bg-slate-50 p-2">
                    <img src={activeImg.url} alt={activeImg.alt} className="h-full w-full object-contain" onError={(e) => { e.currentTarget.src = PLACEHOLDER }} />
                  </span>
                </button>
                <span className="mt-1 block text-center text-[11px] font-semibold text-primary">Click to zoom</span>
                <button type="button" onClick={handleShare} aria-label="Share" className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full border border-line bg-white text-muted shadow-sm hover:text-primary">
                  <Share2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2 text-xs text-muted">
              <span className="font-semibold">Share this product</span>
              <a href={waLink || '#'} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="grid h-7 w-7 place-items-center rounded-full border border-line hover:text-success"><MessageCircle className="h-3.5 w-3.5" /></a>
              <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}`} target="_blank" rel="noreferrer" aria-label="Facebook" className="grid h-7 w-7 place-items-center rounded-full border border-line hover:text-primary"><Facebook className="h-3.5 w-3.5" /></a>
              <a href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(window.location.href)}`} target="_blank" rel="noreferrer" aria-label="X" className="grid h-7 w-7 place-items-center rounded-full border border-line hover:text-ink"><Twitter className="h-3.5 w-3.5" /></a>
            </div>
            <button type="button" onClick={() => setReportOpen(true)} className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline">
              <Flag className="h-3.5 w-3.5" /> Report incorrect product information
            </button>
          </section>

          {/* BOX 2: PRODUCT INFO */}
          <section className="rounded-xl border border-line bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {flashSale && (
                  <span className="rounded bg-error px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">Flash Sale</span>
                )}
                <span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-primary">{product.brand_name || 'Verified Tech'}</span>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-muted">{conditionLabel(product.laptop_condition)}</span>
              </div>
              <button type="button" onClick={() => toggleWishlist(product.id)} aria-label="Save to wishlist" className="text-muted hover:text-error">
                <Heart className={`h-5 w-5 ${inWishlist ? 'fill-current text-error' : ''}`} />
              </button>
            </div>

            <h1 className="mt-3 line-clamp-2 font-display text-lg font-extrabold leading-snug text-ink md:text-xl">{product.name}</h1>
            <p className="mt-1 truncate text-xs text-muted">{[product.processor_model, product.ram && `${product.ram} RAM`, product.storage_capacity].filter(Boolean).join(' · ') || product.category_name}</p>

            <p className="mt-2 text-xs text-muted">
              Brand: <Link to={`/shop?brand=${product.brand_slug}`} className="font-semibold text-primary hover:underline">{product.brand_name}</Link>
              {product.brand_name && <> | <Link to={`/shop?brand=${product.brand_slug}`} className="font-semibold text-primary hover:underline">Visit the {product.brand_name} store</Link></>}
            </p>

            <div className="mt-2 flex items-center gap-1.5 text-xs">
              <span className="flex items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star key={s} className={`h-3.5 w-3.5 ${s <= Math.round(avgRating) ? 'fill-amber text-amber' : 'text-slate-300'}`} />
                ))}
              </span>
              <span className="font-bold text-ink">{avgRating > 0 ? avgRating.toFixed(1) : 'New'}</span>
              <button type="button" onClick={() => setActiveTab('reviews')} className="text-primary hover:underline">({reviewCount} ratings)</button>
            </div>

            <div className="my-4 border-t border-line" />

            <div className="flex flex-wrap items-center gap-3">
              <span className="text-2xl font-extrabold text-ink">{formatKES(product.selling_price)}</span>
              {product.comparison_price && product.comparison_price > product.selling_price && (
                <span className="text-sm text-muted line-through">{formatKES(product.comparison_price)}</span>
              )}
              {off > 0 && <span className="rounded bg-error px-2 py-0.5 text-xs font-extrabold text-white">-{off}%</span>}
            </div>

            {flashSale && (() => {
              const left = flashSale.stock_limit ? Math.max(0, flashSale.stock_limit - flashSale.units_sold) : Math.max(0, maxStock)
              const limit = flashSale.stock_limit ?? Math.max(left, 1)
              const pct = Math.min(100, Math.round((left / limit) * 100))
              return (
                <div className="mt-4 overflow-hidden rounded-lg border border-error/30">
                  <div className="flex items-center justify-between gap-2 bg-error px-3 py-1.5 text-white">
                    <span className="text-xs font-extrabold">Flash Sale</span>
                    <FlashCountdown endsAt={flashSale.ends_at} />
                  </div>
                  <div className="p-3">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-error" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="mt-1.5 text-[11px] font-semibold text-muted">{left > 0 ? `${left} items in stock` : 'Sold out in this sale'}</p>
                  </div>
                </div>
              )
            })()}

            {specs.length > 0 && (
              <div className="mt-4">
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                  {(specsExpanded ? specs : specs.slice(0, 6)).map((s) => (
                    <div key={s.label} className="flex justify-between gap-2 border-b border-line/60 py-1">
                      <dt className="font-semibold text-muted">{s.label}</dt>
                      <dd className="text-right font-medium text-ink">{s.value}</dd>
                    </div>
                  ))}
                </dl>
                {specs.length > 6 && (
                  <button type="button" onClick={() => setSpecsExpanded((v) => !v)} className="mt-1 text-[11px] font-semibold text-primary hover:underline">
                    {specsExpanded ? 'See less' : 'See more'}
                  </button>
                )}
              </div>
            )}

            {product.description && (
              <div className="mt-4 border-t border-line pt-4">
                <h2 className="text-sm font-bold text-ink">About this item</h2>
                <div className="prose prose-sm mt-1 max-w-none text-ink/80">
                  {parse(DOMPurify.sanitize(product.description), {
                    replace: (domNode: any) => {
                      if (domNode.tagName === 'A') return { ...domNode, target: '_blank', rel: 'noopener noreferrer' }
                      return domNode
                    },
                  })}
                </div>
              </div>
            )}

            <div className="mt-4 flex items-center gap-2 rounded-lg border border-primary/20 bg-blue-50/60 p-3 text-xs font-semibold text-primary">
              <ShieldCheck className="h-4 w-4" /> Pay easily with M-Pesa. Confirm payment on your phone.
            </div>

            {waLink && (
              <a href={waLink} target="_blank" rel="noreferrer" className="btn btn-outline mt-3 !h-10 w-full gap-2 text-xs font-bold">
                <Phone className="h-4 w-4 text-success" /> Inquire via WhatsApp
              </a>
            )}
          </section>

          {/* RIGHT COLUMN: BUY BOX + SELLER */}
          <div className="space-y-4 lg:sticky lg:top-4">
            <section className="rounded-xl border border-line bg-white p-5 shadow-sm">
              <p className="text-2xl font-extrabold text-ink">{formatKES(product.selling_price)}</p>
              <p className={`mt-1 flex items-center gap-1 text-xs font-bold ${stockColor}`}>
                <CheckCircle2 className="h-4 w-4" /> {stockLabel}
              </p>

              <div className="mt-4 border-t border-line pt-4">
                <p className="flex items-center gap-1.5 text-xs font-bold text-ink"><Truck className="h-4 w-4 text-primary" /> Deliver to</p>
                <div className="mt-2 grid gap-2">
                  <select value={deliveryCounty} onChange={(e) => setDeliveryCounty(e.target.value)} className="input w-full text-xs" aria-label="County">
                    {KENYA_COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <input value={deliveryArea} onChange={(e) => setDeliveryArea(e.target.value)} placeholder="Area / town" className="input w-full text-xs" aria-label="Town or area" />
                </div>

                <div className="mt-2 space-y-2 text-[11px]">
                  {deliveryLoading && <p className="text-muted">Checking delivery…</p>}
                  {!deliveryLoading && deliveryInfo && (
                    deliveryInfo.supported ? (
                      <>
                        <div className="flex items-start gap-2">
                          <Store className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                          <p className="text-muted"><span className="font-bold text-ink">Delivery</span> · {formatKES(deliveryInfo.fee)}{deliveryInfo.zone ? ` to ${deliveryInfo.zone}` : ''}</p>
                        </div>
                        {deliveryInfo.cod && <p className="font-semibold text-success">Cash on delivery available</p>}
                      </>
                    ) : (
                      <p className="text-muted">{deliveryInfo.message || 'Delivery for this area will be confirmed before order completion.'}</p>
                    )
                  )}
                  {!deliveryLoading && !deliveryInfo && (
                    <p className="text-muted">Select your county and area. Any fee is confirmed before order completion.</p>
                  )}
                </div>
              </div>

              <div className="mt-4 grid gap-2">
                <label className="text-[11px] font-bold text-muted">Quantity</label>
                <div className="flex items-center gap-2">
                  <div className="flex items-center rounded-lg border border-line bg-white">
                    <button type="button" onClick={() => setQuantity((q) => clampQuantity(q - 1, maxStock))} disabled={quantity <= 1} className="grid h-9 w-9 place-items-center hover:bg-slate-100 disabled:opacity-40" aria-label="Decrease quantity"><Minus className="h-4 w-4" /></button>
                    <span className="w-10 text-center text-sm font-bold text-ink">{quantity}</span>
                    <button type="button" onClick={() => setQuantity((q) => clampQuantity(q + 1, maxStock))} disabled={quantity >= maxStock} className="grid h-9 w-9 place-items-center hover:bg-slate-100 disabled:opacity-40" aria-label="Increase quantity"><Plus className="h-4 w-4" /></button>
                  </div>
                  <span className="text-[11px] text-muted">Max {Math.min(10, maxStock)}</span>
                </div>

                <button type="button" onClick={handleAddToCart} disabled={!isAvailable} className="btn btn-primary !h-11 w-full font-bold shadow-sm disabled:opacity-50">
                  <ShoppingCart className="h-4 w-4" /> Add to cart
                </button>
                <button type="button" onClick={handleBuyNow} disabled={!isAvailable} className="btn btn-dark !h-11 w-full font-bold shadow-sm disabled:opacity-50">Buy Now</button>
                {feedback && <div className="rounded-lg border border-primary/20 bg-blue-50 p-2 text-center text-[11px] font-bold text-primary">{feedback}</div>}
              </div>

              <div className="mt-4 space-y-1.5 border-t border-line pt-3 text-[11px]">
                <div className="flex justify-between"><span className="text-muted">Sold by</span><span className="font-semibold text-ink">OREMITECH SOLUTIONS</span></div>
                <div className="flex justify-between"><span className="text-muted">Returns</span><Link to="/policies/returns" className="font-semibold text-primary hover:underline">Easy return</Link></div>
                <div className="flex justify-between"><span className="text-muted">Warranty</span><span className="font-semibold text-ink">{product.warranty || 'See specifications'}</span></div>
                <div className="flex justify-between"><span className="text-muted">Payment</span><Link to="/policies/payment" className="font-semibold text-primary hover:underline">M-Pesa, Pay on Delivery</Link></div>
              </div>

              <button type="button" onClick={() => toggleWishlist(product.id)} className="btn btn-outline mt-3 !h-10 w-full text-xs font-bold">
                <Heart className={`mr-1.5 h-4 w-4 ${inWishlist ? 'fill-current text-error' : ''}`} /> {inWishlist ? 'Saved to Wishlist' : 'Add to Wishlist'}
              </button>
            </section>

            <section className="rounded-xl border border-line bg-white p-5 shadow-sm">
              <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-muted">Seller Information</h2>
              <p className="mt-2 text-sm font-bold text-ink">OREMITECH SOLUTIONS</p>
              <p className="mt-1 text-xs text-muted">Genuine products, clear specifications and transparent KSh pricing.</p>
              <div className="mt-3 flex flex-wrap gap-3 text-[11px] font-bold">
                <Link to="/about" className="text-primary hover:underline">About us</Link>
                <Link to="/contact" className="text-primary hover:underline">Contact</Link>
                <Link to="/help" className="text-primary hover:underline">Support</Link>
              </div>
            </section>
          </div>
        </div>

        {/* DESCRIPTION / REVIEWS */}
        <section className="mt-4 rounded-xl border border-line bg-white shadow-sm">
          <div className="flex border-b border-line">
            <button type="button" onClick={() => setActiveTab('description')} className={`-mb-px border-b-2 px-5 py-3 text-xs font-bold ${activeTab === 'description' ? 'border-primary text-primary' : 'border-transparent text-muted'}`}>Description</button>
            <button type="button" onClick={() => setActiveTab('reviews')} className={`-mb-px border-b-2 px-5 py-3 text-xs font-bold ${activeTab === 'reviews' ? 'border-primary text-primary' : 'border-transparent text-muted'}`}>Reviews ({reviewCount})</button>
          </div>
          <div className="p-5">
            {activeTab === 'description' && (
              product.description
                ? <div className="prose prose-sm max-w-none text-ink/80">{parse(DOMPurify.sanitize(product.description))}</div>
                : <p className="text-sm text-muted">No description available.</p>
            )}
            {activeTab === 'reviews' && (
              <div className="space-y-4">
                {reviews.length === 0 ? (
                  <p className="text-sm text-muted">No reviews yet.</p>
                ) : (
                  reviews.map((r) => (
                    <div key={r.id} className="border-b border-line/60 pb-3 last:border-0">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-bold text-ink">{r.profiles?.full_name || 'A customer'}</span>
                        <span className="text-muted">{r.created_at.slice(0, 10)}</span>
                      </div>
                      <div className="mt-0.5 flex gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => <Star key={s} className={`h-3.5 w-3.5 ${s <= r.rating ? 'fill-amber text-amber' : 'text-slate-300'}`} />)}
                      </div>
                      <p className="mt-1 text-sm text-ink/90">{r.body}</p>
                    </div>
                  ))
                )}
                {user && !userReview && canReview !== false && (
                  <form onSubmit={handleSubmitReview} className="space-y-2 rounded-lg border border-line p-3">
                    <p className="text-sm font-bold text-ink">Leave a review</p>
                    <div className="flex gap-1">
                      {[5, 4, 3, 2, 1].map((s) => (
                        <button key={s} type="button" onClick={() => setReviewRating(s)} aria-label={`Rate ${s} stars`} className={`rounded p-1 ${reviewRating === s ? 'text-amber' : 'text-muted'}`}><Star className="h-5 w-5" /></button>
                      ))}
                    </div>
                    <textarea value={reviewBody} onChange={(e) => setReviewBody(e.target.value)} rows={3} placeholder="Share your experience…" className="input w-full text-xs" />
                    {reviewFeedback && <p className="text-[11px] font-bold text-error">{reviewFeedback}</p>}
                    <button type="submit" disabled={submittingReview || !reviewRating || !reviewBody.trim()} className="btn btn-primary !h-9 text-xs font-bold disabled:opacity-50">{submittingReview ? 'Submitting…' : 'Submit Review'}</button>
                  </form>
                )}
                {user && userReview && <p className="text-xs font-semibold text-success">Your review is pending approval.</p>}
                {!user && <p className="text-xs text-muted"><Link to="/login" className="text-primary hover:underline">Sign in</Link> to leave a review.</p>}
              </div>
            )}
          </div>
        </section>

        {/* SIMILAR PRODUCTS */}
        {related.length > 0 && (
          <div className="mt-4">
            <ProductRow
              config={{
                title: 'Similar products',
                subtitle: 'More from this category.',
                color: 'blue',
                see_all_link: `/shop?category=${product.category_slug}`,
                products: related.map(toRowItem),
              }}
            />
          </div>
        )}

        <RecentlyViewed currentProductId={product.id} />
      </div>

      {/* Sticky mobile add to cart */}
      <div className="fixed inset-x-0 bottom-14 z-30 border-t border-line bg-white p-3 shadow-lg lg:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0">
            <p className="truncate text-[11px] text-muted">{product.name}</p>
            <p className="text-sm font-extrabold text-ink">{formatKES(product.selling_price)}</p>
          </div>
          <button type="button" onClick={handleAddToCart} disabled={!isAvailable} className="btn btn-primary !h-11 flex-1 font-bold disabled:opacity-50">Add to cart</button>
        </div>
      </div>

      {/* Zoom viewer */}
      {zoomOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4" onClick={() => setZoomOpen(false)} role="dialog" aria-modal="true">
          <button type="button" onClick={() => setZoomOpen(false)} aria-label="Close" className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/10 text-white"><X className="h-5 w-5" /></button>
          <img src={activeImg.url} alt={activeImg.alt} className="max-h-[90vh] max-w-full rounded-lg object-contain" onError={(e) => { e.currentTarget.src = PLACEHOLDER }} />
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
  if (remaining <= 0) return <span className="text-[11px] font-bold">Sale ended</span>
  const d = Math.floor(remaining / 86400000)
  const h = Math.floor((remaining % 86400000) / 3600000)
  const m = Math.floor((remaining % 3600000) / 60000)
  const s = Math.floor((remaining % 60000) / 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return <span className="text-[11px] font-bold">Time Left: {pad(d)}d : {pad(h)}h : {pad(m)}m : {pad(s)}s</span>
}