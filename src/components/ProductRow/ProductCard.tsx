import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Plus } from 'lucide-react'
import RatingStars from '@/components/RatingStars'

export interface ProductRowItem {
  id?: string
  name: string
  price: number
  old_price: number
  rating: number
  reviews: number
  image: string
  link: string
}

const PLACEHOLDER = '/images/products/laptop-placeholder.svg'

export function discountPercent(price: number, oldPrice: number): number {
  if (!Number.isFinite(price) || !Number.isFinite(oldPrice) || oldPrice <= 0 || price >= oldPrice) return 0
  return Math.round((1 - price / oldPrice) * 100)
}

export function formatKES(value: number): string {
  const hasCents = Math.round(value * 100) % 100 !== 0
  return `KSh ${value.toLocaleString('en-KE', {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  })}`
}

export default function ProductCard({
  product,
  onQuickAdd,
}: {
  product: ProductRowItem
  onQuickAdd?: (product: ProductRowItem) => void
}) {
  const off = discountPercent(product.price, product.old_price)
  const [added, setAdded] = useState(false)
  const lockRef = useRef(false)

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!onQuickAdd || lockRef.current) return
    lockRef.current = true
    onQuickAdd(product)
    setAdded(true)
    setTimeout(() => {
      setAdded(false)
      lockRef.current = false
    }, 1500)
  }

  return (
    <article className="flex h-full w-full flex-col overflow-hidden rounded-xl border border-line bg-white shadow-xs transition-all hover:border-[#1674e8]/40 hover:shadow-md">
      <div className="relative aspect-square w-full bg-white border-b border-slate-100">
        <Link to={product.link} aria-label={product.name} className="block h-full w-full">
          <img
            src={product.image || PLACEHOLDER}
            alt={product.name}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-contain p-2.5"
            onError={(e) => {
              e.currentTarget.src = PLACEHOLDER
            }}
          />
        </Link>
        {off > 0 && (
          <span className="absolute left-2 top-2 rounded bg-[#DC2626] px-1.5 py-0.5 text-[10px] font-extrabold text-white">
            -{off}%
          </span>
        )}
        <button
          type="button"
          aria-label={`Add ${product.name} to cart`}
          title="Add to cart"
          onClick={handleQuickAdd}
          className={`absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full text-white shadow-md transition-all active:scale-95 ${
            added ? 'bg-[#16A34A]' : 'bg-[#1674e8] hover:bg-[#0958D9] hover:scale-105'
          }`}
        >
          {added ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4 stroke-[2.5]" />}
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-1 p-3">
        <h3 className="line-clamp-2 min-h-[2.5rem] text-xs sm:text-sm font-semibold leading-snug text-[#101d38]">
          <Link to={product.link} className="hover:text-[#1674e8] transition-colors">
            {product.name}
          </Link>
        </h3>

        <RatingStars rating={product.rating} count={product.reviews} starClass="h-3.5 w-3.5" />

        <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 pt-1">
          <span className="text-sm sm:text-base font-extrabold text-[#101d38] tabular-nums">{formatKES(product.price)}</span>
          {product.old_price > product.price && (
            <span className="text-xs text-slate-400 line-through tabular-nums">{formatKES(product.old_price)}</span>
          )}
        </div>
      </div>
    </article>
  )
}
