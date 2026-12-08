import { useState, useCallback } from 'react'
import { Loader2, Check, X as XIcon } from 'lucide-react'

interface ProfessionalButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean
  loadingText?: string
  successText?: string
  errorText?: string
  variant?: 'primary' | 'outline' | 'secondary' | 'success'
  size?: 'sm' | 'md' | 'lg'
  onSuccess?: () => void
  onError?: () => void
  children: React.ReactNode
}

const VARIANT_CLASSES: Record<string, string> = {
  primary: 'btn-primary',
  outline: 'btn-outline',
  secondary: 'btn-secondary',
  success: 'btn-success',
}

const SIZE_CLASSES: Record<string, string> = {
  sm: 'btn-sm',
  md: '',
  lg: 'btn-lg',
}

export function ProfessionalButton({
  loading = false,
  loadingText,
  successText,
  errorText,
  variant = 'primary',
  size = 'md',
  onSuccess,
  onError,
  children,
  className = '',
  disabled,
  ...props
}: ProfessionalButtonProps) {
  const [state, setState] = useState<'idle' | 'success' | 'error'>('idle')

  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      if (disabled || loading) return
      props.onClick?.(event)
      if (state === 'idle' && props.onClick) {
        // Let the parent handle async; they control loading state
      }
    },
    [disabled, loading, state, props.onClick]
  )

  const handleSuccess = useCallback(() => {
    setState('success')
    setTimeout(() => setState('idle'), 1500)
    onSuccess?.()
  }, [onSuccess])

  const handleError = useCallback(() => {
    setState('error')
    setTimeout(() => setState('idle'), 2000)
    onError?.()
  }, [onError])

  const isActive = loading || state === 'success' || state === 'error'

  const baseClasses = `btn-professional btn ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`.trim()

  let statusContent: React.ReactNode = null
  let statusClass = ''

  if (loading) {
    statusContent = <Loader2 className="h-4 w-4 animate-spin" />
    statusClass = 'text-white opacity-100'
  } else if (state === 'success') {
    statusContent = <Check className="h-4 w-4" />
    statusClass = 'text-white'
  } else if (state === 'error') {
    statusContent = <XIcon className="h-4 w-4" />
    statusClass = 'text-white'
  }

  const displayText = loading
    ? loadingText || (children as string) || ''
    : state === 'success'
      ? successText || (children as string)
      : state === 'error'
        ? errorText || (children as string)
        : (children as string)

  return (
    <button
      className={baseClasses}
      onClick={handleClick}
      disabled={disabled || loading}
      {...props}
    >
      <span className="btn-loading absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200">
        <span className={`flex items-center gap-1.5 ${statusClass}`}>{statusContent}</span>
        {loading && loadingText}
      </span>
      <span className="relative z-10">{displayText}</span>
    </button>
  )
}

export default ProfessionalButton
