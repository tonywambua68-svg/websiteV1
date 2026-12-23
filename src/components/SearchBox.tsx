import { FormEvent, useEffect, useState, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import posthog from 'posthog-js'
import { Search, ChevronDown, Laptop, X, Tag } from 'lucide-react'
import { useProductStore } from '@/store/productStore'
import type { CatalogueProduct } from '@/lib/domain'
import { formatKES } from '@/lib/commerce'
import { CORE_CATEGORIES } from '@/lib/categories'
import { norm } from '@/lib/search'

const PLACEHOLDER = '/images/products/laptop-placeholder.svg'

interface SearchBoxProps {
  onNavigate?: () => void
  placeholder?: string
  autoFocus?: boolean
}

export default function SearchBox({ onNavigate, placeholder = 'Search laptops, HP, Dell, Core i7, 16GB RAM, SSDs...', autoFocus = false }: SearchBoxProps) {
  const navigate = useNavigate()
  const allProducts = useProductStore((state) => state.allProducts)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<CatalogueProduct[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const [category, setCategory] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)

  const debouncedClientSearch = useCallback((q: string) => {
    if (q.trim().length < 2) {
      setResults([])
      setIsOpen(false)
      return
    }
    // Client-side typo-tolerant search on all available products
    const nq = norm(q)
    const words = nq.split(' ').filter(Boolean)
    const scored = allProducts.map((p) => {
      const hay = norm([p.name, p.brand_name, p.category_name, p.processor_model, p.extra_specs ? Object.values(p.extra_specs).join(' ') : '', p.description, p.model || ''].join(' '))
      let score = 0
      let matched = true
      for (const w of words) {
        let best = 0
        const name = norm(p.name)
        const brand = norm(p.brand_name || '')
        if (name.startsWith(w)) best = 100
        else if (name.includes(w)) best = 80
        else if (brand.startsWith(w)) best = 70
        else if (brand.includes(w)) best = 60
        else if (hay.includes(w)) best = 30
        if (best === 0) { matched = false; break }
        score += best
      }
      return matched ? { p, s: score } : null
    }).filter(Boolean) as Array<{ p: CatalogueProduct; s: number }>
    scored.sort((a, b) => b.s - a.s)
    setResults(scored.slice(0, 6).map((x) => x.p))
    setIsOpen(true)
  }, [allProducts])

  useEffect(() => {
    const timer = window.setTimeout(() => debouncedClientSearch(query), 150)
    return () => window.clearTimeout(timer)
  }, [query, debouncedClientSearch])

  // Click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const term = query.trim()
    if (!term && !category) return
    // The typed text is user input, so only its shape is sent.
    posthog.capture('product_searched', {
      has_term: Boolean(term),
      term_length: term.length,
      category: category || null,
    })
    onNavigate?.()
    setIsOpen(false)
    const params = new URLSearchParams()
    if (term) params.set('q', term)
    if (category) params.set('category', category)
    navigate(`/shop?${params.toString()}`)
  }

  const handleSelectProduct = (slug: string) => {
    onNavigate?.()
    setIsOpen(false)
    navigate(`/product/${slug}`)
  }

  return (
    <div ref={containerRef} className="relative w-full">
      <form onSubmit={submit} className="flex h-11 w-full overflow-hidden rounded-md border border-line bg-white shadow-sm focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
        {/* Category prefix selector (Amazon style) */}
        <div className="hidden border-r border-line bg-slate-50 px-3 text-xs font-semibold text-slate-700 sm:flex sm:items-center">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="cursor-pointer bg-transparent text-xs font-semibold text-slate-700 outline-none pr-1"
            aria-label="Category selector"
          >
            <option value="">All Categories</option>
            {CORE_CATEGORIES.map((c) => (
              <option key={c.slug} value={c.slug}>{c.shortName}</option>
            ))}
          </select>
        </div>

        {/* Input */}
        <div className="relative flex flex-1 items-center">
          <input
            type="text"
            value={query}
            autoFocus={autoFocus}
            onChange={(event) => setQuery(event.target.value)}
            onFocus={() => {
              if (results.length > 0) setIsOpen(true)
            }}
            className="h-full w-full bg-transparent px-3 text-sm text-ink placeholder:text-slate-400 outline-none"
            placeholder={placeholder}
            aria-label="Search products"
            spellCheck="false"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                setResults([])
                setIsOpen(false)
              }}
              className="mr-2 text-slate-400 hover:text-slate-600"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Search Submit Button (Electric Blue) */}
        <button
          type="submit"
          className="flex h-full w-12 items-center justify-center bg-primary text-white transition-colors hover:bg-primary-hover focus:outline-none"
          aria-label="Search"
        >
          <Search className="h-5 w-5" />
        </button>
      </form>

      {/* Instant Suggestions Dropdown (Smart Search — typo tolerant, brand/model aware) */}
      {isOpen && results.length > 0 && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-[420px] overflow-y-auto rounded-lg border border-line bg-white py-2 shadow-2xl animate-in fade-in slide-in-from-top-2 duration-150">
          {/* Brand shortcuts */}
          <div className="px-3 pb-1.5 border-b border-line">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted">
              <Tag className="h-3 w-3" /> Quick Brands
            </div>
            <div className="flex gap-1 overflow-x-auto pb-1.5 no-scrollbar">
              {['HP', 'Dell', 'Lenovo', 'Apple', 'ASUS', 'Acer', 'Microsoft', 'Samsung'].map((brand) => (
                <button
                  key={brand}
                  type="button"
                  onClick={() => {
                    setQuery(brand)
                    setIsOpen(false)
                    navigate(`/shop?brand=${encodeURIComponent(brand)}`)
                  }}
                  className="px-2.5 py-1 rounded bg-slate-50 border border-slate-100 text-xs font-semibold text-ink hover:bg-primary hover:text-white transition-colors"
                >
                  {brand}
                </button>
              ))}
            </div>
          </div>

          {/* Product suggestions */}
          {results.length > 0 && (
            <>
              <div className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted border-b border-line">
                Products
              </div>
              <ul>
                {results.map((product) => (
                  <li key={product.id}>
                    <button
                      type="button"
                      className="flex w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-slate-50"
                      onClick={() => handleSelectProduct(product.slug as string)}
                    >
                      <img
                        src={product.image_url || PLACEHOLDER}
                        alt={product.name}
                        className="h-10 w-10 shrink-0 rounded object-contain bg-slate-50 p-1 border border-slate-100"
                        onError={(e) => {
                          e.currentTarget.src = PLACEHOLDER
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold text-ink">
                          {product.name}
                        </span>
                        <span className="block text-[11px] text-muted">
                          {product.brand_name || 'Brand'} · {product.processor_model || product.category_name}
                        </span>
                      </div>
                      <span className="shrink-0 text-xs font-bold text-primary">
                        {formatKES(product.selling_price)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}

          <div className="border-t border-line px-3 pt-2 text-center">
            <button
              type="button"
              onClick={submit}
              className="text-xs font-bold text-primary hover:underline"
            >
              View all results for &ldquo;{query}&rdquo; →
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
