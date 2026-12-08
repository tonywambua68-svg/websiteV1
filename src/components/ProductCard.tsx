import { Link, useNavigate } from 'react-router-dom'
import type { CatalogueProduct } from '@/lib/domain'
import { availableUnits, conditionLabel, formatKES, specSummary } from '@/lib/commerce'
import { useCartStore } from '@/store/cartStore'
import { useWishlistStore } from '@/store/wishlistStore'
import { useCompareStore } from '@/store/compareStore'
import { Heart, Check, Scale, Plus, ShoppingCart } from 'lucide-react'
import RatingStars from '@/components/RatingStars'
import { useRef, useState } from 'react'

const PLACEHOLDER = '/images/products/laptop-placeholder.svg'

export default function ProductCard({ product, priority = false }: { product: CatalogueProduct; priority?: boolean }) {
  const navigate = useNavigate()
  const addItem = useCartStore((state) => state.addItem)
  const inWishlist = useWishlistStore((state) => state.ids.includes(product.id))
  const toggleWishlist = useWishlistStore((state) => state.toggle)
  const inCompare = useCompareStore((state) => state.has(product.id))
  const toggleCompare = useCompareStore((state) => state.toggle)
  const [added, setAdded] = useState(false)
  const [adding, setAdding] = useState(false)
  const [imageFailed, setImageFailed] = useState(false)
  const addLockRef = useRef(false)

  const specs = specSummary([product.processor_model, product.ram, product.storage_capacity, product.screen_size])
  const units = availableUnits(product.owned_available, product.supplier_available)
  const isOut = product.availability === 'unavailable' && units <= 0
  const needsOptionSelection = Array.isArray(product.variants) && product.variants.length > 0

  const discountPercent =
    product.comparison_price && product.comparison_price > product.selling_price
      ? Math.round(((product.comparison_price - product.selling_price) / product.comparison_price) * 100)
      : null

  const savings =
    product.comparison_price && product.comparison_price > product.selling_price
      ? product.comparison_price - product.selling_price
      : 0

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (isOut || adding || addLockRef.current) return
    if (needsOptionSelection) {
      navigate(`/product/${product.slug}`)
      return
    }
    addLockRef.current = true
    setAdding(true)
    try {
      const ok = await addItem(product, 1)
      if (ok) {
        setAdded(true)
        setTimeout(() => setAdded(false), 1800)
      }
    } finally {
      setAdding(false)
      setTimeout(() => {
        addLockRef.current = false
      }, 350)
    }
  }

  return (
    <article className="market-card group flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-[#1674e8]/50 hover:shadow-lg">
      {/* Product Image & Badges */}
      <div className="relative aspect-square w-full overflow-hidden border-b border-slate-100 bg-white p-2.5 sm:p-3 flex items-center justify-center">
        <Link to={`/product/${product.slug}`} className="block h-full w-full">
          <img
            src={imageFailed ? PLACEHOLDER : (product.image_url || PLACEHOLDER)}
            alt={product.images?.[0]?.alt || product.name}
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : 'auto'}
            decoding="async"
            className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
            onError={(event) => {
              setImageFailed(true)
              ;(event.target as HTMLImageElement).src = PLACEHOLDER
            }}
          />
        </Link>

        {/* Discount or Featured Badge */}
        {discountPercent && discountPercent > 0 ? (
          <span className="absolute left-2 top-2 z-10 inline-flex items-center rounded-md bg-[#DC2626] px-2 py-0.5 text-[10px] font-extrabold text-white shadow-xs">
            -{discountPercent}%
          </span>
        ) : product.featured ? (
          <span className="absolute left-2 top-2 z-10 inline-flex items-center rounded-md bg-[#1674e8] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white shadow-xs">
            Featured
          </span>
        ) : null}

        {/* Condition Badge */}
        {product.laptop_condition && (
          <span className="absolute bottom-2 left-2 z-10 inline-flex items-center rounded bg-[#101d38]/85 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white backdrop-blur-xs">
            {conditionLabel(product.laptop_condition)}
          </span>
        )}

        {/* Wishlist & Compare floating icons (organized neatly top-right) */}
        <div className="absolute right-2 top-2 z-20 flex flex-col gap-1.5">
          <button
            type="button"
            aria-label={inWishlist ? 'Remove from wishlist' : 'Save product'}
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              toggleWishlist(product.id)
            }}
            className={`grid h-8 w-8 place-items-center rounded-full border bg-white/95 shadow-xs transition-colors ${
              inWishlist
                ? 'border-red-200 text-[#DC2626]'
                : 'border-slate-200 text-slate-400 hover:border-[#1674e8]/40 hover:text-[#1674e8]'
            }`}
          >
            <Heart className={`h-4 w-4 ${inWishlist ? 'fill-current' : ''}`} />
          </button>

          <button
            type="button"
            aria-label={inCompare ? 'Remove from comparison' : 'Compare product'}
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              toggleCompare(product.id)
            }}
            title={inCompare ? 'In Comparison' : 'Compare'}
            className={`grid h-8 w-8 place-items-center rounded-full border bg-white/95 shadow-xs transition-colors ${
              inCompare
                ? 'border-[#1674e8]/40 bg-blue-50 text-[#1674e8]'
                : 'border-slate-200 text-slate-400 hover:border-[#1674e8]/40 hover:text-[#1674e8]'
            }`}
          >
            <Scale className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Product Information */}
      <div className="flex flex-1 flex-col gap-1 sm:gap-1.5 p-2.5 sm:p-3">
        {/* Brand + Category */}
        <div className="flex items-center justify-between gap-1 text-[10px] font-extrabold uppercase tracking-wider text-muted">
          <span className="truncate">{product.brand_name || 'Verified'}</span>
          {product.category_name && (
            <span className="truncate rounded bg-blue-50 px-1.5 py-0.5 text-[9px] font-bold text-[#1674e8] max-w-[60%]">
              {product.category_name}
            </span>
          )}
        </div>

        {/* Title */}
        <h3 className="line-clamp-2 min-h-[2.25rem] sm:min-h-[2.5rem] text-xs font-semibold leading-snug text-[#101d38] sm:text-sm">
          <Link to={`/product/${product.slug}`} className="transition-colors hover:text-[#1674e8]">
            {product.name}
          </Link>
        </h3>

        {/* Rating stars */}
        <RatingStars rating={product.rating} count={product.review_count} starClass="h-3 w-3 sm:h-3.5 sm:w-3.5" />

        {/* Hardware Specifications Snippet */}
        {specs && (
          <p className="line-clamp-1 rounded border border-slate-100 bg-slate-50 px-1.5 sm:px-2 py-0.5 sm:py-1 text-[10px] font-medium text-slate-600 sm:text-[11px]">
            {specs}
          </p>
        )}

        {/* Pricing */}
        <div className="mt-auto pt-1">
          <div className="flex flex-wrap items-baseline gap-1 sm:gap-1.5">
            <span className="text-[15px] font-extrabold text-[#101d38] tabular-nums sm:text-base">
              {formatKES(product.selling_price)}
            </span>
            {product.comparison_price && product.comparison_price > product.selling_price && (
              <span className="text-[11px] text-slate-400 line-through tabular-nums sm:text-xs">
                {formatKES(product.comparison_price)}
              </span>
            )}
          </div>
          <div className="mt-0.5 flex items-center justify-between text-[10px]">
            {savings > 0 ? (
              <span className="font-bold text-[#DC2626]">Save {formatKES(savings)}</span>
            ) : (
              <span className={`inline-flex items-center gap-1 font-bold ${isOut ? 'text-[#DC2626]' : 'text-[#16A34A]'}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${isOut ? 'bg-[#DC2626]' : 'bg-[#16A34A]'}`} />
                {isOut ? 'Out of stock' : product.owned_available > 0 ? 'In Stock' : 'Available'}
              </span>
            )}
          </div>
        </div>

        {/* Restored Visible Add to Cart (+) Button */}
        <button
          type="button"
          onClick={handleAddToCart}
          disabled={isOut || adding}
          aria-label={
            isOut
              ? `${product.name} is unavailable`
              : needsOptionSelection
                ? `Select options for ${product.name}`
                : `Add ${product.name} to cart`
          }
          className={`mt-1.5 flex h-10 w-full items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-extrabold transition-all active:scale-[0.98] ${
            isOut
              ? 'cursor-not-allowed bg-slate-100 text-slate-400'
              : added
                ? 'bg-[#16A34A] text-white shadow-xs'
                : needsOptionSelection
                  ? 'border border-[#1674e8] bg-blue-50 text-[#1674e8] hover:bg-[#1674e8] hover:text-white'
                  : 'bg-[#1674e8] text-white shadow-xs hover:bg-[#0958D9]'
          }`}
        >
          {isOut ? (
            'Out of Stock'
          ) : added ? (
            <>
              <Check className="h-4 w-4" /> Added
            </>
          ) : needsOptionSelection ? (
            <>
              <ShoppingCart className="h-3.5 w-3.5" /> Select Option
            </>
          ) : (
            <>
              <Plus className="h-4 w-4 stroke-[2.5]" /> Add to Cart
            </>
          )}
        </button>
      </div>
    </article>
  )
}
