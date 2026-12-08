import { Link, useNavigate } from 'react-router-dom'
import { useCartStore } from '@/store/cartStore'
import { X, ShoppingCart, ArrowRight, Trash2, Plus, Minus, CheckCircle2 } from 'lucide-react'
import { formatKES } from '@/lib/commerce'

const PLACEHOLDER = '/images/products/laptop-placeholder.svg'

export default function CartDrawer() {
  const { items, isDrawerOpen, setDrawerOpen, lastAddedItem, totals, updateQuantity, removeItem, error } = useCartStore()
  const navigate = useNavigate()
  const { subtotal, itemCount } = totals()

  if (!isDrawerOpen) return null

  return (
    <div className="fixed inset-0 z-50 overflow-hidden" role="dialog" aria-modal="true" aria-label="Shopping cart">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-xs transition-opacity duration-200"
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />

      {/* Slide-out Panel */}
      <div className="fixed inset-y-0 right-0 flex max-w-full pl-8 sm:pl-12">
        <div className="flex w-screen max-w-md flex-col border-l border-line bg-white shadow-2xl animate-drawer">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-line bg-[#101d38] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#1674e8] text-white">
                <ShoppingCart className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-display text-sm font-extrabold leading-tight">
                  Your Cart ({itemCount})
                </h2>
                <p className="text-[11px] text-slate-300">
                  {lastAddedItem ? 'Added to your cart' : 'Review items before checkout'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="grid h-8 w-8 place-items-center rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
              aria-label="Close cart drawer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {error && (
            <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800">
              {error}
            </div>
          )}

          {/* Compact Cart Items List (capable of displaying ~6-7 items comfortably) */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-4">
            {items.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                <div className="grid h-14 w-14 place-items-center rounded-full bg-blue-50 text-[#1674e8]">
                  <ShoppingCart className="h-7 w-7" />
                </div>
                <p className="mt-3 text-sm font-bold text-[#101d38]">Your cart is empty</p>
                <p className="mt-1 text-xs text-muted">Add laptops, monitors, or accessories to get started.</p>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false)
                    navigate('/shop')
                  }}
                  className="btn btn-primary mt-4 !h-9 px-4 text-xs font-bold"
                >
                  Browse Products
                </button>
              </div>
            ) : (
              items.map((item) => {
                const isJustAdded = lastAddedItem?.product_id === item.product_id
                return (
                  <div key={item.product_id} className="flex items-center gap-3 py-2.5">
                    <Link
                      to={`/product/${item.slug}`}
                      onClick={() => setDrawerOpen(false)}
                      className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white p-1 flex items-center justify-center"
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
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={`/product/${item.slug}`}
                          onClick={() => setDrawerOpen(false)}
                          className="line-clamp-1 text-xs font-bold text-[#101d38] hover:text-[#1674e8] transition-colors"
                        >
                          {item.name}
                        </Link>
                        {isJustAdded && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-700">
                            <CheckCircle2 className="h-2.5 w-2.5" /> Added
                          </span>
                        )}
                      </div>

                      {item.specs && (
                        <p className="mt-0.5 truncate text-[10px] text-muted">{item.specs}</p>
                      )}

                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        {/* Connected quantity stepper */}
                        <div className="inline-flex items-center overflow-hidden rounded-lg border border-slate-200 bg-white divide-x divide-slate-200">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.product_id, item.quantity - 1)}
                            className="grid h-7 w-7 place-items-center text-[#101d38] hover:bg-slate-100 transition-colors"
                            aria-label={`Decrease quantity of ${item.name}`}
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-7 text-center text-xs font-bold text-[#101d38] tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.product_id, item.quantity + 1)}
                            disabled={item.quantity >= item.max_quantity}
                            className="grid h-7 w-7 place-items-center text-[#101d38] hover:bg-slate-100 disabled:opacity-35 transition-colors"
                            aria-label={`Increase quantity of ${item.name}`}
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold text-[#101d38] tabular-nums whitespace-nowrap">
                            {formatKES(item.unit_price * item.quantity)}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeItem(item.product_id)}
                            className="grid h-7 w-7 place-items-center rounded-md text-slate-400 hover:bg-red-50 hover:text-error transition-colors"
                            aria-label={`Remove ${item.name}`}
                            title="Remove item"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>

          {/* Footer with Totals & CTAs */}
          {items.length > 0 && (
            <div className="border-t border-line bg-[#F4F6FA] p-4 space-y-3">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-bold text-muted">Subtotal ({itemCount} {itemCount === 1 ? 'item' : 'items'})</span>
                <span className="text-lg font-extrabold text-[#101d38] tabular-nums">{formatKES(subtotal)}</span>
              </div>
              <p className="text-[11px] text-muted leading-tight">
                Delivery options and charges are calculated at checkout.
              </p>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false)
                    navigate('/cart')
                  }}
                  className="btn btn-outline !h-11 w-full bg-white text-xs font-bold"
                >
                  View Cart
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false)
                    navigate('/checkout')
                  }}
                  className="btn btn-primary !h-11 w-full text-xs font-extrabold shadow-sm flex items-center justify-center gap-1.5"
                >
                  Checkout <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
