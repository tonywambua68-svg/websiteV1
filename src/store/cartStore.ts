import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import posthog from 'posthog-js'
import { getSupabase } from '@/lib/supabase'
import { asCatalogue, type CatalogueProduct } from '@/lib/domain'
import { availableUnits, clampQuantity, lineTotal, specSummary } from '@/lib/commerce'
import { isProductUuid } from '@/lib/productIds'
import { trackActivity } from '@/lib/activity'


export interface CartLine {
  product_id: string
  slug: string
  name: string
  image_url: string | null
  unit_price: number
  quantity: number
  max_quantity: number
  availability: CatalogueProduct['availability']
  specs?: string | null
}

interface CartState {
  items: CartLine[]
  error: string | null
  isDrawerOpen: boolean
  lastAddedItem: CartLine | null
  setDrawerOpen: (open: boolean) => void
  addItem: (product: CatalogueProduct, quantity?: number, openDrawer?: boolean) => Promise<boolean>
  updateQuantity: (productId: string, quantity: number) => Promise<void>
  removeItem: (productId: string) => Promise<void>
  clearCart: () => Promise<void>
  totals: () => { subtotal: number; itemCount: number }
  refreshPrices: () => Promise<boolean>
  syncToServer: () => Promise<void>
  syncFromServer: () => Promise<void>
}

