import { Link } from 'react-router-dom'
import {
  ChevronRight,
  Heart,
  Share2,
  Facebook,
  Twitter,
  MessageCircle,
  Flag,
  Star,
  Truck,
  Store,
  RotateCcw,
  ShieldCheck,
  MapPin,
  Users,
} from 'lucide-react'

const product = {
  name: 'HP EliteBook 840 G8 — Core i7, 16GB RAM, 512GB SSD',
  brand: 'HP',
  images: ['/images/products/laptop-placeholder.svg'],
  price: 89999,
  old_price: 166999,
  flash_sale: { ends_at: '', stock_limit: 20, stock_left: 15 },
  rating: 4.5,
  ratings_count: 153,
  warranty: '6 months warranty',
  seller: { name: 'OREMITECH Official', score: 98, followers: 1240 },
  delivery: [{ area: 'Nairobi CBD', pickup_fee: 79, door_fee: 199 }],
}

function formatKES(value: number): string {
  return `KSh ${value.toLocaleString('en-KE')}`
}

export default function ProductPage() {
  const off =
    product.old_price > product.price
      ? Math.round((1 - product.price / product.old_price) * 100)
      : 0
  const stockPct = Math.min(
    100,
    Math.round((product.flash_sale.stock_left / product.flash_sale.stock_limit) * 100),
  )

  return (
    <div className="wrap py-6">
      <nav className="flex flex-wrap items-center gap-1 text-xs text-muted">
        <Link to="/" className="hover:text-primary">Home</Link>
        <ChevronRight className="h-3 w-3" />
        <Link to="/shop?category=laptops" className="hover:text-primary">Laptops</Link>
        <ChevronRight className="h-3 w-3" />
        <Link to="/shop?brand=hp" className="hover:text-primary">{product.brand}</Link>
        <ChevronRight className="h-3 w-3" />
        <span className="line-clamp-1 text-ink">{product.name}</span>
      </nav>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="rounded-2xl border border-line bg-white p-6 shadow-sm">
          <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
            <div>
              <div className="aspect-square w-full overflow-hidden rounded-xl border border-line bg-slate-50 p-3">
                <img
                  src={product.images[0]}
                  alt={product.name}
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="mt-3 flex items-center gap-2">
                {product.images.map((src, i) => (
                  <div
                    key={i}
                    className={`h-14 w-14 overflow-hidden rounded-lg border bg-white p-1 ${i === 0 ? 'border-primary' : 'border-line'}`}
                  >
                    <img src={src} alt="" className="h-full w-full object-contain" />
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center gap-3 text-muted">
                <span className="text-xs font-semibold">Share this product</span>
                <Facebook className="h-4 w-4" />
                <Twitter className="h-4 w-4" />
                <MessageCircle className="h-4 w-4" />
              </div>
              <button type="button" className="mt-3 inline-flex items-center gap-1 text-xs text-muted hover:text-error">
                <Flag className="h-3.5 w-3.5" /> Report incorrect product information
              </button>
            </div>

            <div>
              <div className="flex items-start justify-between gap-3">
                <span className="rounded-full bg-error px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-white">
                  Flash Sale
                </span>
                <button type="button" aria-label="Save to wishlist" className="grid h-9 w-9 place-items-center rounded-full border border-line text-muted hover:text-error">
                  <Heart className="h-5 w-5" />
                </button>
              </div>

              <h1 className="mt-3 font-display text-xl font-extrabold leading-snug text-ink md:text-2xl">
                {product.name}
              </h1>

              <p className="mt-2 text-xs text-muted">
                Brand: <Link to="/shop?brand=hp" className="font-semibold text-primary hover:underline">{product.brand}</Link>
                {' | '}
                <Link to="/shop?brand=hp" className="font-semibold text-primary hover:underline">Similar products from {product.brand}</Link>
              </p>

              <div className="mt-4 overflow-hidden rounded-xl border border-error/30">
                <div className="flex items-center justify-between bg-error px-4 py-2 text-white">
                  <span className="text-sm font-extrabold">Flash Sales</span>
                  <span className="text-xs font-bold">Time Left: 01d : 13h : 29m</span>
                </div>
                <div className="p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-2xl font-extrabold text-ink">{formatKES(product.price)}</span>
                    <span className="text-sm text-muted line-through">{formatKES(product.old_price)}</span>
                    {off > 0 && (
                      <span className="rounded bg-error px-2 py-0.5 text-xs font-extrabold text-white">-{off}%</span>
                    )}
                  </div>
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-error" style={{ width: `${stockPct}%` }} />
                  </div>
                  <p className="mt-1.5 text-xs font-semibold text-muted">{product.flash_sale.stock_left} items in stock</p>
                </div>
              </div>

              <p className="mt-4 flex items-center gap-1.5 text-xs text-muted">
                <Truck className="h-4 w-4 text-primary" />
                + shipping from <span className="font-bold text-ink">{formatKES(product.delivery[0].pickup_fee)}</span> to {product.delivery[0].area}
              </p>

              <div className="mt-2 flex items-center gap-1.5 text-xs">
                <span className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star key={s} className={`h-3.5 w-3.5 ${s <= Math.round(product.rating) ? 'fill-amber text-amber' : 'text-slate-300'}`} />
                  ))}
                </span>
                <span className="font-bold text-ink">{product.rating.toFixed(1)}</span>
                <span className="text-primary">({product.ratings_count} verified ratings)</span>
              </div>

              <button type="button" className="btn btn-primary mt-5 w-full !h-12 text-sm font-bold shadow-md">
                Add to cart
              </button>

              <div className="mt-4 rounded-xl border border-primary/20 bg-blue-50/60 p-4">
                <p className="text-sm font-bold text-ink">Promotions</p>
                <p className="mt-1 text-xs text-muted">Pay easily with M-Pesa. Order now and confirm payment on your phone.</p>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
            <h2 className="font-display text-base font-bold text-ink">Delivery &amp; Returns</h2>
            <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-muted">
              <MapPin className="h-4 w-4 text-primary" /> Choose your location
            </p>
            <div className="mt-2 grid gap-2">
              <select className="input w-full text-sm">
                <option>Nairobi</option>
              </select>
              <select className="input w-full text-sm">
                <option>Nairobi CBD</option>
              </select>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <div className="flex items-start gap-2.5">
                <Store className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div>
                  <p className="font-bold text-ink">Pickup Station</p>
                  <p className="text-muted">From {formatKES(product.delivery[0].pickup_fee)} · Ready in 1–2 days</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div>
                  <p className="font-bold text-ink">Door Delivery</p>
                  <p className="text-muted">From {formatKES(product.delivery[0].door_fee)} · Ready in 2–4 days</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div>
                  <p className="font-bold text-ink">Return Policy</p>
                  <p className="text-muted">Easy return, quick refund</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                <div>
                  <p className="font-bold text-ink">Warranty</p>
                  <p className="text-muted">{product.warranty}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-white p-5 shadow-sm">
            <h2 className="font-display text-base font-bold text-ink">Seller Information</h2>
            <p className="mt-3 text-sm font-bold text-ink">{product.seller.name}</p>
            <div className="mt-2 flex items-center gap-4 text-xs text-muted">
              <span className="flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-amber text-amber" /> {product.seller.score}% positive</span>
              <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {product.seller.followers.toLocaleString()} followers</span>
            </div>
            <button type="button" className="btn btn-outline mt-4 !h-10 w-full text-xs font-bold">Follow</button>
          </div>
        </div>
      </div>

      <section className="mt-10">
        <h2 className="font-display text-lg font-bold text-ink">Sponsored products</h2>
        <p className="mt-1 text-xs text-muted">Similar products you may like.</p>
      </section>
    </div>
  )
}