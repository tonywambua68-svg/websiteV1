import { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom'
import posthog from 'posthog-js'
import { useProductStore } from '@/store/productStore'
import { useCartStore } from '@/store/cartStore'
import { useWishlistStore } from '@/store/wishlistStore'
import { useAuthStore } from '@/store/authStore'
import { usePageMeta } from '@/components/Analytics'
import { useSettingsStore } from '@/store/settingsStore'
import type { CatalogueProduct } from '@/lib/domain'
import { getSupabase } from '@/lib/supabase'
import { trackActivity } from '@/lib/activity'
import ProductRow from '@/components/ProductRow/ProductRow'
import type { ProductRowItem } from '@/components/ProductRow/ProductCard'
import ImageGallery from '@/components/ImageGallery/ImageGallery'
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
  ArrowLeft,
  Minus,
  Plus,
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
  Loader2,
  Package,
  RefreshCw,
  Check,
  AlertCircle,
  Info,
  ExternalLink,
} from 'lucide-react'
import { WhatsAppIcon } from '@/components/WhatsAppIcon'
import SocialShare from '@/components/SocialShare'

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

function RatingDistribution({ productId, avgRating, reviewCount }: { productId: string; avgRating: number; reviewCount: number }) {
  const supabase = getSupabase()
  const [distribution, setDistribution] = useState<Record<number, number>>({ 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!supabase || !productId) { setLoading(false); return }
    let active = true
    supabase
      .from('product_reviews')
      .select('rating')
      .eq('product_id', productId)
      .eq('status', 'published')
      .then(({ data }) => {
        if (!active) return
        const dist: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
        if (data) {
          data.forEach((r: { rating: number }) => { dist[r.rating] = (dist[r.rating] || 0) + 1 })
        }
        setDistribution(dist)
        setLoading(false)
      })
    return () => { active = false }
  }, [supabase, productId])

  if (loading || reviewCount === 0) return null

  const total = reviewCount
  const maxCount = Math.max(...Object.values(distribution))

  return (
    <div className="space-y-2 pt-2">
      <div className="flex items-center justify-between mb-3">
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Rating Breakdown</span>
        <span className="text-xs font-bold text-ink">{total} {total === 1 ? 'review' : 'reviews'}</span>
      </div>
      {[5, 4, 3, 2, 1].map((star) => {
        const count = distribution[star] || 0
        const pct = maxCount > 0 ? (count / maxCount) * 100 : 0
        const pctOfTotal = total > 0 ? Math.round((count / total) * 100) : 0
        return (
          <div key={star} className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted w-6 text-right">{star}</span>
              <Star className="h-3.5 w-3.5 fill-primary text-primary" />
            </div>
            <div className="flex-1 h-2 bg-line rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="text-xs font-medium text-ink w-10 text-right">{pctOfTotal}%</span>
          </div>
        )
      })}
      <div className="pt-1">
        <span className="text-[10px] text-muted flex items-center gap-1">
          Average: <span className="font-bold text-ink">{avgRating.toFixed(1)} / 5</span>
        </span>
      </div>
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
  if (remaining <= 0) return <span className="text-sm font-bold text-error">Sale ended</span>
  const d = Math.floor(remaining / 86400000)
  const h = Math.floor((remaining % 86400000) / 3600000)
  const m = Math.floor((remaining % 3600000) / 60000)
  const s = Math.floor((remaining % 60000) / 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return <span className="text-sm font-bold text-primary">Ends in: {d ? `${d}d ` : ''}{pad(h)}:{pad(m)}:{pad(s)}</span>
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
  const [moreFromStore, setMoreFromStore] = useState<CatalogueProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [quantity, setQuantity] = useState(1)
  const [feedback, setFeedback] = useState<string | null>(null)

  // Gallery
  const [mainImg, setMainImg] = useState(0)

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
  const [descriptionExpanded, setDescriptionExpanded] = useState(false)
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

  // Seller follow
  const [followerCount, setFollowerCount] = useState(0)
  const [isFollowing, setIsFollowing] = useState(false)
  const [followLoading, setFollowLoading] = useState(false)

  // Promotions
  const [promotions, setPromotions] = useState<Array<{ id: string; title: string; description: string; icon: string; type: string }>>([])

  // Sticky sidebar state
  const [isSidebarSticky, setIsSidebarSticky] = useState(false)
  const sidebarRef = useRef<HTMLDivElement>(null)
  const mainContentRef = useRef<HTMLDivElement>(null)

  const pageTitle = product ? (product.seo_title || product.name) : 'Product · OREMITECH'
  const pageDescription = product ? (product.seo_description || product.description || '') : ''
  usePageMeta(pageTitle, pageDescription)

  // Load spec template for category
  useEffect(() => {
    if (!product?.category_slug) { setSpecTemplate([]); return }
    let active = true
    const supabase = getSupabase()
    if (!supabase) return
    supabase.from('spec_templates').select('fields, categories!inner(slug)').eq('categories.slug', product.category_slug).eq('is_active', true).limit(1).maybeSingle()
      .then(({ data }) => { if (active) setSpecTemplate((data?.fields as Array<{ key: string; label: string }>) || []) })
    return () => { active = false }
  }, [product?.category_slug])

  // Load product and related data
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
        void trackActivity({
          eventType: 'product_viewed',
          productId: found.id,
          metadata: { slug: found.slug, name: found.name },
        })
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

          // Load follower count
          supabase.rpc('get_store_follower_count').then(({ data }) => {
            if (isMounted) setFollowerCount(Number(data) || 0)
          })

          // Check if current user follows
          if (user) {
            supabase.rpc('current_user_follows_store').then(({ data }) => {
              if (isMounted) setIsFollowing(Boolean(data))
            })
          }

          // Load active promotions
          supabase
            .from('promotional_banners')
            .select('id, title, subtitle, image_url, href')
            .eq('is_active', true)
            .lte('sort_order', 10)
            .order('sort_order')
            .limit(3)
            .then(({ data }) => {
              if (isMounted && data) {
                setPromotions(data.map((p: any) => ({
                  id: p.id,
                  title: p.title,
                  description: p.subtitle || '',
                  icon: p.image_url || '',
                  type: 'banner',
                })))
              }
            })
        }
        fetchRelated(found).then((rel) => {
          if (isMounted) setRelated(rel)
        })
        // Load more from same store (brand)
        if (supabase && found.brand_slug) {
          supabase
            .from('catalogue_products')
            .select('*')
            .eq('brand_slug', found.brand_slug)
            .neq('id', found.id)
            .limit(4)
            .then(({ data }) => {
              if (isMounted && data) {
                const mapped = (data as Record<string, unknown>[]).map((row) => {
                  const p = row as any
                  return {
                    id: p.id,
                    slug: p.slug,
                    name: p.name,
                    selling_price: p.selling_price,
                    comparison_price: p.comparison_price,
                    image_url: p.image_url,
                    brand_name: p.brand_name,
                    category_slug: p.category_slug,
                    category_name: p.category_name,
                    availability: p.availability,
                    rating: p.rating,
                    review_count: p.review_count,
                  } as CatalogueProduct
                })
                setMoreFromStore(mapped)
              }
            })
        }
        await loadReviews(found.id)
      }
      setLoading(false)
    }).catch(() => {
      if (isMounted) {
        setProduct(null)
        setLoading(false)
      }
    })
    return () => {
      isMounted = false
    }
  }, [identifier, fetchProductBySlug, fetchRelated, user])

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

  // Load reviews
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

  // Follow store handler
  const handleFollow = async () => {
    if (!user) {
      navigate('/login', { state: { from: `/product/${product?.slug}` } })
      return
    }
    setFollowLoading(true)
    const supabase = getSupabase()
    if (!supabase) { setFollowLoading(false); return }
    try {
      const { data, error } = await supabase.rpc('toggle_store_follow')
      if (error) throw error
      const nowFollowing = data as boolean
      setIsFollowing(nowFollowing)
      setFollowerCount((prev) => nowFollowing ? prev + 1 : prev - 1)
    } catch (err: any) {
      console.error('Follow error:', err)
    } finally {
      setFollowLoading(false)
    }
  }

  const handleAddToCart = async () => {
    if (!isAvailable) return
    const success = await addItem(product!, quantity)
    if (success) {
      setFeedback(`Added ${quantity} item(s) to your cart!`)
      setTimeout(() => setFeedback(null), 3500)
      void trackActivity({
        eventType: 'product_added_to_cart',
        productId: product!.id,
        metadata: { name: product!.name, slug: product!.slug, quantity },
      })
    } else {
      setFeedback('Unable to add item. Check available stock.')
    }
  }

  const handleBuyNow = async () => {
    if (!isAvailable) return
    if (!user) {
      navigate('/login', { state: { from: `/product/${product?.slug}?buy=1` } })
      return
    }
    const success = await addItem(product!, quantity)
    if (success) {
      void trackActivity({
        eventType: 'product_added_to_cart',
        productId: product!.id,
        metadata: { name: product!.name, slug: product!.slug, buyNow: true, quantity },
      })
      navigate('/checkout')
    }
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
      navigator.share({ title: product?.name, url: window.location.href }).catch(() => {})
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
      posthog.capture('product_review_submitted', { product_id: product!.id, rating: reviewRating })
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
      posthog.capture('product_enquiry_submitted', { product_id: product!.id })
      setEnqFeedback('Your enquiry has been logged. We\'ll contact you shortly.')
      setEnqName(''); setEnqPhone(''); setEnqMessage('')
    } catch (err: any) {
      setEnqFeedback(`Could not log enquiry: ${err.message}`)
    } finally {
      setSubmittingEnq(false)
    }
  }

  if (loading) {
    return (
      <div className="wrap py-8">
        {/* Header skeleton */}
        <div className="mb-8 animate-pulse">
          <div className="h-6 w-48 bg-muted/50 rounded mb-2" />
          <div className="h-4 w-64 bg-muted/50 rounded" />
        </div>
        {/* Gallery + Info skeleton */}
        <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
          {/* Gallery skeleton */}
          <div className="lg:col-span-1">
            <div className="card p-4">
              <div className="aspect-square rounded-xl border border-line bg-muted/50 mb-3" />
              <div className="flex gap-2">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="w-20 rounded-lg border border-line bg-muted/50 shrink-0" />
                ))}
              </div>
            </div>
          </div>
          {/* Info skeleton */}
          <div className="lg:col-span-1 min-w-0">
            <div className="card p-5 space-y-4 animate-pulse">
              <div className="h-4 w-32 bg-muted/50 rounded" />
              <div className="h-8 w-full bg-muted/50 rounded" />
              <div className="flex items-center gap-2">
                <div className="h-5 w-20 bg-muted/50 rounded" />
                <div className="h-5 w-24 bg-muted/50 rounded" />
              </div>
              <div className="h-10 w-32 bg-muted/50 rounded" />
              <div className="h-12 w-full bg-muted/50 rounded" />
              <div className="h-12 w-48 bg-primary/10 rounded" />
            </div>
          </div>
          {/* Sidebar skeleton */}
          <div className="lg:col-span-1 hidden lg:block">
            <div className="sticky top-24 space-y-4">
              <div className="h-fit rounded-xl border border-line bg-white p-5 shadow-sm space-y-4 animate-pulse">
                <div className="h-10 w-full bg-muted/50 rounded" />
                <div className="h-10 w-full bg-muted/50 rounded" />
                <div className="h-10 w-full bg-muted/50 rounded" />
                <div className="h-12 w-full bg-primary/10 rounded" />
              </div>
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
      <div className="page py-16">
        <div className="wrap text-center">
          <h1 className="text-2xl font-bold text-ink">Product Not Found</h1>
          <p className="mt-2 text-muted">The requested product could not be found or may no longer be available.</p>
          <Link to="/shop" className="btn btn-primary mt-6 inline-flex">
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

  const stockLabel = !isAvailable ? 'Out of stock' : maxStock <= 3 ? `Only ${maxStock} left` : 'In stock'
  const stockColor = !isAvailable ? 'text-error' : maxStock <= 3 ? 'text-primary' : 'text-success'

  const fallbackSpecs: Record<string, string> = {
    processor_model: product.processor_model || '',
    ram: product.ram ? `${product.ram} ${product.ram_type || ''}`.trim() : '',
    storage_capacity: product.storage_capacity ? (product.storage_type && !product.storage_capacity.toUpperCase().includes(product.storage_type.toUpperCase()) ? `${product.storage_capacity} ${product.storage_type}`.trim() : product.storage_capacity) : '',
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
  const templateLabels = new Set(specTemplate.map((f) => f.label))
  if (specTemplate.length > 0) {
    for (const f of specTemplate) {
      const value = product.extra_specs?.[f.key] || fallbackSpecs[f.key] || ''
      if (value) specs.push({ label: f.label, value })
    }
  }
  // Always auto-detect hardware fields not already covered by the template
  if (product.operating_system && !templateLabels.has('Operating System'))
    specs.push({ label: 'Operating System', value: product.operating_system })
  if (product.processor_model && !templateLabels.has('Processor'))
    specs.push({ label: 'Processor', value: product.processor_model })
  if (product.ram && !templateLabels.has('RAM'))
    specs.push({ label: 'RAM', value: `${product.ram} ${product.ram_type || ''}`.trim() })
  if (product.storage_capacity && !templateLabels.has('Storage'))
    specs.push({ label: 'Storage', value: product.storage_type && !product.storage_capacity.toUpperCase().includes(product.storage_type.toUpperCase()) ? `${product.storage_capacity} ${product.storage_type}`.trim() : product.storage_capacity })
  if (product.screen_size && !templateLabels.has('Screen Size'))
    specs.push({ label: 'Screen Size', value: product.screen_size })
  if (product.graphics && !templateLabels.has('Graphics'))
    specs.push({ label: 'Graphics', value: product.graphics })
  if (product.battery_condition && !templateLabels.has('Battery'))
    specs.push({ label: 'Battery', value: product.battery_condition })
  if (product.keyboard_layout && !templateLabels.has('Keyboard'))
    specs.push({ label: 'Keyboard', value: product.keyboard_layout })
  if (product.warranty && !templateLabels.has('Warranty'))
    specs.push({ label: 'Warranty', value: product.warranty })
  if (product.weight && !templateLabels.has('Weight'))
    specs.push({ label: 'Weight', value: product.weight })
  if (product.colour && !templateLabels.has('Colour'))
    specs.push({ label: 'Colour', value: product.colour })

  const waText = `Hello OREMITECH, I am interested in: ${product.name} (Price: ${formatKES(product.selling_price)}). Is it currently available for delivery?`
  const waLink = supportPhone ? whatsappHref(supportPhone, waText) : null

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
    <div className="min-h-screen bg-[#F1F1F2] pb-20 lg:pb-12">
    <div className="wrap py-5">
      {/* Breadcrumb - Visible on all viewports */}
      <div className="mb-4 rounded-lg border border-line bg-white px-3.5 py-2 shadow-2xs">
        <nav className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-muted" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <Link to="/shop" className="hover:text-primary">Shop</Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <Link to={`/shop?category=${product.category_slug}`} className="hover:text-primary">{product.category_name}</Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="truncate max-w-[240px] sm:max-w-md font-bold text-ink">{product.name}</span>
        </nav>
      </div>

      {/* MAIN LAYOUT: Two-column - Left content, Right sidebar */}
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        {/* LEFT COLUMN: Gallery + Product Info side-by-side on desktop, stacked on mobile */}
        <div className="lg:col-span-1" ref={mainContentRef}>
          {/* Gallery + Product Info - Two columns on desktop */}
          <div className="grid gap-6 mb-6 lg:grid-cols-[380px_1fr]">
            {/* GALLERY COLUMN */}
            <div className="lg:sticky lg:top-24">
              <ImageGallery
                images={images}
                mainImg={mainImg}
                setMainImg={setMainImg}
                flashSale={!!flashSale}
                discountPercent={discountPercent}
              />
            </div>

            {/* PRODUCT INFO COLUMN */}
            <div className="space-y-6">
              {/* Product Info Card */}
              <div className="card p-5">
                {/* Badges */}
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  {flashSale && (
                    <span className="bg-error text-white text-[10px] font-bold px-2 py-1 rounded">
                      Flash Sale
                    </span>
                  )}
                  <span className="bg-primary/10 text-primary text-[10px] font-bold px-2 py-1 rounded">
                    {product.brand_name || 'Verified Tech'}
                  </span>
                  {product.laptop_condition && (
                    <span className="bg-muted/10 text-muted text-[10px] font-semibold px-2 py-1 rounded">
                      {product.laptop_condition === 'new' ? 'Brand New' : product.laptop_condition === 'refurbished' ? 'Certified Refurbished' : 'Open Box'}
                    </span>
                  )}
                </div>

                {/* Title & Wishlist */}
                <div className="flex items-start justify-between gap-3 mb-3">
                  <h1 className="text-xl font-bold text-ink leading-snug flex-1 pr-4">
                    {product.name}
                  </h1>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(product.id)}
                    className={`p-2 rounded border transition-colors ${
                      inWishlist ? 'border-primary text-primary bg-primary/10' : 'border-line text-muted hover:border-primary hover:text-primary'
                    }`}
                    aria-label={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
                  >
                    <Heart className={`h-5 w-5 ${inWishlist ? 'fill-current' : ''}`} />
                  </button>
                </div>

                {/* Subtitle */}
                <p className="text-sm text-muted mb-3 truncate">
                  {product.brand_name} · {product.category_name}
                </p>

                {/* Rating */}
                <div className="flex items-center gap-2 mb-4">
                  <div className="flex gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`h-5 w-5 ${s <= Math.round(avgRating) ? 'fill-primary text-primary' : 'text-line'}`}
                      />
                    ))}
                  </div>
                  <span className="font-bold text-ink">{avgRating > 0 ? avgRating.toFixed(1) : 'New'}</span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('reviews')}
                    className="text-primary hover:underline text-sm font-medium"
                  >
                    ({reviewCount} reviews)
                  </button>
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-success/10 text-success ml-2">
                    <CheckCircle2 className="h-3 w-3 mr-1" /> Genuine Product
                  </span>
                </div>

                {/* Price Block */}
                <div className="flex items-end gap-3 flex-wrap mb-3">
                  <span className="text-2xl sm:text-3xl font-extrabold text-ink tabular-nums">
                    {formatKES(product.selling_price)}
                  </span>
                  {product.comparison_price && product.comparison_price > product.selling_price && (
                    <span className="text-base sm:text-lg text-muted line-through self-end tabular-nums">
                      {formatKES(product.comparison_price)}
                    </span>
                  )}
                  {discountPercent > 0 && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-extrabold bg-error/10 text-error self-end">
                      -{discountPercent}%
                    </span>
                  )}
                </div>

                {/* MOBILE VIEW: Unified stacking for mobile users */}
                <div className="lg:hidden space-y-6">
                  {/* 1. Price & Availability */}
                  <div className="space-y-2">
                    <div className="flex items-end gap-3 flex-wrap">
                      <span className="text-2xl font-extrabold text-ink tabular-nums">
                        {formatKES(product.selling_price)}
                      </span>
                      {product.comparison_price && product.comparison_price > product.selling_price && (
                        <span className="text-base text-muted line-through self-end tabular-nums">
                          {formatKES(product.comparison_price)}
                        </span>
                      )}
                      {discountPercent > 0 && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-extrabold bg-error/10 text-error self-end">
                          -{discountPercent}%
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-medium text-ink">{stockLabel}</span>
                      {maxStock > 0 && maxStock <= 10 && (
                        <span className="text-muted">({maxStock} available)</span>
                      )}
                    </div>
                  </div>

                  {/* 2. Quantity & Quick Actions */}
                  <div className="space-y-3 rounded-xl border border-line bg-page/60 p-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-bold text-muted">Quantity</span >
                      <div className="flex items-center rounded-lg border border-line bg-white overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setQuantity((q) => clampQuantity(q - 1, maxStock))}
                          disabled={quantity <= 1}
                          className="grid h-9 w-9 place-items-center hover:bg-slate-100 disabled:opacity-40"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="w-10 text-center text-sm font-bold text-ink border-x border-line">{quantity}</span>
                        <button
                          type="button"
                          onClick={() => setQuantity((q) => clampQuantity(q + 1, maxStock))}
                          disabled={quantity >= maxStock}
                          className="grid h-9 w-9 place-items-center hover:bg-slate-100 disabled:opacity-40"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div >
                    </div >
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleAddToCart}
                        disabled={!isAvailable}
                        className="btn btn-primary !h-11 gap-1.5 text-xs font-extrabold"
                      >
                        <ShoppingCart className="h-4 w-4" /> Add to Cart
                      </button>
                      <button
                        type="button"
                        onClick={handleBuyNow}
                        disabled={!isAvailable}
                        className="btn btn-dark !h-11 text-xs font-extrabold"
                      >
                        Buy Now
                      </button>
                    </div >
                    {feedback && (
                      <div className="rounded-lg border border-primary/20 bg-primary/10 p-2 text-center text-xs font-bold text-primary">
                        {feedback}
                      </div >
                    )}
                  </div >

                  {/* 3. Trust Signals */}
                  <div className="grid grid-cols-3 gap-2 py-2 border-y border-line text-center">
                    <div className="p-2">
                      <RotateCcw className="h-5 w-5 text-success mx-auto mb-1" />
                      <p className="text-[9px] font-medium text-ink leading-tight">7-Day Returns</p>
                    </div >
                    <div className="p-2">
                      <ShieldCheck className="h-5 w-5 text-success mx-auto mb-1" />
                      <p className="text-[9px] font-medium text-ink leading-tight">Genuine Products</p>
                    </div >
                    <div className="p-2">
                      <Truck className="h-5 w-5 text-success mx-auto mb-1" />
                      <p className="text-[9px] font-medium text-ink leading-tight">Fast Delivery</p>
                    </div >
                  </div >

                  {/* 4. WhatsApp Enquiry */}
                  {waLink && (
                    <a href={waLink} target="_blank" rel="noreferrer" className="btn btn-outline w-full !h-11 gap-2 text-xs font-bold">
                      <WhatsAppIcon className="h-4 w-4 text-[#25D366]" />
                      Inquire via WhatsApp
                    </a>
                  )}
                </div >

                {/* 5. Expandable Details (Mobile Only) */}
                <div className="space-y-4 border-t border-line pt-4">
                  {/* Expandable Description */}
                  {product.description && (
                    <div className="space-y-2">
                      <h3 className="text-sm font-bold text-ink">About this item</h3>
                      <div className={`prose prose-sm max-w-full text-ink transition-all ${descriptionExpanded ? '' : 'line-clamp-4'}`}>
                        {parse(DOMPurify.sanitize(product.description))}
                      </div>
                      <button
                        type="button"
                        onClick={() => setDescriptionExpanded((v) => !v)}
                        className="text-xs font-bold text-primary"
                      >
                        {descriptionExpanded ? 'Show less' : 'Read more description'}
                      </button>
                    </div >
                  )}

                  {/* Expandable Specifications */}
                  {specs.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-sm font-bold text-ink">Specifications</h3>
                      <div className={`space-y-2 transition-all ${specsExpanded ? '' : 'max-h-40 overflow-hidden'}`}>
                        <dl className="grid grid-cols-1 gap-x-4 gap-y-2 text-xs">
                          {specs.map((s) => (
                            <div key={s.label} className="flex justify-between border-b border-line pb-1">
                              <dt className="text-muted">{s.label}</dt>
<dd className="font-medium text-ink text-right">{s.value}</dd>
                            </div >
                          ))}
                        </dl>
                      </div >
                      <button
                        type="button"
                        onClick={() => setSpecsExpanded((v) => !v)}
                        className="text-xs font-bold text-primary"
                      >
                        {specsExpanded ? 'Show less specs' : 'See all specifications'}
                      </button>
                    </div >
                  )}
                </div>
              </div>
            </div>
          </div>
          {/* TABS SECTION */}
          <div className="card overflow-hidden mb-6">
            {/* Tab Navigation */}
            <div className="border-b border-line">
              <nav className="flex gap-1 overflow-x-auto no-scrollbar pb-1" role="tablist" aria-label="Product information tabs">
                <button
                  role="tab"
                  aria-selected={activeTab === 'description'}
                  onClick={() => setActiveTab('description')}
                  className={`px-4 py-3 text-sm font-semibold border-b-2 transition-colors ${
                    activeTab === 'description'
                      ? 'border-primary text-primary'
                      : 'border-transparent text-muted hover:text-ink'
                  }`}
                  id="tab-description"
                >
                  Product Details
                </button>
                <button
                  role="tab"
                  aria-selected={activeTab === 'specifications'}
                  onClick={() => setActiveTab('specifications')}
                  className={`px-4 py-3 text-sm font-semibold border-b-2 transition-colors ${
                    activeTab === 'specifications'
                      ? 'border-primary text-primary'
                      : 'border-transparent text-muted hover:text-ink'
                  }`}
                  id="tab-specifications"
                >
                  Specifications
                </button>
                <button
                  role="tab"
                  aria-selected={activeTab === 'reviews'}
                  onClick={() => setActiveTab('reviews')}
                  className={`px-4 py-3 text-sm font-semibold border-b-2 transition-colors ${
                    activeTab === 'reviews'
                      ? 'border-primary text-primary'
                      : 'border-transparent text-muted hover:text-ink'
                  }`}
                  id="tab-reviews"
                >
                  Customer Feedback ({reviewCount})
                </button>
              </nav>
            </div>

            {/* Tab Panels */}
            <div className="p-4 sm:p-6">
              {activeTab === 'description' && (
                <div className="prose prose-lg max-w-full text-ink">
                  {product.description ? parse(DOMPurify.sanitize(product.description)) : (
                    <p className="text-muted">No description available for this product.</p>
                  )}
                </div>
              )}

              {activeTab === 'specifications' && (
                <div className="space-y-6">
                  {specs.length > 0 ? (
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="card p-4">
                        <h4 className="font-bold text-ink mb-3">Key Features</h4>
                        <ul className="space-y-2">
                          {specs.slice(0, Math.ceil(specs.length / 2)).map((s) => (
                            <li key={s.label} className="flex justify-between gap-4 text-sm">
                              <span className="text-muted">{s.label}</span>
                              <span className="font-medium text-ink text-right">{s.value}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="card p-4">
                        <h4 className="font-bold text-ink mb-3">What's in the Box</h4>
                        <ul className="space-y-2">
                          {specs.slice(Math.ceil(specs.length / 2)).map((s) => (
                            <li key={s.label} className="flex justify-between gap-4 text-sm">
                              <span className="text-muted">{s.label}</span>
                              <span className="font-medium text-ink text-right">{s.value}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ) : (
                    <p className="text-muted">No specifications available.</p>
                  )}
                </div>
              )}

              {activeTab === 'reviews' && (
                <div className="space-y-6">
                  {/* Rating Summary */}
                  {reviewCount > 0 && (
                    <div className="grid gap-6 md:grid-cols-[200px_1fr]">
                      <div className="text-center py-4 border-r border-line md:border-r-0 md:border-b md:pb-6 md:border-line">
                        <div className="text-5xl font-extrabold text-ink mb-2">{avgRating.toFixed(1)}</div>
                        <div className="flex items-center justify-center gap-1 mb-2">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`h-6 w-6 ${s <= Math.round(avgRating) ? 'fill-primary text-primary' : 'text-line'}`}
                            />
                          ))}
                        </div>
                        <p className="text-muted">{reviewCount} verified review{reviewCount !== 1 ? 's' : ''}</p>
                      </div>
                      <div>
                        <RatingDistribution productId={product.id} avgRating={avgRating} reviewCount={reviewCount} />
                      </div>
                    </div>
                  )}

                  {/* Reviews List */}
                  {reviews.length === 0 ? (
                    <div className="text-center py-12">
                      <Star className="h-12 w-12 text-line mx-auto mb-4" />
                      <h3 className="text-lg font-bold text-ink mb-2">No customer reviews yet</h3>
                      <p className="text-muted">Be the first to share your experience with this product.</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {reviews.map((r) => (
                        <div key={r.id} className="card p-4">
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-bold text-ink">{r.profiles?.full_name || 'Verified Buyer'}</span>
                            <span className="text-sm text-muted">{r.created_at.slice(0, 10)}</span>
                          </div>
                          <div className="flex gap-0.5 mb-2">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                className={`h-5 w-5 ${s <= r.rating ? 'fill-primary text-primary' : 'text-line'}`}
                              />
                            ))}
                          </div>
                          <p className="text-ink">{r.body}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Write Review Form */}
                  {user && !userReview && canReview !== false && (
                    <div className="card p-4 mt-4 border-primary/20 bg-primary/5">
                      <h3 className="font-bold text-ink mb-4">Write a Review</h3>
                      <form onSubmit={handleSubmitReview} className="space-y-4">
                        <div>
                          <label className="block text-sm font-medium text-muted mb-2">Your Rating</label>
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
                                    ? 'text-primary'
                                    : 'text-line'
                                }`}
                              >
                                <Star className={`h-7 w-7 ${s <= (hoverRating || reviewRating) ? 'fill-primary' : ''}`} />
                              </button>
                            ))}
                          </div>
                        </div>
                        <textarea
                          value={reviewBody}
                          onChange={(e) => setReviewBody(e.target.value)}
                          rows={4}
                          placeholder="Share your experience with this product..."
                          className="input resize-none"
                        />
                        {reviewFeedback && <p className="text-sm font-semibold text-error">{reviewFeedback}</p>}
                        <button
                          type="submit"
                          disabled={submittingReview || !reviewRating || !reviewBody.trim()}
                          className="btn btn-primary w-full"
                        >
                          {submittingReview ? 'Submitting...' : 'Submit Review'}
                        </button>
                      </form>
                    </div>
                  )}
                  {user && userReview && (
                    <p className="text-sm font-semibold text-success">Your review is pending approval.</p>
                  )}
                  {!user && (
                    <p className="text-sm text-muted text-center py-4">
                      <Link to="/login" className="text-primary hover:underline">Sign in</Link> to leave a review.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* RELATED PRODUCTS */}
          {related.length > 0 && (
            <div className="mb-6">
              <ProductRow
                config={{
                  title: 'Related Products',
                  subtitle: 'Similar items you might like.',
                  color: 'blue',
                  see_all_link: `/shop?category=${product.category_slug}`,
                  products: related.map(toRowItem),
                }}
              />
            </div>
          )}

          {/* MORE FROM OREMITECH */}
          {moreFromStore.length > 0 && (
            <div className="mb-6">
              <ProductRow
                config={{
                  title: 'More from OREMITECH',
                  subtitle: 'Explore other products from our store.',
                  color: 'green',
                  see_all_link: `/shop?brand=${product.brand_slug}`,
                  products: moreFromStore.map(toRowItem),
                }}
              />
            </div>
          )}

          {/* Recently Viewed */}
          <RecentlyViewed currentProductId={product.id} />
        </div>

        {/* RIGHT SIDEBAR: Purchase Card (desktop), Delivery, Seller Info, Promotions (desktop + mobile) */}
        <div className="lg:col-span-1" ref={sidebarRef}>
          <div className={`lg:sticky lg:top-24 space-y-4 transition-all duration-300 ${isSidebarSticky ? 'lg:shadow-lg' : ''}`}>
            {/* PURCHASE CARD (desktop) */}
            <div className="card hidden lg:block p-5 space-y-4">
              {/* Price & Availability */}
              <div className="space-y-2">
                <div className="flex items-end gap-3 flex-wrap">
                  <span className="text-2xl font-extrabold text-ink tabular-nums">
                    {formatKES(product.selling_price)}
                  </span>
                  {product.comparison_price && product.comparison_price > product.selling_price && (
                    <span className="text-base text-muted line-through self-end tabular-nums">
                      {formatKES(product.comparison_price)}
                    </span>
                  )}
                  {discountPercent > 0 && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-error/10 text-error self-end">
                      -{discountPercent}%
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <span className={`font-medium ${stockColor}`}>
                    {stockLabel}
                  </span>
                  {maxStock > 0 && maxStock <= 10 && (
                    <span className="text-muted">({maxStock} available)</span>
                  )}
                </div>
              </div>

              {/* Quantity Selector */}
              <div className="flex items-center gap-3 pt-2 border-t border-line">
                <label className="text-sm font-bold text-muted w-12 shrink-0">Qty</label>
                <div className="flex items-center border border-line rounded-lg overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => clampQuantity(q - 1, maxStock))}
                    disabled={quantity <= 1}
                    className="h-9 w-9 flex items-center justify-center hover:bg-muted/10 disabled:opacity-40"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="w-10 text-center font-bold text-ink border-x border-line">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => clampQuantity(q + 1, maxStock))}
                    disabled={quantity >= maxStock}
                    className="h-9 w-9 flex items-center justify-center hover:bg-muted/10 disabled:opacity-40"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <span className="text-sm text-muted">Max {Math.min(10, maxStock)}</span>
              </div>

              {/* Main Action Buttons */}
              <div className="space-y-3 pt-2">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={!isAvailable}
                  className="btn btn-primary w-full gap-2 py-3 text-base"
                >
                  <ShoppingCart className="h-5 w-5" />
                  Add to Cart
                </button>

                <button
                  type="button"
                  onClick={handleBuyNow}
                  disabled={!isAvailable}
                  className="btn btn-dark w-full gap-2 py-3 text-base"
                >
                  Buy Now
                </button>

                {feedback && (
                  <div className="rounded-lg border border-primary/20 bg-primary/10 p-2 text-center text-sm font-bold text-primary">
                    {feedback}
                  </div>
                )}
              </div>

              {/* M-Pesa & WhatsApp */}
              <div className="space-y-2 pt-2 border-t border-line">
                <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/10 p-3">
                  <ShieldCheck className="h-5 w-5 text-primary shrink-0" />
                  <span className="text-sm font-medium text-ink">Pay easily with M-Pesa. Confirm payment on your phone.</span>
                </div>
                {waLink && (
                  <a href={waLink} target="_blank" rel="noreferrer" className="btn btn-outline w-full gap-2" aria-label="Chat on WhatsApp">
                    <WhatsAppIcon className="h-5 w-5 text-[#25D366]" />
                    Inquire via WhatsApp
                  </a>
                )}
              </div>

              {/* Trust badges */}
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-line text-center">
                <div className="p-2">
                  <RotateCcw className="h-6 w-6 text-success mx-auto mb-1" />
                  <p className="text-[10px] font-medium text-ink">7-Day Returns</p>
                </div>
                <div className="p-2">
                  <ShieldCheck className="h-6 w-6 text-success mx-auto mb-1" />
                  <p className="text-[10px] font-medium text-ink">Genuine Products</p>
                </div>
                <div className="p-2">
                  <Truck className="h-6 w-6 text-success mx-auto mb-1" />
                  <p className="text-[10px] font-medium text-ink">Delivery Available</p>
                </div>
              </div>
            </div>

            {/* DELIVERY & RETURNS */}
            <div className="card p-4">
              <h3 className="text-base font-bold text-ink flex items-center gap-2 mb-4">
                <Truck className="h-5 w-5 text-primary" />
                Delivery & Returns
              </h3>

              <div className="space-y-3 mb-4">
                <label className="text-sm font-bold text-muted block mb-1">City / Region</label>
                <select
                  value={deliveryCounty}
                  onChange={(e) => setDeliveryCounty(e.target.value)}
                  className="input appearance-none bg-white cursor-pointer"
                  style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2364748B' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")", backgroundRepeat: 'no-repeat', backgroundPosition: 'right 12px center', paddingRight: '40px' }}
                >
                  {KENYA_COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div className="space-y-3 mb-4">
                <label className="text-sm font-bold text-muted block mb-1">Area / Pickup Zone</label>
                <input
                  type="text"
                  value={deliveryArea}
                  onChange={(e) => setDeliveryArea(e.target.value)}
                  placeholder="e.g. Westlands, CBD, Ruiru"
                  className="input"
                />
              </div>

              {deliveryLoading && (
                <div className="text-center text-sm text-muted py-4">
                  <div className="inline-flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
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
                          opt.highlight ? 'border-primary bg-primary/5' : 'border-line hover:border-primary'
                        }`}
                      >
                        <input
                          type="radio"
                          name="delivery"
                          className="mt-1 h-4 w-4 text-primary focus:ring-primary"
                        />
                        <opt.icon className="h-6 w-6 text-primary shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-ink">{opt.title}</span>
                            {opt.badge && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-primary/10 text-primary">{opt.badge}</span>
                            )}
                          </div>
                          <p className="text-sm text-muted mt-0.5">{opt.subtitle}</p>
                          <div className="flex items-center justify-between mt-2">
                            <span className="font-bold text-ink">
                              KES {opt.fee.toLocaleString()}
                              {opt.fee === 0 && <span className="text-success ml-1">Free</span>}
                            </span>
                            <span className="text-sm text-muted">{opt.date}</span>
                          </div>
                        </div>
                      </label>
                    ))
                  ) : (
                    <p className="text-sm text-muted">{deliveryInfo.message || 'Enter your area to see delivery options.'}</p>
                  )}
                </>
              )}

              {!deliveryLoading && !deliveryInfo && (
                <p className="text-sm text-muted">Select your city and area to see delivery options.</p>
              )}

              <div className="mt-4 pt-4 border-t border-line">
                <div className="flex items-start gap-2 text-sm">
                  <RotateCcw className="h-5 w-5 text-success shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-ink">7-Day Return Policy</p>
                    <p className="text-muted">Free returns within 7 days. <Link to="/policies/returns" className="text-primary hover:underline">Details</Link></p>
                  </div>
                </div>
                <div className="mt-3 flex items-start gap-2 text-sm">
                  <Package className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-ink">Pay on Delivery</p>
                    <p className="text-muted">Available for eligible orders. <Link to="/policies/payment" className="text-primary hover:underline">Details</Link></p>
                  </div>
                </div>
              </div>
            </div>

            {/* SELLER INFORMATION */}
            <div className="card p-4">
              <h3 className="text-base font-bold text-ink flex items-center gap-2 mb-4">
                <Store className="h-5 w-5 text-primary" />
                Seller Information
              </h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                      <Store className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <p className="font-bold text-ink">OREMITECH SOLUTIONS</p>
                      <p className="text-sm text-muted">Official Store</p>
                    </div>
                  </div>
                  <button
                    onClick={handleFollow}
                    disabled={followLoading}
                    className={`btn btn-outline text-sm px-3 h-8 ${isFollowing ? 'bg-primary text-white border-primary' : ''}`}
                  >
                    {followLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : isFollowing ? (
                      <>Following <Check className="h-4 w-4 ml-1" /></>
                    ) : (
                      <>
                        <User className="h-4 w-4 mr-1" /> Follow
                      </>
                    )}
                  </button>
                </div>

                <div className="text-center py-2">
                  <p className="text-2xl font-bold text-primary">{followerCount.toLocaleString()}</p>
                  <p className="text-[10px] text-muted">Followers</p>
                </div>

                <div className="space-y-2 pt-2 border-t border-line">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted">Store Status</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-success">
                      <CheckCircle2 className="h-3 w-3" /> Verified Business
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted">Customer Support</span>
                    <span className="font-semibold text-ink">Available</span>
                  </div>
                  {reviewCount > 0 && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted">Customer Rating</span>
                      <span className="flex items-center gap-1 font-semibold text-ink">
                        <Star className="h-4 w-4 fill-primary text-primary" />
                        {avgRating.toFixed(1)} ({reviewCount} reviews)
                      </span>
                    </div>
                  )}
                  {reviewCount === 0 && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted">Customer Rating</span>
                      <span className="font-semibold text-muted">No ratings yet</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* PROMOTIONS */}
            {promotions.length > 0 && (
              <div className="card p-4">
                <h3 className="text-base font-bold text-ink flex items-center gap-2 mb-4">
                  <Tag className="h-5 w-5 text-primary" />
                  Active Promotions
                </h3>
                <div className="space-y-3 text-sm">
                  {promotions.map((promo) => (
                    <div key={promo.id} className="flex items-start gap-3 p-3 rounded-lg bg-muted/10">
                      <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                        {promo.icon ? (
                          <img src={promo.icon} alt="" className="h-5 w-5" />
                        ) : (
                          <Tag className="h-5 w-5 text-primary" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-ink">{promo.title}</p>
                        {promo.description && <p className="text-muted">{promo.description}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Sticky Bottom Bar */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-line shadow-lg px-3 py-2.5 z-50">
        <div className="flex items-center gap-2.5">
          <div className="min-w-0 shrink-0">
            <span className="block text-[10px] font-bold uppercase text-muted">Price</span>
            <span className="block text-sm font-extrabold text-ink tabular-nums">{formatKES(product.selling_price)}</span>
          </div>
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={!isAvailable}
            className="btn btn-outline flex-1 !h-11 gap-1.5 text-xs font-extrabold"
          >
            <ShoppingCart className="h-4 w-4" />
            Add to Cart
          </button>
          <button
            type="button"
            onClick={handleBuyNow}
            disabled={!isAvailable}
            className="btn btn-primary flex-1 !h-11 gap-1.5 text-xs font-extrabold"
          >
            Buy Now
          </button>
        </div>
      </div>

      {/* Mobile Bottom Padding for Sticky Bar */}
      <div className="lg:hidden h-20" />

      {/* Report Modal */}
      {reportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setReportOpen(false)} role="dialog" aria-modal="true">
          <div className="bg-white rounded-lg max-w-md w-full p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-ink">Report Incorrect Information</h2>
              <button onClick={() => setReportOpen(false)} className="p-1 text-muted hover:text-ink"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={submitReport} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-muted mb-1">Reason</label>
                <select value={reportReason} onChange={(e) => setReportReason(e.target.value)} className="select">
                  <option value="spec">Wrong specifications</option>
                  <option value="price">Wrong price</option>
                  <option value="image">Wrong image</option>
                  <option value="desc">Wrong description</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-muted mb-1">Details</label>
                <textarea value={reportDetails} onChange={(e) => setReportDetails(e.target.value)} rows={3} placeholder="Describe the issue..." className="input" />
              </div>
              <div>
                <label className="block text-sm font-medium text-muted mb-1">Your Name (optional)</label>
                <input type="text" value={reportName} onChange={(e) => setReportName(e.target.value)} placeholder="Your name" className="input" />
              </div>
              <div>
                <label className="block text-sm font-medium text-muted mb-1">Contact (optional)</label>
                <input type="tel" value={reportContact} onChange={(e) => setReportContact(e.target.value)} placeholder="Phone or email" className="input" />
              </div>
              {reportError && <p className="text-sm text-error">{reportError}</p>}
              {reportState === 'done' && <p className="text-sm text-success">Report submitted. Thank you!</p>}
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setReportOpen(false)} className="btn btn-secondary flex-1">Cancel</button>
                <button type="submit" disabled={reportState === 'sending'} className="btn btn-primary flex-1">{reportState === 'sending' ? 'Sending...' : 'Submit Report'}</button>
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
              <h2 className="text-lg font-bold text-ink">Product Enquiry</h2>
            </div>
            <form onSubmit={handleSubmitEnquiry} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-muted mb-1">Name</label>
                <input type="text" value={enqName} onChange={(e) => setEnqName(e.target.value)} placeholder="Your name" className="input" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-muted mb-1">Phone</label>
                <input type="tel" value={enqPhone} onChange={(e) => setEnqPhone(e.target.value)} placeholder="Your phone" className="input" />
              </div>
              <div>
                <label className="block text-sm font-medium text-muted mb-1">Message</label>
                <textarea value={enqMessage} onChange={(e) => setEnqMessage(e.target.value)} rows={3} placeholder="Your question about this product..." className="input" required />
              </div>
              {enqFeedback && <p className="text-sm text-error">{enqFeedback}</p>}
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => { setEnqName(''); setEnqPhone(''); setEnqMessage(''); }} className="btn btn-secondary flex-1">Cancel</button>
                <button type="submit" disabled={submittingEnq} className="btn btn-primary flex-1">{submittingEnq ? 'Sending...' : 'Send Enquiry'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
    </div>
  )
}