import { Share2, Mail, Facebook, X as XIcon, Link as LinkIcon, Phone } from 'lucide-react'
import { whatsappHref } from '@/lib/commerce'

interface SocialShareProps {
  title: string
  url: string
  phone?: string
  image?: string
  className?: string
}

export default function SocialShare({ title, url, phone, image, className }: SocialShareProps) {
  const whatsappText = `Check out ${title} on OREMITECH`
  const whatsappUrl = phone ? whatsappHref(phone, `${whatsappText}\n${url}`) : undefined
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`
  const twitterUrl = `https://x.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`
  const emailUrl = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`Check out ${title} on OREMITECH:\n${url}`)}`

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      /* clipboard unavailable */
    }
  }

  const shares = [
    {
      label: 'WhatsApp',
      href: whatsappUrl,
      icon: Phone,
      color: 'bg-[#25D366] text-white hover:bg-[#20BA59]',
      disabled: !whatsappUrl,
    },
    {
      label: 'Facebook',
      href: facebookUrl,
      icon: Facebook,
      color: 'bg-[#1877F2] text-white hover:bg-[#166FE5]',
    },
    {
      label: 'X (Twitter)',
      href: twitterUrl,
      icon: XIcon,
      color: 'bg-[#000000] text-white hover:bg-[#333333]',
    },
    {
      label: 'Email',
      href: emailUrl,
      icon: Mail,
      color: 'bg-[#EA4335] text-white hover:bg-[#D9302B]',
    },
  ]

  return (
    <div className={`flex flex-wrap gap-2 ${className || ''}`}>
      {shares.map((share) => (
        share.disabled ? null : (
          <a
            key={share.label}
            href={share.href!}
            target="_blank"
            rel="noreferrer noopener"
            className={`flex items-center justify-center w-10 h-10 rounded-lg text-xs font-bold transition-colors ${share.color} disabled:opacity-50 disabled:cursor-not-allowed ${share.disabled ? 'disabled' : ''}`}
            aria-label={`Share on ${share.label}`}
          >
            <share.icon className="h-5 w-5" />
          </a>
        )
      ))}
      <button
        type="button"
        onClick={copyToClipboard}
        className="flex items-center justify-center w-10 h-10 rounded-lg border border-line text-ink hover:bg-primary hover:text-white transition-colors"
        aria-label="Copy link"
      >
        <LinkIcon className="h-5 w-5" />
      </button>
    </div>
  )
}
