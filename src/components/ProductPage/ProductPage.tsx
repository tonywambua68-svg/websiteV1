import { Link } from 'react-router-dom'
import { ChevronRight, Heart, Share2, Star, Truck, Store, ShieldCheck } from 'lucide-react'

const product = {
  name: 'HP EliteBook 840 G6 — Core i7, 16GB RAM, 512GB SSD',
  brand: 'HP',
  subtitle: '14" FHD · Core i7-8565U · 16GB DDR4 · 512GB SSD · Windows 10 Pro',
  badge: 'Black Friday Deal',
  images: ['/images/products/laptop-placeholder.svg'],
  rating: 4.0,
  ratings_count: 332,
  price: 68500,
  old_price: 76000,
}

function formatKES(value: number): string {
  return `KES ${value.toLocaleString('en-KE')}`
}

export default function ProductPage() {
  const off = product.old_price > product.price
    ? Math.round((1 - product.price / product.old_price) * 100)
    : 0

  return (
    <div className="min-h-screen bg-slate-100 py-6">
      <div className="mx-auto max-w-[1280px] px-4">
        <nav className="mb-4 flex flex-wrap items-center gap-1 text-xs text-muted">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="h-3 w-3" />
          <Link to="/shop?category=laptops" className="hover:text-primary">Laptops</Link>
          <ChevronRight className="h-3 w-3" />
          <Link to="/shop?brand=hp" className="hover:text-primary">HP</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-ink">EliteBook 840 G6</span>
        </nav>

        <div className="grid gap-4 lg:grid-cols-[35%_40%_25%] lg:items-start">
          {/* BOX 1: GALLERY */}
          <section className="rounded-xl border border-line bg-white p-4 shadow-sm">
            <div className="flex gap-3">
              <div className="flex flex-col gap-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className={`h-12 w-12 overflow-hidden rounded-md border bg-slate-50 p-0.5 ${i === 0 ? 'border-primary' : 'border-line'}`}
                  >
                    <img src={product.images[0]} alt="" className="h-full w-full object-contain" />
                  </div>
                ))}
              </div>
              <div className="relative flex-1">
                <div className="aspect-square w-full overflow-hidden rounded-lg border border-line bg-slate-50 p-2">
                  <img src={product.images[0]} alt={product.name} className="h-full w-full object-contain" />
                </div>
                <span className="mt-1 block text-center text-[11px] font-semibold text-primary">Click to zoom</span>
                <Share2 className="absolute right-2 top-2 h-4 w-4 text-muted" />
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2 text-xs text-muted">
              <span className="font-semibold">Share this product</span>
              <span className="grid h-6 w-6 place-items-center rounded-full border border-line text-[10px] font-bold">f</span>
              <span className="grid h-6 w-6 place-items-center rounded-full border border-line text-[10px] font-bold">X</span>
              <span className="grid h-6 w-6 place-items-center rounded-full border border-line text-[10px] font-bold">W</span>
            </div>
            <Link to="/help" className="mt-2 inline-block text-[11px] font-semibold text-primary hover:underline">
              Report incorrect product information
            </Link>
          </section>

          {/* BOX 2: PRODUCT INFO */}
          <section className="rounded-xl border border-line bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <span className="rounded bg-error px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
                {product.badge}
              </span>
              <button type="button" aria-label="Save to wishlist" className="text-muted hover:text-error">
                <Heart className="h-5 w-5" />
              </button>
            </div>

            <h1 className="mt-3 line-clamp-2 font-display text-lg font-extrabold leading-snug text-ink">
              {product.name}
            </h1>
            <p className="mt-1 truncate text-xs text-muted">{product.subtitle}</p>

            <p className="mt-2 text-xs text-muted">
              Brand: <Link to="/shop?brand=hp" className="font-semibold text-primary hover:underline">{product.brand}</Link>
              {' | '}
              <Link to="/shop?brand=hp" className="font-semibold text-primary hover:underline">Visit the {product.brand} store</Link>
            </p>

            <div className="mt-2 flex items-center gap-1.5 text-xs">
              <span className="flex items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star key={s} className={`h-3.5 w-3.5 ${s <= Math.round(product.rating) ? 'fill-amber text-amber' : 'text-slate-300'}`} />
                ))}
              </span>
              <span className="font-bold text-ink">{product.rating.toFixed(1)}</span>
              <Link to="/help" className="text-primary hover:underline">({product.ratings_count} ratings)</Link>
            </div>

            <div className="my-4 border-t border-line" />

            <div className="flex flex-wrap items-center gap-3">
              <span className="text-2xl font-extrabold text-ink">{formatKES(product.price)}</span>
              <span className="text-sm text-muted line-through">{formatKES(product.old_price)}</span>
              {off > 0 && (
                <span className="rounded bg-error px-2 py-0.5 text-xs font-extrabold text-white">-{off}%</span>
              )}
            </div>
          </section>

          {/* BOX 3: BUY BOX */}
          <section className="rounded-xl border border-line bg-white p-5 shadow-sm lg:sticky lg:top-4">
            <p className="text-2xl font-extrabold text-ink">{formatKES(product.price)}</p>
            <p className="mt-1 flex items-center gap-1 text-xs font-bold text-success">
              <ShieldCheck className="h-4 w-4" /> In Stock
            </p>

            <div className="mt-4 border-t border-line pt-4">
              <p className="flex items-center gap-1.5 text-xs font-bold text-ink">
                <Truck className="h-4 w-4 text-primary" /> Deliver to
              </p>
              <div className="mt-2 grid gap-2">
                <select className="input w-full text-xs" defaultValue="Kenya">
                  <option>Kenya</option>
                </select>
                <select className="input w-full text-xs" defaultValue="Nairobi">
                  <option>Nairobi</option>
                </select>
                <select className="input w-full text-xs" defaultValue="CBD - Koja / River Road">
                  <option>CBD - Koja / River Road</option>
                </select>
              </div>
              <p className="mt-2 flex items-center gap-1 text-xs text-muted">
                <Store className="h-3.5 w-3.5 text-primary" /> + shipping KES 79 to CBD - Koja / River Road
              </p>
            </div>

            <div className="mt-4 grid gap-2">
              <button type="button" className="btn btn-primary !h-11 w-full font-bold">Add to cart</button>
              <button type="button" className="btn btn-dark !h-11 w-full font-bold">Buy Now</button>
            </div>

            <div className="mt-4 space-y-1.5 text-[11px]">
              <div className="flex justify-between"><span className="text-muted">Sold by</span><span className="font-semibold text-ink">OremiTech</span></div>
              <div className="flex justify-between"><span className="text-muted">Returns</span><Link to="/policies/returns" className="font-semibold text-primary hover:underline">Easy return within 7 days</Link></div>
              <div className="flex justify-between"><span className="text-muted">Warranty</span><span className="font-semibold text-ink">6 months</span></div>
            </div>

            <button type="button" className="btn btn-outline mt-4 !h-10 w-full text-xs font-bold">
              <Heart className="mr-1.5 h-4 w-4" /> Add to Wishlist
            </button>
          </section>
        </div>
      </div>
    </div>
  )
}