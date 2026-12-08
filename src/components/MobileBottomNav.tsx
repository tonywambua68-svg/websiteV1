import { Link, useLocation } from 'react-router-dom'
import { Home, LayoutGrid, Search, ShoppingCart, User } from 'lucide-react'
import { useCartStore } from '@/store/cartStore'

export default function MobileBottomNav({ onOpenCategories }: { onOpenCategories?: () => void }) {
  const location = useLocation()
  const cartCount = useCartStore((s) => s.items.reduce((sum, item) => sum + item.quantity, 0))

  if (
    location.pathname.startsWith('/checkout') ||
    location.pathname.startsWith('/product/') ||
    location.pathname.startsWith('/admin')
  ) {
    return null
  }

  const handleOpenCategories = () => {
    if (onOpenCategories) {
      onOpenCategories()
    } else {
      window.dispatchEvent(new CustomEvent('open-category-drawer'))
    }
  }

  const navItems = [
    { icon: Home, label: 'Home', path: '/' },
    { icon: LayoutGrid, label: 'Categories', path: '', action: handleOpenCategories },
    { icon: Search, label: 'Search', path: '/shop' },
    { icon: ShoppingCart, label: 'Cart', path: '/cart', badge: cartCount },
    { icon: User, label: 'Account', path: '/account' },
  ]

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden shadow-lg" aria-label="Mobile Bottom Navigation">
      <div className="grid h-14 grid-cols-5 items-center">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = item.path === '' ? false : location.pathname === item.path
          
          const handleClick = (e: React.MouseEvent) => {
            if (item.action) {
              e.preventDefault()
              item.action!()
            }
          }

          return (
            <Link
              key={item.label}
              to={item.path}
              onClick={handleClick}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors ${
                isActive ? 'text-primary' : 'text-slate-500 hover:text-ink'
              }`}
            >
              <div className="relative">
                <Icon className={`h-5 w-5 ${isActive ? 'text-primary' : 'text-slate-500'}`} />
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-1 -right-2 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-amber px-1 text-[9px] font-black text-ink">
                    {item.badge}
                  </span>
                )}
              </div>
              <span>{item.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
