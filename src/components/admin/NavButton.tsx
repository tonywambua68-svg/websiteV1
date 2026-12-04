import { useNavigate } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'

interface NavButtonProps {
  label: string
  to: string
  icon?: React.ComponentType<{ className?: string }>
  variant?: 'primary' | 'outline' | 'ghost'
  size?: 'sm' | 'md'
  disabled?: boolean
  className?: string
}

export function NavButton({ label, to, icon: Icon, variant = 'ghost', size = 'sm', disabled, className }: NavButtonProps) {
  const navigate = useNavigate()

  const base = 'inline-flex items-center gap-1.5 rounded-lg text-xs font-bold transition-colors focus:outline-none focus-2 focus-2-ring-primary focus-2-ring-offset-2 disabled:opacity-50 disabled:pointer-events-none'
  const variants: Record<string, string> = {
    primary: 'bg-[#1674E8] text-white hover:bg-[#0f5fc4]',
    outline: 'border border-line bg-white text-[#101828] hover:bg-[#F5F7FB]',
    ghost: 'text-[#1674E8] hover:text-[#0f5fc4] hover:underline',
  }
  const sizes: Record<string, string> = {
    sm: 'px-2 py-1.5',
    md: 'px-3 py-2',
  }

  return (
    <button
      type="button"
      onClick={() => navigate(to)}
      disabled={disabled}
      className={`${base} ${variants[variant]} ${sizes[size]} ${className || ''}`}
      aria-label={label}
    >
      {Icon && <Icon className={`h-3 w-3 ${variant === 'primary' || variant === 'outline' ? 'text-current' : 'text-[#1674E8]'}`} />}
      {label}
      {!Icon && variant !== 'ghost' && <ChevronRight className="h-3 w-3" />}
    </button>
  )
}
