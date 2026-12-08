import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useCartStore } from '@/store/cartStore'
import { Trash2, Minus, Plus, ShoppingBag, ShieldCheck, ArrowRight, Truck, CheckCircle2, Loader2 } from 'lucide-react'
import { formatKES, availabilityLabel } from '@/lib/commerce'

const PLACEHOLDER = '/images/products/laptop-placeholder.svg'

export default function Cart() {
  const { items, totals, updateQuantity, removeItem, clearCart, refreshPrices, error } = useCartStore()
  const navigate = useNavigate()
  const { subtotal, itemCount } = totals()
  const [syncing, setSyncing] = useState(false)

  useEffect(() => {
    if (items.length === 0) return
    let active = true
    setSyncing(true)
    void refreshPrices().finally(() => {
      if (active) setSyncing(false)
    })
    return () => {
      active = false
    }
  }, []) // verify live prices & stock once on cart open

  if (items.length === 0) {
    return (
      <div className="min-h-[60vh] bg-[#F4F6FA] py-14">
        <div className="wrap text-center">
          <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-blue-50 text-[#1674e8]">
            <ShoppingBag className="h-10 w-10" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-extrabold text-[#101d38] md:text-3xl">
            Your Shopping Cart is Empty
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            Explore verified business laptops, workstations, high-speed SSDs, and authentic accessories.
          </p>
          <div className="mt-6">
            <Link to="/shop" className="btn btn-primary !h-11 px-6 text-sm font-bold shadow-sm">
              Explore Laptops &amp; Accessories →
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F4F6FA] pb-24 lg:pb-12">
      <div className="wrap py-5 sm:py-7">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <div>
            <h1 className="font-display text-xl font-extrabold text-[#101d38] sm:text-2xl">
              Shopping Cart <span className="text-sm font-bold text-muted">({itemCount} {itemCount === 1 ? 'item' : 'items'})</span>
            </h1>
            <p className="mt-0.5 text-xs text-muted flex items-center gap-2">
              <span>Transparent KSh pricing · Stock verified</span>
              {syncing && (
                <span className="inline-flex items-center gap-1 text-[#1674e8] font-semibold">
                  <Loader2 className="h-3 w-3 animate-spin" /> Syncing…
                </span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void clearCart()}
            className="text-xs font-bold text-slate-500 hover:text-error transition-colors"
          >
            Clear cart
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-800">
            {error}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          {/* Compact Cart Item Table / List */}
          <div>
            <div className="overflow-hidden rounded-xl border border-line bg-white shadow-xs">
              {/* Desktop column header */}
              <div className="hidden sm:grid sm:grid-cols-[1fr_120px_110px_36px] gap-4 border-b border-line bg-slate-50/80 px-4 py-2.5 text-[11px] font-extrabold uppercase tracking-wider text-muted">
                <span>Product</span>
                <span className="text-center">Quantity</span>
                <span className="text-right">Total</span>
                <span className="sr-only">Remove</span>
              </div>

              <div className="divide-y divide-slate-100">
                {items.map((item) => (
                  <div
                    key={item.product_id}
                    className="flex flex-col gap-2.5 px-3.5 py-3 sm:grid sm:grid-cols-[1fr_120px_110px_36px] sm:items-center sm:gap-4 sm:px-4"
                  >
                    {/* Product Thumbnail + Name + Specs + Unit Price */}
                    <div className="flex items-center gap-3 min-w-0">
                      <Link
                        to={`/product/${item.slug}`}
                        className="h-14 w-14 sm:h-16 sm:w-16 shrink-0 overflow-hidden rounded-lg border border-slate-100 bg-white p-1.5 flex items-center justify-center"
                      >
                        <img
                          src={item.image_url || PLACEHOLDER}
                          alt={item.name}
                          className="h-full w-full object-contain"
                          onError={(e) => {
                            e.currentTarget.src = PLACEHOLDER
                          }}
                        />
                      </Link>
                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/product/${item.slug}`}
                          className="line-clamp-2 text-xs sm:text-sm font-bold text-[#101d38] hover:text-[#1674e8] transition-colors leading-snug"
                        >
                          {item.name}
                        </Link>
                        {item.specs && (
                          <p className="mt-0.5 truncate text-[11px] text-muted">{item.specs}</p>
                        )}
                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px]">
                          <span className="font-bold text-[#101d38] tabular-nums">
                            {formatKES(item.unit_price)}
                          </span>
                          <span className="inline-flex items-center gap-1 font-semibold text-success">
                            <CheckCircle2 className="h-3 w-3" />
                            {availabilityLabel(item.availability)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Mobile row for Quantity + Line Total + Remove; Desktop uses grid cells */}
                    <div className="flex items-center justify-between gap-3 sm:contents">
                      {/* Connected Quantity Control */}
                      <div className="flex sm:justify-center">
                        <div className="inline-flex items-center overflow-hidden rounded-lg border border-slate-200 bg-white divide-x divide-slate-200">
                          <button
                            type="button"
                            onClick={() => void updateQuantity(item.product_id, item.quantity - 1)}
                            className="grid h-9 w-9 place-items-center text-[#101d38] hover:bg-slate-100 transition-colors"
                            aria-label={`Decrease quantity of ${item.name}`}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-9 text-center text-xs font-extrabold text-[#101d38] tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => void updateQuantity(item.product_id, item.quantity + 1)}
                            disabled={item.quantity >= item.max_quantity}
                            className="grid h-9 w-9 place-items-center text-[#101d38] hover:bg-slate-100 disabled:opacity-35 transition-colors"
                            aria-label={`Increase quantity of ${item.name}`}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Line Total + Remove */}
                      <div className="flex items-center gap-3 sm:contents">
                        <p className="text-right text-sm font-extrabold text-[#101d38] tabular-nums whitespace-nowrap">
                          {formatKES(item.unit_price * item.quantity)}
                        </p>
                        <button
                          type="button"
                          onClick={() => void removeItem(item.product_id)}
                          className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-error transition-colors sm:ml-auto"
                          aria-label={`Remove ${item.name}`}
                          title="Remove item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between text-xs text-muted px-1">
              <Link to="/shop" className="font-bold text-[#1674e8] hover:underline">
                ← Continue Shopping
              </Link>
              <span>Prices in Kenyan Shillings (KES)</span>
            </div>
          </div>

          {/* Order Summary Sidebar */}
          <div className="lg:sticky lg:top-24 h-fit rounded-xl border border-line bg-white p-5 shadow-xs">
            <h2 className="font-display text-base font-extrabold text-[#101d38] border-b border-line pb-3">
              Order Summary
            </h2>

            <div className="mt-3.5 space-y-2.5 border-b border-line pb-3.5 text-xs sm:text-sm">
              <div className="flex justify-between text-muted">
                <span>Items Subtotal ({itemCount})</span>
                <span className="font-bold text-[#101d38] tabular-nums">{formatKES(subtotal)}</span>
              </div>
              <div className="flex justify-between text-muted">
                <span>Delivery fee</span>
                <span className="font-semibold text-[#1674e8]">Calculated at checkout</span>
              </div>
            </div>

            <div className="mt-3.5 flex items-baseline justify-between font-extrabold text-[#101d38]">
              <span className="text-sm">Total Payable</span>
              <span className="text-xl text-[#1674e8] tabular-nums">{formatKES(subtotal)}</span>
            </div>

            <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
              Review your items and delivery destination on the next step before placing your order.
            </p>

            <button
              type="button"
              onClick={() => navigate('/checkout')}
              className="btn btn-primary mt-4 w-full !h-11 text-sm font-extrabold shadow-sm flex items-center justify-center gap-2"
            >
              Proceed to Checkout <ArrowRight className="h-4 w-4" />
            </button>

            <div className="mt-4 space-y-2 border-t border-line pt-3.5 text-[11px] text-muted">
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-[#1674e8] shrink-0" />
                <span>Nationwide delivery across Kenya</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-success shrink-0" />
                <span>Order tracking from confirmation to delivery</span>
              </div>
            </div>
            <Link to="/help" className="mt-3 block text-center text-[11px] font-bold text-[#1674e8] hover:underline">
              Need help? Visit the Help Centre
            </Link>
          </div>
        </div>
      </div>

      {/* Mobile Sticky Checkout Bar */}
      <div className="fixed inset-x-0 bottom-14 z-30 border-t border-line bg-white/95 px-3 py-2.5 shadow-lg backdrop-blur-md lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="block text-[10px] font-bold uppercase text-muted">Subtotal ({itemCount})</span>
            <span className="block text-sm font-extrabold text-[#101d38] tabular-nums">{formatKES(subtotal)}</span>
          </div>
          <button
            type="button"
            onClick={() => navigate('/checkout')}
            className="btn btn-primary !h-10 px-5 text-xs font-extrabold shadow-sm flex items-center gap-1.5"
          >
            Checkout <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}
