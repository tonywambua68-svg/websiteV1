import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getSupabase } from '@/lib/supabase'

interface Banner {
  id: string
  title: string
  subtitle: string
  button_label: string
  link: string
  desktop_url: string
  mobile_url: string | null
}

export default function BannerSlot({ placement, className = '' }: { placement: string; className?: string }) {
  const [banners, setBanners] = useState<Banner[]>([])
  useEffect(() => {
    const supabase = getSupabase()
    if (!supabase) return
    const nowIso = new Date().toISOString()
    supabase
      .from('banners')
      .select('id, title, subtitle, button_label, link, desktop_url, mobile_url')
      .eq('placement', placement)
      .eq('is_active', true)
      .or(`starts_at.is.null,starts_at.lte.${nowIso}`)
      .or(`ends_at.is.null,ends_at.gt.${nowIso}`)
      .order('sort_order')
      .then(({ data }) => setBanners((data || []) as Banner[]))
  }, [placement])

  if (banners.length === 0) return null

  return (
    <div className={`space-y-3 ${className}`}>
      {banners.map((banner) => {
        const inner = (
          <>
            <picture>
              {banner.mobile_url && <source media="(max-width: 640px)" srcSet={banner.mobile_url} />}
              <img src={banner.desktop_url} alt={banner.title || 'OREMITECH promotion'} loading="lazy" className="h-full w-full object-cover" />
            </picture>
            {(banner.title || banner.button_label) && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/25 p-4 text-center text-white">
                {banner.title && <p className="font-display text-lg font-extrabold sm:text-2xl">{banner.title}</p>}
                {banner.subtitle && <p className="max-w-xl text-xs sm:text-sm">{banner.subtitle}</p>}
                {banner.button_label && (
                  <span className="mt-1 rounded-lg bg-white px-3 py-1.5 text-[11px] font-extrabold text-primary">{banner.button_label}</span>
                )}
              </div>
            )}
          </>
        )
        const cls = 'relative block aspect-[16/9] w-full overflow-hidden rounded-xl border border-line bg-page sm:aspect-[16/5]'
        return banner.link ? (
          <Link key={banner.id} to={banner.link} className={cls}>{inner}</Link>
        ) : (
          <div key={banner.id} className={cls}>{inner}</div>
        )
      })}
    </div>
  )
}