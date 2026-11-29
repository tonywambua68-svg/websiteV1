import { useSettingsStore } from '@/store/settingsStore'

type Variant = 'profile' | 'share'

interface SocialLinksProps {
  variant?: Variant
  size?: 'sm' | 'md'
  className?: string
}

const X_PATH =
  'M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.64 7.584H.47l8.6-9.835L0 1.154h7.594l5.243 6.932 6.064-6.933ZM17.61 20.644h2.039L6.486 3.24H4.298l13.312 17.404Z'
const FACEBOOK_PATH =
  'M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073Z'
const WHATSAPP_PATH =
  'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z'

export default function SocialLinks({ variant = 'profile', size = 'md', className = '' }: SocialLinksProps) {
  const settings = useSettingsStore((state) => state.settings)
  const whatsapp = settings.whatsapp_e164?.replace(/\D/g, '') || ''
  const pageUrl = typeof window !== 'undefined' ? window.location.href : ''

  const xHref =
    variant === 'share'
      ? `https://twitter.com/intent/tweet?url=${encodeURIComponent(pageUrl)}`
      : settings.social_x_url || ''
  const fbHref =
    variant === 'share'
      ? `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(pageUrl)}`
      : settings.social_facebook_url || ''
  const waHref = whatsapp
    ? variant === 'share'
      ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(pageUrl)}`
      : `https://wa.me/${whatsapp}`
    : ''

  const box = size === 'sm' ? 'h-7 w-7' : 'h-9 w-9'
  const icon = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'

  const items = [
    { key: 'x', label: 'X (Twitter)', href: xHref, color: '#101820', path: X_PATH },
    { key: 'facebook', label: 'Facebook', href: fbHref, color: '#1877F2', path: FACEBOOK_PATH },
    { key: 'whatsapp', label: 'WhatsApp', href: waHref, color: '#25D366', path: WHATSAPP_PATH },
  ].filter((item) => Boolean(item.href))

  if (items.length === 0) return null

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {items.map((item) => (
        <a
          key={item.key}
          href={item.href}
          target="_blank"
          rel="noreferrer noopener"
          aria-label={item.label}
          title={item.label}
          className={`${box} grid place-items-center rounded-full border border-line bg-card transition hover:-translate-y-0.5 hover:shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`}
        >
          <svg viewBox="0 0 24 24" className={icon} fill={item.color} aria-hidden="true">
            <path d={item.path} />
          </svg>
        </a>
      ))}
    </div>
  )
}