function lineFromProduct(product: CatalogueProduct, quantity: number): CartLine {
  const max = Math.max(1, Math.min(10, availableUnits(product.owned_available, product.supplier_available)))
  const specs = specSummary([product.processor_model, product.ram, product.storage_capacity]) || null
  return {
    product_id: product.id,
    slug: product.slug,
    name: product.name,
    image_url: product.image_url,
    unit_price: Number(product.selling_price),
    quantity,
    max_quantity: max,
    availability: product.availability,
    specs,
  }
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      error: null,
      isDrawerOpen: false,
      lastAddedItem: null,
      setDrawerOpen: (open) => set({ isDrawerOpen: open }),

      addItem: async (product, quantity = 1, openDrawer = true) => {
        const maxAvailable = availableUnits(product.owned_available, product.supplier_available)
        const existing = get().items.find((item) => item.product_id === product.id)
        const effectiveMax = Math.max(1, Math.min(10, maxAvailable))
        const nextQty = clampQuantity((existing?.quantity ?? 0) + quantity, effectiveMax)
        if (nextQty < (existing?.quantity ?? 0) + quantity) {
          set({ error: `Only ${effectiveMax} can be added.` })
          if (nextQty < 1) return false
        } else {
          set({ error: null })
        }
        const line = lineFromProduct(product, nextQty)
        set({
          items: existing
            ? get().items.map((item) => (item.product_id === product.id ? line : item))
            : [...get().items, line],
          isDrawerOpen: openDrawer,
          lastAddedItem: line,
        })
        const addedQuantity = nextQty - (existing?.quantity ?? 0)
        if (addedQuantity > 0) {
          posthog.capture('product_added_to_cart', {
            product_id: product.id,
            quantity: addedQuantity,
            unit_price: line.unit_price,
            currency: 'KES',
            availability: product.availability,
          })
        }
        await get().syncToServer()
        void trackActivity({
          eventType: 'cart_updated',
          productId: product.id,
          cartId: get().items.length ? undefined : undefined,
          metadata: { action: 'add', product_name: product.name, quantity: nextQty },
        })
        return true
      },

      updateQuantity: async (productId, quantity) => {
        if (quantity <= 0) {
          await get().removeItem(productId)
          return
        }
        const current = get().items.find((item) => item.product_id === productId)
        if (!current) return
        const safe = clampQuantity(quantity, current.max_quantity)
        if (safe < 1) return
        set({
          error: safe < quantity ? `Only ${current.max_quantity} are available.` : null,
          items: get().items.map((item) => (item.product_id === productId ? { ...item, quantity: safe } : item)),
        })
        await get().syncToServer()
        void trackActivity({
          eventType: 'cart_updated',
          productId,
          metadata: { action: 'update', quantity: safe },
        })
      },

      removeItem: async (productId) => {
        const removed = get().items.find((item) => item.product_id === productId)
        if (removed) {
          posthog.capture('product_removed_from_cart', {
            product_id: productId,
            quantity: removed.quantity,
            unit_price: removed.unit_price,
            currency: 'KES',
          })
        }
        set({ items: get().items.filter((item) => item.product_id !== productId), error: null })
        await get().syncToServer()
        void trackActivity({
          eventType: 'cart_updated',
          productId,
          metadata: { action: 'remove' },
        })
      },

      clearCart: async () => {
        set({ items: [], error: null })
        await get().syncToServer()
        void trackActivity({
          eventType: 'cart_updated',
          metadata: { action: 'clear' },
        })
      },

      totals: () => {
        const items = get().items
        const subtotal = Math.round(items.reduce((sum, item) => sum + lineTotal(item.unit_price, item.quantity), 0) * 100) / 100
        const itemCount = items.reduce((sum, item) => sum + item.quantity, 0)
        return { subtotal, itemCount }
      },

      refreshPrices: async () => {
        const supabase = getSupabase()
        const cartItems = get().items
        if (cartItems.length === 0) return true
        if (!supabase) return false

        const ids = [...new Set(cartItems.map((item) => item.product_id).filter(isProductUuid))]
        const slugs = [...new Set(cartItems
          .filter((item) => !isProductUuid(item.product_id))
          .map((item) => item.slug || item.product_id)
          .filter(Boolean))]
        const rows: Record<string, unknown>[] = []

        if (ids.length) {
          const { data, error } = await supabase.from('catalogue_products').select('*').in('id', ids)
          if (error || !data) {
            set({ error: 'Could not verify current product availability. Please try again before ordering.' })
            return false
          }
          rows.push(...data as Record<string, unknown>[])
        }
        if (slugs.length) {
          const { data, error } = await supabase.from('catalogue_products').select('*').in('slug', slugs)
          if (error || !data) {
            set({ error: 'Could not verify current product availability. Please try again before ordering.' })
            return false
          }
          rows.push(...data as Record<string, unknown>[])
        }

        const products = rows.map((row) => asCatalogue(row))
        const byId = new Map(products.map((product) => [String(product.id), product]))
        const bySlug = new Map(products.map((product) => [product.slug.toLocaleLowerCase('en'), product]))
        const next: CartLine[] = []
        let note: string | null = null
        for (const item of cartItems) {
          const product = byId.get(item.product_id)
            ?? bySlug.get((item.slug || item.product_id).trim().toLocaleLowerCase('en'))
          if (!product) {
            note = 'A cart item was removed because it is not linked to a published store product.'
            continue
          }
          const max = Math.min(10, availableUnits(product.owned_available, product.supplier_available))
          if (max < 1) {
            note = 'An unavailable product was removed from the cart.'
            continue
          }
          const quantity = Math.min(item.quantity, max)
          if (quantity !== item.quantity) note = 'A quantity was reduced to match current stock.'
          if (product.selling_price !== item.unit_price) note = note ?? 'A price changed. The cart shows the current selling price.'
          next.push(lineFromProduct(product, quantity))
        }
        set({ items: next, error: note })
        await get().syncToServer()
        return next.length === cartItems.length
      },

      syncToServer: async () => {
        const supabase = getSupabase()
        if (!supabase) return
        const { data: authUser } = await supabase.auth.getUser()
        if (!authUser.user) return
        const { data: cart, error } = await supabase
          .from('carts')
          .upsert({ user_id: authUser.user.id }, { onConflict: 'user_id' })
          .select('id')
          .maybeSingle()
        if (error || !cart) return
        await supabase.from('cart_items').delete().eq('cart_id', cart.id)
        if (get().items.length === 0) return
        await supabase.from('cart_items').insert(
          get().items.map((item) => ({
            cart_id: cart.id,
            product_id: item.product_id,
            quantity: item.quantity,
          })),
        )
      },

      syncFromServer: async () => {
        const supabase = getSupabase()
        if (!supabase) return
        const { data: authUser } = await supabase.auth.getUser()
        if (!authUser.user) return
        const { data: cart } = await supabase.from('carts').select('id').eq('user_id', authUser.user.id).maybeSingle()
        if (!cart) return
        const { data: items } = await supabase.from('cart_items').select('product_id, quantity').eq('cart_id', cart.id)
        if (!items?.length) return
        const { data: products } = await supabase.from('catalogue_products').select('*').in('id', items.map((item) => item.product_id))
        const byId = new Map((products ?? []).map((row) => [String(row.id), asCatalogue(row as Record<string, unknown>)]))
        const lines = items
          .map((item) => {
            const product = byId.get(String(item.product_id))
            if (!product) return null
            const quantity = clampQuantity(Number(item.quantity), availableUnits(product.owned_available, product.supplier_available))
            if (quantity < 1) return null
            return lineFromProduct(product, quantity)
          })
          .filter((line): line is CartLine => Boolean(line))
        if (lines.length) set({ items: lines })
      },
    }),
    { name: 'oremitech-cart', partialize: (state) => ({ items: state.items }) },
  ),
)
