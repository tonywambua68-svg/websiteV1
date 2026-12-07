import { Link } from 'react-router-dom'
import type { CatalogueProduct } from '@/lib/domain'
import { availableUnits, conditionLabel, formatKES, specSummary } from '@/lib/commerce'
import { useCartStore } from '@/store/cartStore'
import { useWishlistStore } from '@/store/wishlistStore'
import { useCompareStore } from '@/store/compareStore'
import { Heart, Check, Scale, ShoppingCart } from 'lucide-react'
import RatingStars from '@/components/RatingStars'
import { useState } from 'react'

const PLACEHOLDER = '/images/products/laptop-placeholder.svg'

export default function ProductCard({ product, priority = false }: { product: CatalogueProduct; priority?: boolean }) {
  const addItem = useCartStore((state) => state.addItem)
  const inWishlist = useWishlistStore((state) => state.ids.includes(product.id))
  const toggleWishlist = useWishlistStore((state) => state.toggle)
  const inCompare = useCompareStore((state) => state.has(product.id))
  const toggleCompare = useCompareStore((state) => state.toggle)
  const [added, setAdded] = useState(false)
  const [imageFailed, setImageFailed] = useState(false)

  const specs = specSummary([product.processor_model, product.ram, product.storage_capacity, product.screen_size])
  const units = availableUnits(product.owned_available, product.supplier_available)
  const isOut = product.availability === 'unavailable' && units <= 0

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
    if (isOut) return
    const ok = await addItem(product, 1)
    if (ok) {
      setAdded(true)
      setTimeout(() => setAdded(false), 1800)
    }
  }

  return (
    <article className="market-card group flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white transition-all duration-200 hover:-translate-y-1 hover:border-primary/50 hover:shadow-xl">
      {/* Product Image & Badges */}
      <div className="relative aspect-square w-full overflow-hidden border-b border-slate-100 bg-white p-3 flex items-center justify-center">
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

        {/* Discount Badge */}
        {discountPercent && discountPercent > 0 ? (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-jumia-red px-2 py-0.5 text-[10px] font-extrabold text-white shadow-xs z-10">
            <span>-{discountPercent}%</span>
          </span>
        ) : product.featured ? (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-primary px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white shadow-xs z-10">
            Featured
          </span>
        ) : null}

        {/* Condition Badge */}
        {product.laptop_condition && (
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded bg-ink/90 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white backdrop-blur-xs z-10">
            {conditionLabel(product.laptop_condition)}
          </span>
        )}

        {/* Wishlist & Compare floating icons */}
        <div className="absolute right-2 top-2 z-20 flex flex-col gap-1.5">
          <button
            type="button"
            aria-label={inWishlist ? 'Remove from wishlist' : 'Save product'}
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              toggleWishlist(product.id)
            }}
            className={`grid h-10 w-10 place-items-center rounded-full border bg-white/95 shadow-xs transition-colors ${
              inWishlist ? 'border-jumia-red/30 text-jumia-red' : 'border-slate-200 text-slate-400 hover:border-primary/40 hover:text-primary hover:bg-primary/5'
            }`}
          >
            <Heart className={`h-5 w-5 ${inWishlist ? 'fill-current' : ''}`} />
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
            className={`grid h-10 w-10 place-items-center rounded-full border bg-white/95 shadow-xs transition-colors ${
              inCompare ? 'border-primary/40 bg-blue-50 text-primary' : 'border-slate-200 text-slate-400 hover:border-primary/40 hover:text-primary hover:bg-primary/5'
            }`}
          >
            <Scale className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Product Information */}
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        {/* Brand + Category */}
        <div className="flex items-center justify-between gap-1 text-[10px] font-extrabold uppercase tracking-wider text-muted">
          <span className="truncate">{product.brand_name || 'Verified'}</span>
          {product.category_name && (
            <span className="truncate rounded bg-primary/10 px-1.5 py-0.5 text-[9px] font-bold text-primary">
              {product.category_name}
            </span>
          )}
        </div>

        {/* Title */}
        <h3 className="line-clamp-2 min-h-[3rem] text-xs font-semibold leading-snug text-ink sm:text-sm">
          <Link to={`/product/${product.slug}`} className="transition-colors hover:text-primary">
            {product.name}
          </Link>
        </h3>

        {/* Rating stars */}
        <RatingStars rating={product.rating} count={product.review_count} starClass="h-3 w-3" />

        {/* Hardware Specifications Snippet */}
        {specs && (
          <p className="line-clamp-1 rounded border border-primary/10 bg-primary/5 px-2 py-1 text-[11px] font-medium text-primary">
            {specs}
          </p>
        )}

        {/* Pricing */}
        <div className="mt-auto pt-1">
          <div className="flex flex-wrap items-baseline gap-1.5">
            <span className="text-base font-black text-jumia-text tabular-nums sm:text-lg">
              {formatKES(product.selling_price)}
            </span>
            {product.comparison_price && product.comparison_price > product.selling_price && (
              <span className="text-sm text-muted line-through tabular-nums">
                {formatKES(product.comparison_price)}
              </span>
            )}
            {savings > 0 && (
              <span className="inline-flex items-center gap-1 font-bold text-jumia-red">
                Save {formatKES(savings)}
              </span>
            )}
          </div>
          <div className="mt-0.5 flex items-center justify-between text-[10px]">
            {savings > 0 ? (
              <span className="font-bold text-jumia-red">Save {formatKES(savings)}</span>
            ) : (
              <span className={`inline-flex items-center gap-1 font-bold ${isOut ? 'text-jumia-red' : 'text-jumia-green'}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${isOut ? 'bg-jumia-red' : 'bg-jumia-green'}`} />
                {isOut ? 'Out of stock' : product.owned_available > 0 ? 'In Stock' : 'Available'}
              </span>
            )}
          </div>
        </div>

        {/* Prominent Add to Cart CTA */}
        <button
          type="button"
          onClick={handleAddToCart}
          disabled={isOut}
          className={`mt-1.5 flex h-11 w-full items-center justify-center gap-1.5 rounded-lg text-xs font-black transition-all active:scale-[0.98] ${
            isOut
              ? 'cursor-not-allowed bg-slate-100 text-slate-400'
              : added
                ? 'bg-jumia-green text-white shadow-xs'
                : 'bg-primary text-white shadow-xs hover:bg-primary-hover'
          }`}
        >
          {added ? (
            <>
              <Check className="h-3.5 w-3.5" /> Added to Cart
            </>
          ) : (
            <>
              <ShoppingCart className="h-3.5 w-3.5" /> {isOut ? 'Unavailable' : 'Add to Cart'}
            </>
          )}
        </button>
      </div>
    </article>
  )
}
