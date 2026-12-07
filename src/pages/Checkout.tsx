import { useState, FormEvent, useEffect, useRef } from 'react'
import { useNavigate, Link, useLocation, Navigate } from 'react-router-dom'
import { useCartStore } from '@/store/cartStore'
import { useAuthStore } from '@/store/authStore'
import { useSettingsStore } from '@/store/settingsStore'
import { getSupabase } from '@/lib/supabase'
import { isProductUuid } from '@/lib/productIds'
import { getCheckoutAttemptToken } from '@/lib/checkoutAttempt'
import { trackActivity } from '@/lib/activity'
import { triggerEmailOutbox, triggerPushDispatch } from '@/lib/emailTrigger'
import {
  CheckCircle2,
  Truck,
  ShieldCheck,
  Phone,
  ArrowLeft,
  AlertCircle,
  Printer,
  CreditCard,
  Home,
  MapPin,
  User,
  ChevronRight,
  ChevronLeft,
  Lock,
  Radio,
  Circle,
  Edit2,
  ChevronDown,
  ChevronUp,
  Smartphone,
  Send,
  Zap,
  Store,
  RotateCcw,
  XCircle,
  ShoppingCart,
  FileText,
  CreditCard as CreditCardIcon,
  Phone as PhoneIcon,
  Mail,
} from 'lucide-react'
import { formatKES, normalizePhone, isKenyanPhone, whatsappHref } from '@/lib/commerce'
import { KENYA_COUNTIES } from '@/lib/kenyaCounties'
import InvoiceDocument, { type InvoiceView } from '@/components/invoice/InvoiceDocument'
import { resolvePaymentMode, canSubmitOrder, type PaymentMode } from '@/lib/paymentSelection'
import { printInvoice } from '@/lib/printInvoice'
import { WhatsAppIcon } from '@/components/WhatsAppIcon'

const PLACEHOLDER = '/images/products/laptop-placeholder.svg'

type CheckoutStep = 'cart' | 'delivery' | 'review' | 'payment' | 'confirmation'

const STEP_LABELS: Record<CheckoutStep, string> = {
  cart: 'Cart',
  delivery: 'Delivery Details',
  review: 'Order Review',
  payment: 'Payment',
  confirmation: 'Confirmation',
}

const STEP_ICONS: Record<CheckoutStep, React.ElementType> = {
  cart: ShoppingCart,
  delivery: MapPin,
  review: FileText,
  payment: CreditCardIcon,
  confirmation: CheckCircle2,
}

export default function Checkout() {
  const CheckoutSkeleton = () => (
    <div className="wrap py-8">
      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="card p-5 space-y-6">
          <div className="h-6 w-1/4 bg-muted/50 rounded animate-pulse" />
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="space-y-1">
                  <div className="h-4 w-1/3 bg-muted/50 rounded animate-pulse" />
                  <div className="h-10 w-full bg-muted/50 rounded animate-pulse" />
                </div>
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="space-y-1">
                  <div className="h-4 w-1/3 bg-muted/50 rounded animate-pulse" />
                  <div className="h-10 w-full bg-muted/50 rounded animate-pulse" />
                </div>
              ))}
            </div>
            <div className="space-y-1">
              <div className="h-4 w-1/3 bg-muted/50 rounded animate-pulse" />
              <div className="h-20 w-full bg-muted/50 rounded animate-pulse" />
            </div>
          </div>
          <div className="h-10 w-full bg-muted/50 rounded animate-pulse mt-4" />
        </div>

        <div className="lg:col-span-1">
          <div className="sticky top-24 card p-5 space-y-5">
            <div className="h-6 w-1/3 bg-muted/50 rounded animate-pulse" />
            <div className="max-h-60 space-y-3 overflow-y-auto border-b border-line pb-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="h-10 w-10 shrink-0 rounded border border-line bg-muted/50 animate-pulse" />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="h-4 w-3/4 bg-muted/50 rounded animate-pulse" />
                    <div className="h-3 w-1/4 bg-muted/50 rounded animate-pulse" />
                  </div>
                  <div className="h-6 w-24 shrink-0 bg-muted/50 rounded animate-pulse" />
                </div>
              ))}
            </div>
            <div className="space-y-3">
              <div className="h-4 w-1/4 bg-muted/50 rounded animate-pulse" />
              <div className="h-10 w-full bg-muted/50 rounded animate-pulse" />
            </div>
            <div className="space-y-3 text-sm">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="flex justify-between">
                  <div className="h-4 w-1/3 bg-muted/50 rounded animate-pulse" />
                  <div className="h-4 w-20 bg-muted/50 rounded animate-pulse" />
                </div>
              ))}
              <div className="flex justify-between border-t border-line pt-3">
                <div className="h-6 w-16 bg-muted/50 rounded animate-pulse" />
                <div className="h-6 w-24 bg-muted/50 rounded animate-pulse" />
              </div>
            </div>
            <div className="h-10 w-full bg-muted/50 rounded animate-pulse mt-4" />
            <div className="h-10 w-full bg-muted/50 rounded animate-pulse mt-2" />
          </div>
        </div>
      </div>
    </div>
  )

  const navigate = useNavigate()
  const location = useLocation()
  const { items, totals, clearCart, refreshPrices } = useCartStore()
  const { user, isAuthenticated, checkAuth } = useAuthStore()
  const supportPhone = useSettingsStore((state) => state.settings.whatsapp_e164)
  const { subtotal } = totals()
  const [paybill, setPaybill] = useState<{ enabled: boolean; number: string | null; business_name: string | null; instructions: string | null }>({ enabled: false, number: null, business_name: null, instructions: null })
  const [stkEnabled, setStkEnabled] = useState(false)
  useEffect(() => {
    const supabase = getSupabase()
    if (!supabase) return
    supabase.from('payment_settings').select('*').limit(1).maybeSingle().then(({ data }) => {
      if (data) {
        setPaybill({ enabled: !!data.paybill_enabled, number: data.paybill_number, business_name: data.paybill_business_name, instructions: data.paybill_instructions })
        setStkEnabled(data.stk_enabled !== false)
      } else {
        setStkEnabled(false)
      }
    })
  }, [])

  useEffect(() => {
    if (items.length === 0) return
    void trackActivity({
      eventType: 'checkout_started',
      metadata: { item_count: items.length, subtotal },
    })
  }, [items, subtotal])
  const paybillNumber = paybill.number
  const paybillEnabled = paybill.enabled && !!paybill.number
  const mpesaAvailable = paybillEnabled || stkEnabled

  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const submissionLock = useRef(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [orderPlaced, setOrderPlaced] = useState(false)
  const [confirmedOrderNumber, setConfirmedOrderNumber] = useState('')
  const [confirmedOrderTotal, setConfirmedOrderTotal] = useState<number | null>(null)
  const [referenceSubmitted, setReferenceSubmitted] = useState(false)
  const [paymentReference, setPaymentReference] = useState('')
  const [stkPaymentState, setStkPaymentState] = useState<'idle' | 'starting' | 'pending' | 'confirmed' | 'failed' | 'manual' | 'unknown'>('idle')
  const [stkPaymentMessage, setStkPaymentMessage] = useState<string | null>(null)
  const [showPreview, setShowPreview] = useState(false)
  const [selectedPaymentMode, setSelectedPaymentMode] = useState<PaymentMode>('none')

  const [deliveryFee, setDeliveryFee] = useState(0)
  const [deliveryZoneId, setDeliveryZoneId] = useState<string | null>(null)
  const [deliveryZone, setDeliveryZone] = useState<string | null>(null)
  const [deliverySupported, setDeliverySupported] = useState(false)
  const [deliveryMessage, setDeliveryMessage] = useState<string | null>(null)
  const [codEligible, setCodEligible] = useState(false)
  const [deliveryMethod, setDeliveryMethod] = useState<string | null>(null)
  const [feeCalculating, setFeeCalculating] = useState(false)
  const [customerConfirmsDeliveryFee, setCustomerConfirmsDeliveryFee] = useState(false)
  const [isOutsideNairobi, setIsOutsideNairobi] = useState(false)

  const [currentStep, setCurrentStep] = useState<CheckoutStep>('delivery')
  const [completedSteps, setCompletedSteps] = useState<Set<CheckoutStep>>(new Set())

  const [couponCode, setCouponCode] = useState('')
  const [couponApplied, setCouponApplied] = useState<{ code: string; discount: number } | null>(null)
  const [couponError, setCouponError] = useState<string | null>(null)
  const [couponLoading, setCouponLoading] = useState(false)
  const deliveryRequestId = useRef(0)

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    county: 'Nairobi',
    town: '',
    area: '',
    street: '',
    deliveryNotes: '',
  })

  type SavedAddress = { id: string; label: string; recipient_name: string; phone: string; location: string; instructions: string | null; is_default: boolean }
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([])
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null)
  const [saveAddress, setSaveAddress] = useState(true)
  const customerIdRef = useRef<string | null>(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [isGuest, setIsGuest] = useState(false)

  useEffect(() => {
    checkAuth().then(() => {
      setAuthChecked(true)
      if (!isAuthenticated) setIsGuest(true)
    })
    refreshPrices()
  }, [checkAuth, refreshPrices, isAuthenticated])

  useEffect(() => {
    if (!authChecked || !user) return
    const parts = (user.full_name || '').trim().split(/\s+/).filter(Boolean)
    setFormData((current) => ({
      ...current,
      firstName: current.firstName || parts[0] || '',
      lastName: current.lastName || parts.slice(1).join(' '),
      phone: current.phone || user.phone || '',
      email: current.email || user.email || '',
    }))
  }, [authChecked, user])

  useEffect(() => {
    if (!authChecked || !user) return
    const supabase = getSupabase()
    if (!supabase) return
    let active = true
    ;(async () => {
      const { data: customer } = await supabase
        .from('customers')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle()
      if (!active || !customer) return
      customerIdRef.current = customer.id as string
      const { data } = await supabase
        .from('customer_addresses')
        .select('id, label, recipient_name, phone, location, instructions, is_default')
        .eq('customer_id', customer.id)
        .order('is_default', { ascending: false })
      if (active && Array.isArray(data)) setSavedAddresses(data as SavedAddress[])
    })()
    return () => { active = false }
  }, [authChecked, user])

  const applySavedAddress = (id: string) => {
    setSelectedAddressId(id)
    const addr = savedAddresses.find((a) => a.id === id)
    if (!addr) return
    const parts = addr.recipient_name.trim().split(/\s+/).filter(Boolean)
    setFormData((current) => ({
      ...current,
      firstName: parts[0] || current.firstName,
      lastName: parts.slice(1).join(' ') || current.lastName,
      phone: addr.phone || current.phone,
      town: addr.location.split(',')[1]?.trim() || current.town,
      street: addr.location.split(' - ')[1]?.trim() || current.street,
      deliveryNotes: addr.instructions || '',
    }))
  }

  useEffect(() => {
    if (!formData.county || !formData.town) {
      setDeliveryFee(0)
      setDeliveryZoneId(null)
      setDeliveryZone(null)
      setDeliverySupported(false)
      setDeliveryMessage(null)
      setCodEligible(false)
      setDeliveryMethod(null)
      setCustomerConfirmsDeliveryFee(false)
      return
    }

    const isNairobi = formData.county === 'Nairobi'
    setIsOutsideNairobi(!isNairobi)

    if (isNairobi) {
      setDeliverySupported(true)
      setDeliveryZone('Nairobi Metro')
      setDeliveryZoneId('nairobi-tbd')
      setDeliveryFee(0)
      setDeliveryMessage('Delivery fee will be confirmed after order placement.')
      setCodEligible(false)
      setDeliveryMethod('standard')
      setCustomerConfirmsDeliveryFee(false)
      return
    }

    setFeeCalculating(true)
    const abortController = new AbortController()
    const requestId = ++deliveryRequestId.current

    ;(async () => {
      try {
        const supabase = getSupabase()
        if (!supabase) {
          setDeliveryMessage('Delivery is temporarily unavailable. Please try again later.')
          setFeeCalculating(false)
          return
        }

        const { data, error } = await supabase.functions.invoke('get-delivery-fees', {
          body: {
            county: formData.county,
            town: formData.town,
            subtotal: subtotal,
          },
          signal: abortController.signal,
        })

        if (error) throw error
        if (requestId !== deliveryRequestId.current) return

        setDeliverySupported(data.supported ?? false)
        setDeliveryZoneId(data.zone_id ?? null)
        setDeliveryZone(data.zone_name ?? null)
        setDeliveryFee(data.supported ? (data.delivery_fee ?? 0) : 0)
        setDeliveryMessage(data.message ?? null)
        setCodEligible(data.cod_eligible ?? false)
        setDeliveryMethod(data.delivery_method ?? null)
      } catch (err: any) {
        if (err.name === 'AbortError') return
        if (requestId !== deliveryRequestId.current) return
        setDeliverySupported(false)
        setDeliveryMessage('Delivery is temporarily unavailable. Please try again later.')
        setDeliveryFee(0)
      } finally {
        if (requestId === deliveryRequestId.current) {
          setFeeCalculating(false)
        }
      }
    })()

    return () => abortController.abort()
  }, [formData.county, formData.town, subtotal, getSupabase])

  const appliedCouponCode = couponApplied?.code
  useEffect(() => {
    if (!appliedCouponCode) return
    const supabase = getSupabase()
    if (!supabase) return
    let active = true
    supabase.rpc('validate_coupon', { p_code: appliedCouponCode, p_subtotal: subtotal }).then(({ data }) => {
      if (!active) return
      const res = data as { valid?: boolean; code?: string; discount?: number } | null
      if (res?.valid) setCouponApplied({ code: String(res.code), discount: Number(res.discount) || 0 })
      else setCouponApplied(null)
    })
    return () => { active = false }
  }, [appliedCouponCode, subtotal])

  useEffect(() => {
    if (!orderPlaced || selectedPaymentMode !== 'mpesa' || stkPaymentState !== 'pending') return
    const supabase = getSupabase()
    if (!supabase) return
    let attempts = 0
    const poll = async () => {
      attempts += 1
      const { data, error } = await supabase.rpc('track_order', {
        p_number: confirmedOrderNumber,
        p_phone: normalizePhone(formData.phone),
      })
      if (!error && data?.found) {
        if (data.payment_status === 'confirmed') {
          setStkPaymentState('confirmed')
          setStkPaymentMessage('M-PESA payment confirmed.')
          return true
        }
        if (data.payment_status === 'failed') {
          setStkPaymentState('failed')
          setStkPaymentMessage('The STK payment did not complete. Contact the store before retrying or paying again.')
          return true
        }
      }
      return attempts >= 12
    }
    let stopped = false
    const timer = setInterval(() => {
      void poll().then((done) => {
        if (done && !stopped) clearInterval(timer)
      })
    }, 5000)
    void poll().then((done) => {
      if (done) clearInterval(timer)
    })
    return () => { stopped = true; clearInterval(timer) }
  }, [orderPlaced, selectedPaymentMode, stkPaymentState, confirmedOrderNumber, formData.phone])

  if (items.length === 0 && !orderPlaced) {
    return <Navigate to="/cart" replace />
  }

  const hasSupplierItems = items.some((item) => item.availability === 'supplier')
  const shippingFee = deliveryFee
  const couponDiscount = couponApplied?.discount ?? 0
  const totalAmount = Math.max(0, subtotal - couponDiscount) + shippingFee
  const previewSettings = useSettingsStore.getState().settings
  const isNairobiCounty = formData.county === 'Nairobi'
  const customerFullName = `${formData.firstName.trim()} ${formData.lastName.trim()}`
  const fullDestination = `${formData.county}, ${formData.town.trim()}${formData.area.trim() ? `, ${formData.area.trim()}` : ''} - ${formData.street.trim() || 'N/A'}`

  const invoicePreview: InvoiceView = {
    invoiceNumber: confirmedOrderNumber ? `PROFORMA ${confirmedOrderNumber}` : 'PROFORMA — PENDING',
    issuedAt: new Date().toISOString(),
    orderNumber: confirmedOrderNumber || 'Pending order',
    paymentStatus: 'pending',
    currency: previewSettings.currency || 'KES',
    business: {
      name: previewSettings.business_name || 'OREMITECH SOLUTIONS',
      website: 'https://oremitech.co.ke',
      email: previewSettings.store_email || undefined,
      phone: previewSettings.whatsapp_e164 || undefined,
      location: previewSettings.store_location || undefined,
    },
    customer: {
      name: customerFullName || 'Customer',
      email: formData.email || null,
      phone: formData.phone || undefined,
      deliveryAddress: [formData.street, formData.town, formData.county].filter(Boolean).join(', ') || null,
    },
    items: items.map((i) => ({ name: i.name, quantity: i.quantity, unitPrice: i.unit_price, lineTotal: i.unit_price * i.quantity })),
    subtotal,
    discount: couponDiscount,
    deliveryFee: shippingFee,
    tax: 0,
    total: totalAmount,
    amountPaid: 0,
    balance: totalAmount,
    payment: { method: selectedPaymentMode === 'mpesa' ? 'mpesa_paybill' : 'cash_on_delivery', status: 'pending', reference: null },
  }

  const canProceedFromDelivery = () => {
    return formData.firstName.trim() && formData.lastName.trim() && isKenyanPhone(formData.phone) && formData.town.trim()
  }

  const canProceedFromReview = () => {
    return canProceedFromDelivery() && (deliverySupported || isNairobiCounty) && selectedPaymentMode !== 'none'
  }

  const applyCoupon = async () => {
    const code = couponCode.trim().toUpperCase()
    if (!code) { setCouponError('Enter a coupon code.'); return }
    const supabase = getSupabase()
    if (!supabase) { setCouponError('Coupons are temporarily unavailable.'); return }
    setCouponLoading(true)
    setCouponError(null)
    const { data, error } = await supabase.rpc('validate_coupon', { p_code: code, p_subtotal: subtotal })
    setCouponLoading(false)
    if (error) { setCouponApplied(null); setCouponError('Coupons are temporarily unavailable. Please try again later.'); return }
    const res = data as { valid?: boolean; code?: string; discount?: number; message?: string } | null
    if (res?.valid) {
      setCouponApplied({ code: String(res.code), discount: Number(res.discount) || 0 })
      setCouponCode(String(res.code))
    } else {
      setCouponApplied(null)
      setCouponError(res?.message || 'That coupon cannot be applied.')
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (submitting || submissionLock.current) return
    setErrorMessage(null)

    if (!formData.firstName.trim() || !formData.lastName.trim()) {
      setErrorMessage('Please enter your full customer name.')
      return
    }

    if (!isKenyanPhone(formData.phone)) {
      setErrorMessage('Please provide a valid Kenyan phone number (e.g. 0712345678 or 254712345678).')
      return
    }

    if (!formData.town.trim()) {
      setErrorMessage('Please provide your town or neighborhood.')
      return
    }
    if (feeCalculating || !deliverySupported || !deliveryZoneId) {
      if (isNairobiCounty) {
        if (!customerConfirmsDeliveryFee) {
          setErrorMessage('Please confirm that you understand the delivery fee will be confirmed after order placement.')
          return
        }
      } else {
        setErrorMessage(deliveryMessage || 'Wait for a supported delivery fee before placing your order.')
        return
      }
    }
    if (!canSubmitOrder({ paybillEnabled, stkEnabled, codEligible }, selectedPaymentMode)) {
      setErrorMessage('Checkout is temporarily unavailable: no payment method is currently offered for your area. Please contact the store or try again later.')
      return
    }
    if (selectedPaymentMode === 'delivery' && !codEligible) {
      setErrorMessage('Cash on delivery is not available for this location.')
      return
    }
    if (selectedPaymentMode === 'mpesa' && !mpesaAvailable) {
      setErrorMessage('M-PESA is not available. Please contact the store.')
      return
    }

    submissionLock.current = true
    setSubmitting(true)
    setLoading(true)

    let productsVerified = false
    try {
      productsVerified = await refreshPrices()
    } catch {
      setErrorMessage('We could not verify the products in your cart. Please try again before placing the order.')
      setSubmitting(false)
      setLoading(false)
      submissionLock.current = false
      return
    }
    if (!productsVerified) {
      const cartStatus = useCartStore.getState()
      setErrorMessage(cartStatus.error || 'A product is no longer available from the store. Review your cart and try again.')
      setSubmitting(false)
      setLoading(false)
      submissionLock.current = false
      return
    }
    const refreshedCart = useCartStore.getState()
    const checkoutItems = refreshedCart.items
    const refreshedSubtotal = refreshedCart.totals().subtotal
    if (checkoutItems.length === 0) {
      setErrorMessage('Your cart no longer has products available from the store. Please return to the shop and add available products.')
      setSubmitting(false)
      setLoading(false)
      submissionLock.current = false
      return
    }
    if (checkoutItems.some((item) => !isProductUuid(item.product_id))) {
      setErrorMessage('A cart item could not be matched to a store product. Please remove it and add the product again from the shop.')
      setSubmitting(false)
      setLoading(false)
      submissionLock.current = false
      return
    }
    if (refreshedSubtotal !== subtotal) {
      setErrorMessage('Your cart prices or stock were updated. Review the refreshed cart and delivery total before placing the order.')
      setSubmitting(false)
      setLoading(false)
      return
    }

    const normalizedPhone = normalizePhone(formData.phone)

    try {
      const supabase = getSupabase()
      if (!supabase) {
        throw new Error('Checkout is temporarily unavailable because the store database is not configured.')
      }

      try {
        const orderFingerprint = JSON.stringify({
          cart: checkoutItems.map((item) => [item.product_id, item.quantity]),
          phone: normalizedPhone,
          customer: customerFullName,
          email: formData.email.trim().toLowerCase(),
          destination: fullDestination,
          instructions: formData.deliveryNotes.trim(),
          payment_method: selectedPaymentMode === 'mpesa' ? 'mpesa_paybill' : 'cash_on_delivery',
          delivery_zone_id: isNairobiCounty ? null : deliveryZoneId,
          delivery_method: deliveryMethod,
          is_outside_nairobi: isOutsideNairobi,
        })
        const checkoutToken = getCheckoutAttemptToken(orderFingerprint)
        const { data, error } = await supabase.rpc('place_order', {
          payload: {
            customer_name: customerFullName,
            phone: normalizedPhone,
            email: formData.email.trim() || null,
            delivery_location: fullDestination,
            county: formData.county,
            town: formData.town.trim(),
            delivery_instructions: formData.deliveryNotes.trim() || null,
            coupon_code: couponApplied?.code ?? null,
            payment_method: selectedPaymentMode === 'mpesa' ? 'mpesa_paybill' : 'cash_on_delivery',
            payment_reference: null,
            checkout_token: checkoutToken,
            delivery_zone_name: isNairobiCounty ? 'Nairobi Metro' : (deliveryZone ?? null),
            delivery_zone_id: isNairobiCounty ? null : (deliveryZoneId ?? null),
            delivery_method: deliveryMethod ?? null,
            is_outside_nairobi: isOutsideNairobi,
            items: checkoutItems.map((item) => ({
              product_id: item.product_id,
              variant_id: null,
              quantity: item.quantity,
            })),
          },
        })

        if (error) throw error
        if (!data) throw new Error('The store did not confirm the order. Please try again.')
        const orderId = String((data as any).order_id || (data as any).id || '')
        const orderNumber = String((data as any).order_number || '')
        const confirmedTotal = Number((data as any).total)
        if (!isProductUuid(orderId) || !orderNumber || !Number.isFinite(confirmedTotal)) {
          throw new Error('The store response was incomplete. Your order may have been recorded; retrying safely will check the same order.')
        }
        setConfirmedOrderNumber(orderNumber)
        setConfirmedOrderTotal(confirmedTotal)
        setReferenceSubmitted(false)
        setOrderPlaced(true)
        setCurrentStep('confirmation')
        setCompletedSteps(prev => new Set([...prev, 'cart', 'delivery', 'review', 'payment']))
        triggerPushDispatch()
        if (saveAddress && customerIdRef.current) {
          void (async () => {
            try {
              await supabase.from('customer_addresses').insert({
                customer_id: customerIdRef.current,
                label: 'Delivery',
                recipient_name: customerFullName,
                phone: normalizedPhone,
                location: fullDestination,
                instructions: formData.deliveryNotes.trim() || null,
                is_default: savedAddresses.length === 0,
              })
            } catch {
              /* address save is optional */
            }
          })()
        }
        sessionStorage.setItem('oremitech_pending_cart_clear', JSON.stringify({ orderNumber, phone: normalizedPhone }))
        const orderState = {
          orderId,
          phone: normalizedPhone,
          email: formData.email.trim(),
          startMpesa: selectedPaymentMode === 'mpesa' && stkEnabled,
        }
        navigate(`/order-confirmation/${encodeURIComponent(orderNumber)}`, { replace: true, state: orderState })
        return
      } catch (dbErr: any) {
        if (/A product in the cart is not available/i.test(dbErr.message || '')) {
          await refreshPrices()
          setErrorMessage('A product became unavailable before the order was saved. Your cart has been refreshed; please review it and try again.')
        } else {
          setErrorMessage(dbErr.message || 'Database order placement failed.')
        }
        setSubmitting(false)
        setLoading(false)
        submissionLock.current = false
        return
      }

    } catch (err) {
      console.error('Checkout error:', err)
      setErrorMessage(err instanceof Error ? err.message : 'Could not complete order placement. Please check your connection.')
    } finally {
      setSubmitting(false)
      setLoading(false)
      submissionLock.current = false
    }
  }

  const submitPaymentReference = async (event: FormEvent) => {
    event.preventDefault()
    const supabase = getSupabase()
    if (!supabase || !paymentReference.trim()) return
    const { error } = await supabase.rpc('submit_payment_reference', {
      p_order_number: confirmedOrderNumber,
      p_phone: normalizePhone(formData.phone),
      p_reference: paymentReference.trim().toUpperCase(),
    })
    if (error) {
      setErrorMessage(error.message)
      return
    }
    setErrorMessage(null)
    setReferenceSubmitted(true)
    triggerEmailOutbox()
  }

  const goToNextStep = () => {
    if (currentStep === 'delivery' && canProceedFromDelivery()) {
      setCompletedSteps(prev => new Set([...prev, 'delivery']))
      setCurrentStep('review')
    } else if (currentStep === 'review' && canProceedFromReview()) {
      setCompletedSteps(prev => new Set([...prev, 'review']))
      setCurrentStep('payment')
    } else if (currentStep === 'payment') {
      handleSubmit(new Event('submit') as unknown as FormEvent)
    }
  }

  const goToPrevStep = () => {
    if (currentStep === 'review') setCurrentStep('delivery')
    else if (currentStep === 'payment') setCurrentStep('review')
  }

  const isStepActive = (step: CheckoutStep) => step === currentStep
  const isStepCompleted = (step: CheckoutStep) => completedSteps.has(step) || (orderPlaced && step !== 'confirmation')

  const stepOrder: CheckoutStep[] = ['cart', 'delivery', 'review', 'payment', 'confirmation']

  // Order placed confirmation view
  if (orderPlaced) {
    const waText = `Hello OREMITECH, I just placed order #${confirmedOrderNumber} for delivery to ${formData.county}. Please confirm dispatch.`
    const waLink = supportPhone ? whatsappHref(supportPhone, waText) : null

    return (
      <div className="jumia-page py-12">
        <div className="wrap max-w-2xl">
          <div className="jumia-card p-8 text-center">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#E8F5E9]">
              <CheckCircle2 className="h-10 w-10 text-[#27AE60]" />
            </div>

            <h1 className="mt-5 text-2xl font-bold text-[#313133]">Order Received Successfully!</h1>
            <p className="mt-2 text-sm text-[#75757A]">
              Thank you for shopping with OREMITECH Kenya. Your order has been recorded. We will contact you using the phone number you provided.
            </p>

            <div className="mt-6 jumia-card p-4 text-left">
              <div className="flex justify-between text-xs">
                <span className="font-bold text-[#75757A]">Order Number:</span>
                <span className="font-extrabold text-[#F68B1E]">{confirmedOrderNumber}</span>
              </div>
              <div className="mt-2 flex justify-between text-xs">
                <span className="font-bold text-[#75757A]">Customer Name:</span>
                <span className="font-semibold text-[#313133]">{formData.firstName} {formData.lastName}</span>
              </div>
              <div className="mt-2 flex justify-between text-xs">
                <span className="font-bold text-[#75757A]">Contact Phone:</span>
                <span className="font-semibold text-[#313133]">{formData.phone}</span>
              </div>
              <div className="mt-2 flex justify-between text-xs">
                <span className="font-bold text-[#75757A]">Delivery Destination:</span>
                <span className="font-semibold text-[#313133]">{formData.county}, {formData.town}</span>
              </div>
              <div className="mt-2 flex justify-between border-t border-[#E0E0E0] pt-2 text-sm font-extrabold">
                <span className="text-[#313133]">Order Total:</span>
                <span className="text-[#F68B1E]">{formatKES(confirmedOrderTotal ?? totalAmount)}</span>
              </div>
            </div>

            {selectedPaymentMode === 'delivery' && (
              <div className="mt-4 p-3 bg-[#FFF8F0] border border-[#F68B1E] rounded-lg text-xs font-bold text-[#F68B1E]">
                Payment due on delivery. Your order is not yet paid.
              </div>
            )}

            {hasSupplierItems && (
              <div className="mt-4 p-3 bg-[#FFF8F0] border border-[#F68B1E] rounded-lg text-left text-xs font-semibold text-[#F68B1E]">
                Notice: Your order includes supplier-verified items. Our team will verify supplier physical availability before concluding final dispatch.
              </div>
            )}

            {selectedPaymentMode === 'mpesa' && (
              <div className="mt-4 p-4 bg-[#F1F1F2] rounded-lg text-left text-xs">
                <p className="font-bold text-[#313133]">M-PESA payment: {stkPaymentState.replace(/_/g, ' ')}</p>
                <p className="mt-1 text-[#75757A]">{stkPaymentMessage || 'Your order has not been marked paid.'}</p>
                {(stkPaymentState === 'manual' || stkPaymentState === 'failed') && paybillNumber && !referenceSubmitted && (
                  <>
                    <p className="mt-3 text-[#75757A]">PayBill: <strong>{paybillNumber}</strong> · Account: <strong>{confirmedOrderNumber}</strong> · Amount: <strong>{formatKES(confirmedOrderTotal ?? totalAmount)}</strong></p>
                    <form className="mt-3 flex flex-col gap-2 sm:flex-row" onSubmit={submitPaymentReference}>
                      <input
                        type="text"
                        value={paymentReference}
                        onChange={(event) => setPaymentReference(event.target.value.toUpperCase())}
                        placeholder="M-PESA transaction code"
                        className="jumia-input text-xs"
                        required
                      />
                      <button type="submit" className="jumia-btn-secondary !h-10 text-xs font-bold">Submit reference</button>
                    </form>
                  </>
                )}
                {referenceSubmitted && <p className="mt-2 font-bold text-[#27AE60]">Reference received for staff verification.</p>}
                {errorMessage && <p className="mt-2 text-[#EB5757]">{errorMessage}</p>}
              </div>
            )}

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
              {waLink && (
                <a
                  href={waLink}
                  target="_blank"
                  rel="noreferrer"
                  className="jumia-btn-secondary text-xs font-bold"
                >
                  <WhatsAppIcon className="h-4 w-4" /> Confirm via WhatsApp
                </a>
              )}
              <Link to="/order-tracking" className="jumia-btn-secondary text-xs font-bold">
                Track Order Status
              </Link>
              <Link to="/shop" className="jumia-btn-secondary text-xs font-bold">
                Back to Shop
              </Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Progress Steps - 5 steps
  const ProgressBar = () => (
    <div className="hidden lg:flex items-center justify-between mb-8">
      {stepOrder.map((step, index) => {
        const active = isStepActive(step)
        const completed = isStepCompleted(step)
        const Icon = STEP_ICONS[step]
        return (
          <div key={step} className="flex items-center group">
            <div className="flex items-center gap-3">
              <div className={`flex items-center justify-center w-9 h-9 rounded-full text-sm font-bold transition-all ${
                completed ? 'bg-primary text-white border border-primary' :
                active ? 'bg-primary text-white border border-primary' :
                'bg-line text-muted border border-line'
              }`}>
                {completed ? <CheckCircle2 className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
              </div>
              <span className={`text-sm font-medium ${active || completed ? 'text-ink' : 'text-muted'}`}>
                {STEP_LABELS[step]}
              </span>
            </div>
            {index < stepOrder.length - 1 && (
              <div className={`w-20 h-1 mx-4 rounded-full ${
                completed ? 'bg-primary' : 'bg-line'
              }`} />
            )}
          </div>
        )
      })}
    </div>
  )

  const MobileProgress = () => (
    <div className="lg:hidden mb-6">
      <div className="flex items-center justify-between text-xs">
        {stepOrder.map((step, index) => {
          const active = isStepActive(step)
          const completed = isStepCompleted(step)
          const Icon = STEP_ICONS[step]
          return (
            <div key={step} className="flex flex-col items-center flex-1">
              <div className={`flex items-center justify-center w-10 h-10 rounded-full text-sm font-bold transition-all ${
                completed ? 'bg-primary text-white border border-primary' :
                active ? 'bg-primary text-white border border-primary' :
                'bg-line text-muted border border-line'
              } mb-1`}>
                {completed ? <CheckCircle2 className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
              </div>
              <span className={`font-medium ${active || completed ? 'text-ink' : 'text-muted'}`}>
                {STEP_LABELS[step]}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )

  // Cart step content
  const CartStep = () => (
    <div className="card p-5 space-y-6">
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-lg font-bold text-ink">Review Your Cart</h2>
        <Link to="/cart" className="text-sm text-primary hover:underline">Edit cart</Link>
      </div>

      {items.length === 0 && (
        <div className="text-center py-8">
          <p className="text-muted">Your cart is empty.</p>
          <Link to="/shop" className="btn btn-primary mt-4">Start Shopping</Link>
        </div>
      )}

      {items.length > 0 && (
        <>
          <div className="max-h-96 overflow-y-auto border border-line rounded-lg space-y-3">
            {items.map((line) => (
              <div key={line.product_id} className="flex items-center gap-3">
                <img
                  src={line.image_url || PLACEHOLDER}
                  alt={line.name}
                  loading="lazy"
                  className="h-12 w-12 shrink-0 rounded border border-line bg-white object-contain p-1"
                  onError={(e) => { e.currentTarget.src = PLACEHOLDER }}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-ink truncate">{line.name}</p>
                  <p className="text-xs text-muted">Qty: {line.quantity}</p>
                </div>
                <span className="shrink-0 font-bold text-ink">{formatKES(line.unit_price * line.quantity)}</span>
              </div>
            ))}
          </div>

          <div className="space-y-3 text-sm border-t border-line pt-4">
            <div className="flex justify-between">
              <span className="text-muted">Items Subtotal</span>
              <span className="font-bold text-ink">{formatKES(subtotal)}</span>
            </div>
            <div className="flex justify-between border-t border-line pt-3 text-lg font-extrabold text-ink">
              <span>Total</span>
              <span className="text-primary">{formatKES(totalAmount)}</span>
            </div>
          </div>

          <div className="pt-4">
            <button
              type="button"
              onClick={goToNextStep}
              disabled={items.length === 0}
              className="btn btn-primary w-full gap-2 text-base !h-12"
            >
              Continue to Delivery Details
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </>
      )}
    </div>
  )

  // Delivery step content
  const DeliveryStep = () => (
    <div className="card p-5 space-y-6">
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-lg font-bold text-ink">Delivery Details</h2>
        {isGuest && <span className="text-xs text-muted flex items-center gap-1">Guest checkout — no account needed</span>}
      </div>

      {savedAddresses.length > 0 && !isGuest && (
        <div className="space-y-3 p-3 bg-muted/10 rounded-lg">
          <label className="block text-sm font-bold text-muted mb-2">Saved Addresses</label>
          <div className="space-y-2">
            {savedAddresses.map((addr) => (
              <label key={addr.id} className={`flex items-start gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${
                selectedAddressId === addr.id ? 'border-primary bg-primary/5' : 'border-line hover:border-primary'
              }`}>
                <input
                  type="radio"
                  name="savedAddress"
                  checked={selectedAddressId === addr.id}
                  onChange={() => applySavedAddress(addr.id)}
                  className="mt-1 h-4 w-4 text-primary focus:ring-primary"
                />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-ink">{addr.label}</span>
                    {addr.is_default && <span className="text-xs bg-primary text-white px-2 py-0.5 rounded">Default</span>}
                  </div>
                  <p className="text-sm text-muted mt-1">{addr.recipient_name} · {addr.phone}</p>
                  <p className="text-sm text-muted">{addr.location}</p>
                </div>
              </label>
            ))}
          </div>
          {selectedAddressId && (
            <button
              type="button"
              onClick={() => { setSelectedAddressId(null); setFormData({ ...formData, firstName: '', lastName: '', phone: '', town: '', street: '', area: '', deliveryNotes: '' }) }}
              className="mt-3 text-sm text-primary hover:underline flex items-center gap-1"
            >
              <Edit2 className="h-4 w-4" /> Use a different address
            </button>
          )}
        </div>
      )}

      {!savedAddresses.length || selectedAddressId === null ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-bold text-muted mb-1">First Name *</label>
              <input
                type="text"
                required
                value={formData.firstName}
                onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                placeholder="e.g. Samuel"
                className="input"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-muted mb-1">Last Name *</label>
              <input
                type="text"
                required
                value={formData.lastName}
                onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                placeholder="e.g. Ochieng"
                className="input"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-muted mb-1">Phone Number *</label>
              <input
                type="tel"
                required
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="0712 345 678"
                className="input"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-muted mb-1">Email (Optional)</label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="receipt@example.com"
                className="input"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-bold text-muted mb-1">County *</label>
              <select
                value={formData.county}
                onChange={(e) => setFormData({ ...formData, county: e.target.value })}
                className="input appearance-none bg-white cursor-pointer"
                style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2364748B' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")", backgroundRepeat: 'no-repeat', backgroundPosition: 'right 12px center', paddingRight: '40px' }}
              >
                {KENYA_COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-bold text-muted mb-1">Town / Neighborhood *</label>
              <input
                type="text"
                required
                value={formData.town}
                onChange={(e) => setFormData({ ...formData, town: e.target.value })}
                placeholder="e.g. Westlands, CBD, Ruiru"
                className="input"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-muted mb-1">Area / Estate</label>
              <input
                type="text"
                value={formData.area}
                onChange={(e) => setFormData({ ...formData, area: e.target.value })}
                placeholder="e.g. Parklands, Kilimani"
                className="input"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-muted mb-1">Building / Street / Landmark</label>
            <input
              type="text"
              value={formData.street}
              onChange={(e) => setFormData({ ...formData, street: e.target.value })}
              placeholder="e.g. Apex Tower, 4th Floor or Near Total Station"
              className="input"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-muted mb-1">Delivery Instructions</label>
            <textarea
              rows={2}
              value={formData.deliveryNotes}
              onChange={(e) => setFormData({ ...formData, deliveryNotes: e.target.value })}
              placeholder="e.g. Call upon arrival at the gate"
              className="input"
            />
          </div>

          {!isGuest && (
            <label className="flex items-center gap-2 text-sm text-muted">
              <input
                type="checkbox"
                checked={saveAddress}
                onChange={(e) => setSaveAddress(e.target.checked)}
                className="h-4 w-4 rounded border-line text-primary focus:ring-primary"
              />
              Save this address to my account for faster checkout next time
            </label>
          )}
        </div>
      ) : null}

      {/* Continue Button */}
      <button
        type="button"
        onClick={goToNextStep}
        disabled={!canProceedFromDelivery()}
        className="btn btn-primary w-full gap-2 text-base !h-12"
      >
        Continue to Order Review
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  )

  // Review step content
  const ReviewStep = () => (
    <div className="card p-5 space-y-6">
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-lg font-bold text-ink">Order Review</h2>
      </div>

      {/* Delivery summary */}
      <div className="p-4 bg-muted/5 rounded-lg border border-line/50">
        <div className="flex items-start gap-3 mb-3">
          <User className="h-5 w-5 text-primary shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-medium text-ink">{customerFullName}</p>
            <p className="text-xs text-muted">{formData.phone}</p>
            {formData.email && <p className="text-xs text-muted">{formData.email}</p>}
          </div>
        </div>
        <div className="flex items-start gap-3">
          <MapPin className="h-5 w-5 text-primary shrink-0 mt-0.5" />
          <div className="flex-1 text-sm">
            <p className="text-ink">{fullDestination}</p>
            <p className="text-xs text-muted mt-1">{formData.deliveryNotes || 'No special instructions'}</p>
          </div>
        </div>
      </div>

      {/* Items */}
      <div className="max-h-64 overflow-y-auto border-b border-line pb-4 space-y-3">
        {items.map((line) => (
          <div key={line.product_id} className="flex items-center gap-3">
            <img
              src={line.image_url || PLACEHOLDER}
              alt={line.name}
              loading="lazy"
              className="h-10 w-10 shrink-0 rounded border border-line bg-white object-contain p-1"
              onError={(e) => { e.currentTarget.src = PLACEHOLDER }}
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm text-muted truncate">{line.name}</p>
              <p className="text-xs text-muted">Qty: {line.quantity}</p>
            </div>
            <span className="shrink-0 font-bold text-ink">{formatKES(line.unit_price * line.quantity)}</span>
          </div>
        ))}
      </div>

      {/* Price breakdown */}
      <div className="space-y-3 text-sm">
        <div className="flex justify-between">
          <span className="text-muted">Items Subtotal</span>
          <span className="font-bold text-ink">{formatKES(subtotal)}</span>
        </div>
        {couponApplied && (
          <div className="flex justify-between text-success">
            <span>Discount ({couponApplied.code})</span>
            <span className="font-bold">-{formatKES(couponApplied.discount)}</span>
          </div>
        )}
        {deliverySupported && deliveryZone && (
          <div className="flex justify-between">
            <span className="text-muted">Delivery ({deliveryZone})</span>
            {isNairobiCounty ? (
              <span className="font-bold text-warning">TBD — confirmed after order</span>
            ) : (
              <span className="font-bold text-ink">{formatKES(deliveryFee)}</span>
            )}
          </div>
        )}
        {!deliverySupported && deliveryMessage && (
          <div className="flex justify-between text-xs text-error">
            <span>Delivery</span>
            <span className="font-bold text-error">{deliveryMessage}</span>
          </div>
        )}
        <div className="flex justify-between border-t border-line pt-3 text-lg font-extrabold text-ink">
          <span>Total</span>
          <span className="text-primary">{formatKES(totalAmount)}</span>
        </div>
      </div>

      {/* Coupon */}
      <div>
        <label className="text-xs font-bold text-muted block mb-2">Promo Code</label>
        {couponApplied ? (
          <div className="flex items-center justify-between gap-2 p-3 bg-success/10 border border-success/20 rounded-lg">
            <span className="font-bold text-success text-sm">
              {couponApplied.code} applied · -{formatKES(couponApplied.discount)}
            </span>
            <button
              type="button"
              onClick={() => { setCouponApplied(null); setCouponCode(''); setCouponError(null) }}
              className="text-muted hover:text-error text-lg leading-none"
              aria-label="Remove coupon"
            >
              ×
            </button>
          </div>
        ) : (
          <div className="flex gap-2">
            <input
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              placeholder="Enter code"
              className="input flex-1 text-xs font-mono uppercase"
            />
            <button
              type="button"
              onClick={applyCoupon}
              disabled={couponLoading}
              className="btn btn-outline !h-11 px-3 text-xs font-bold disabled:opacity-50"
            >
              {couponLoading ? '…' : 'Apply'}
            </button>
          </div>
        )}
        {couponError && <p className="mt-1 text-xs font-semibold text-error">{couponError}</p>}
      </div>

      <div className="flex gap-3 pt-4">
        <button
          type="button"
          onClick={goToPrevStep}
          className="btn btn-outline flex-1"
        >
          <ChevronLeft className="h-5 w-5" />
          Back to Delivery Details
        </button>
        <button
          type="button"
          onClick={goToNextStep}
          disabled={!canProceedFromReview()}
          className="btn btn-primary flex-1 gap-2 text-base !h-12"
        >
          Continue to Payment
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  )

  // Payment step content
  const PaymentStep = () => (
    <div className="card p-5 space-y-6">
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-lg font-bold text-ink">Payment Method</h2>
      </div>

      {/* Delivery fee info banner */}
      {deliverySupported && deliveryZone && (
        <div className="p-3 bg-primary/5 border border-primary/20 rounded-lg flex items-center gap-3">
          <Truck className="h-5 w-5 text-primary shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-bold text-ink">Delivery to {deliveryZone}</p>
            {isNairobiCounty ? (
              <p className="text-xs text-warning font-bold">Delivery fee will be confirmed after order placement.</p>
            ) : (
              <p className="text-xs text-muted">Fee: {formatKES(deliveryFee)} {deliveryFee === 0 ? '(Free)' : ''}</p>
            )}
          </div>
        </div>
      )}

      {isNairobiCounty && !customerConfirmsDeliveryFee && (
        <div className="p-3 bg-warning/10 border border-warning/20 rounded-lg">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={customerConfirmsDeliveryFee}
              onChange={(e) => setCustomerConfirmsDeliveryFee(e.target.checked)}
              className="mt-1 h-4 w-4 text-primary focus:ring-primary"
            />
            <div className="flex-1 text-sm">
              <p className="font-bold text-warning">I understand the delivery fee will be confirmed after order placement.</p>
              <p className="text-xs text-muted mt-1">The final delivery fee (rider quotation + coordination fee) will be set by OREMITECH and confirmed with you before dispatch.</p>
            </div>
          </label>
        </div>
      )}

      {!deliverySupported && deliveryMessage && (
        <div className="p-3 bg-error/10 border border-error/20 rounded-lg text-sm text-error">
          {deliveryMessage}
        </div>
      )}

      {!deliverySupported && !deliveryMessage && feeCalculating && (
        <div className="p-3 bg-muted/10 border border-muted/20 rounded-lg text-sm text-muted flex items-center gap-2">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          Calculating delivery fee...
        </div>
      )}

      {!deliverySupported && !deliveryMessage && !feeCalculating && (
        <div className="p-3 bg-muted/10 border border-muted/20 rounded-lg text-sm text-muted">
          Enter your county and town to see delivery options.
        </div>
      )}

      <div className="space-y-3">
        {mpesaAvailable && (
          <label className={`flex cursor-pointer items-start gap-3 p-3 rounded-lg border-2 transition ${
            selectedPaymentMode === 'mpesa' ? 'border-primary bg-primary/5' : 'border-line hover:border-primary'
          }`}>
            <input
              type="radio"
              name="payment"
              checked={selectedPaymentMode === 'mpesa'}
              onChange={() => setSelectedPaymentMode('mpesa')}
              className="mt-1 h-4 w-4 text-primary focus:ring-primary"
            />
            <Smartphone className="h-6 w-6 text-primary shrink-0" />
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="font-bold text-ink">{stkEnabled ? 'M-PESA STK Push' : 'M-PESA PayBill'}</span>
                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-primary/10 text-primary">Recommended</span>
              </div>
              <p className="text-sm text-muted mt-1">
                {stkEnabled
                  ? 'We will send a payment request to your phone. Enter your M-PESA PIN to complete.'
                  : 'Pay to the PayBill number, then enter your transaction reference.'}
              </p>
            </div>
          </label>
        )}

        {codEligible && (
          <label className={`flex cursor-pointer items-start gap-3 p-3 rounded-lg border-2 transition ${
            selectedPaymentMode === 'delivery' ? 'border-primary bg-primary/5' : 'border-line hover:border-primary'
          }`}>
            <input
              type="radio"
              name="payment"
              checked={selectedPaymentMode === 'delivery'}
              onChange={() => setSelectedPaymentMode('delivery')}
              className="mt-1 h-4 w-4 text-primary focus:ring-primary"
            />
            <Send className="h-6 w-6 text-primary shrink-0" />
            <div className="flex-1">
              <span className="font-bold text-ink">Pay on Delivery</span>
              <p className="text-sm text-muted mt-1">Pay with cash or M-PESA when your order arrives. Available for eligible Nairobi deliveries.</p>
            </div>
          </label>
        )}

        {!codEligible && isNairobiCounty && deliverySupported && (
        <div className="p-3 bg-warning/10 border border-warning/20 rounded-lg text-sm text-warning">
          <XCircle className="h-4 w-4 inline mr-1" />
          Cash on Delivery is not available for this location or order amount.
        </div>
      )}

        {!codEligible && !isNairobiCounty && deliverySupported && (
        <div className="p-3 bg-warning/10 border border-warning/20 rounded-lg text-sm text-warning">
          <XCircle className="h-4 w-4 inline mr-1" />
          Orders outside Nairobi require payment before processing. Please complete your M-PESA payment to confirm your order.
        </div>
      )}

        {!mpesaAvailable && !codEligible && (
          <div className="p-3 bg-error/10 border border-error/20 rounded-lg text-sm text-error">
            Checkout is temporarily unavailable: no payment method is currently offered for your area. Please contact the store or try again later.
          </div>
        )}
      </div>

      {/* M-PESA PayBill Instructions */}
      {selectedPaymentMode === 'mpesa' && paybillEnabled && (
        <div className="p-4 bg-muted/10 rounded-lg text-xs space-y-2">
          <p className="font-bold text-ink flex items-center gap-2">
            <Phone className="h-4 w-4 text-primary" /> M-PESA PayBill Instructions
          </p>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-muted">PayBill Number:</span>
              <span className="font-bold text-ink bg-white border border-line px-2 py-0.5 rounded">{paybillNumber || 'Not configured'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Account Number:</span>
              <span className="font-bold text-ink bg-white border border-line px-2 py-0.5 rounded">{confirmedOrderNumber || formData.phone}</span>
            </div>
            {paybill.business_name && (
              <div className="flex justify-between">
                <span className="text-muted">Business Name:</span>
                <span className="font-bold text-ink bg-white border border-line px-2 py-0.5 rounded">{paybill.business_name}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted">Amount (KES):</span>
              <span className="font-bold text-ink">{formatKES(totalAmount)}</span>
            </div>
          </div>
          {paybill.instructions && <p className="mt-2 whitespace-pre-wrap text-muted">{paybill.instructions}</p>}
          <p className="mt-2 text-muted">
            STK Push is sent after order creation. If it cannot be started, the confirmation screen will provide these PayBill details and a transaction-code form.
          </p>
        </div>
      )}

      {/* Security Badges */}
      <div className="flex flex-wrap gap-3 pt-2">
        <div className="flex items-center gap-2 text-sm text-muted">
          <Lock className="h-4 w-4 text-success" />
          <span>Secure Payment</span>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted">
          <ShieldCheck className="h-4 w-4 text-success" />
          <span>PCI DSS Compliant</span>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted">
          <CreditCardIcon className="h-4 w-4 text-success" />
          <span>Encrypted Transactions</span>
        </div>
      </div>

      <div className="flex gap-3 pt-4">
        <button
          type="button"
          onClick={goToPrevStep}
          className="btn btn-outline flex-1"
        >
          <ChevronLeft className="h-5 w-5" />
          Back to Order Review
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={loading || submitting || feeCalculating || !canProceedFromReview() || selectedPaymentMode === 'none' || (isNairobiCounty && !customerConfirmsDeliveryFee)}
          className="btn btn-primary flex-1 gap-2 text-base !h-12"
        >
          {loading || submitting ? 'Placing Order…' : 'Confirm Order'}
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  )

  const stepContent = {
    cart: <CartStep />,
    delivery: <DeliveryStep />,
    review: <ReviewStep />,
    payment: <PaymentStep />,
    confirmation: <div />, // handled by orderPlaced above
  }

  return (
    <div className="checkout-page">
      <div className="wrap py-6">
        <ProgressBar />
        <MobileProgress />

        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          {/* LEFT: Checkout Steps */}
          <div className="lg:col-span-1">
            {/* Error Message */}
            {errorMessage && (
              <div className="mb-4 p-3 bg-error/10 border border-error rounded-lg text-sm text-error">
                {errorMessage}
              </div>
            )}

            {/* Supplier Notice */}
            {hasSupplierItems && (
              <div className="mb-4 p-3 bg-primary/10 border border-primary/20 rounded-lg text-xs font-medium text-primary flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <span className="font-bold">Supplier-Backed Items:</span> One or more items in your cart are fulfilled through verified suppliers. Dispatch is confirmed following our standard physical verification.
                </div>
              </div>
            )}

            {stepContent[currentStep]}
          </div>

          {/* RIGHT: ORDER SUMMARY */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 card p-5 space-y-5" style={{ animation: 'fadeIn 0.3s ease' }}>
              <h3 className="text-base font-bold text-ink">Order Summary ({items.length} {items.length === 1 ? 'item' : 'items'})</h3>

              <div className="max-h-60 space-y-3 overflow-y-auto border-b border-line pb-4">
                {items.map((line) => (
                  <div key={line.product_id} className="flex items-center gap-3">
                    <img
                      src={line.image_url || PLACEHOLDER}
                      alt={line.name}
                      loading="lazy"
                      className="h-10 w-10 shrink-0 rounded border border-line bg-white object-contain p-1"
                      onError={(e) => { e.currentTarget.src = PLACEHOLDER }}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-muted truncate">{line.name}</p>
                      <p className="text-xs text-muted">Qty: {line.quantity}</p>
                    </div>
                    <span className="shrink-0 font-bold text-ink">
                      {formatKES(line.unit_price * line.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Coupon */}
              <div>
                <label className="text-xs font-bold text-muted block mb-2">Promo Code</label>
                {couponApplied ? (
                  <div className="flex items-center justify-between gap-2 p-3 bg-success/10 border border-success/20 rounded-lg">
                    <span className="font-bold text-success text-sm">
                      {couponApplied.code} applied · -{formatKES(couponApplied.discount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => { setCouponApplied(null); setCouponCode(''); setCouponError(null) }}
                      className="text-muted hover:text-error text-lg leading-none"
                      aria-label="Remove coupon"
                    >
                      ×
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      placeholder="Enter code"
                      className="input flex-1 text-xs font-mono uppercase"
                    />
                    <button
                      type="button"
                      onClick={applyCoupon}
                      disabled={couponLoading}
                      className="btn btn-outline !h-11 px-3 text-xs font-bold disabled:opacity-50"
                    >
                      {couponLoading ? '…' : 'Apply'}
                    </button>
                  </div>
                )}
                {couponError && <p className="mt-1 text-xs font-semibold text-error">{couponError}</p>}
              </div>

              {/* Price Breakdown */}
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted">Items Subtotal</span>
                  <span className="font-bold text-ink">{formatKES(subtotal)}</span>
                </div>
                {couponApplied && (
                  <div className="flex justify-between text-success">
                    <span>Discount ({couponApplied.code})</span>
                    <span className="font-bold">-{formatKES(couponApplied.discount)}</span>
                  </div>
                )}
                {deliverySupported && deliveryZone && (
                  <div className="flex justify-between">
                    <span className="text-muted">Delivery ({deliveryZone})</span>
                    {isNairobiCounty ? (
                      <span className="font-bold text-warning">TBD — confirmed after order</span>
                    ) : (
                      <span className="font-bold text-ink">{formatKES(deliveryFee)}</span>
                    )}
                  </div>
                )}
                {!deliverySupported && deliveryMessage && (
                  <div className="flex justify-between text-xs text-error">
                    <span>Delivery</span>
                    <span className="font-bold text-error">{deliveryMessage}</span>
                  </div>
                )}
                {!deliverySupported && !deliveryMessage && feeCalculating && (
                  <div className="flex justify-between text-xs text-muted">
                    <span>Delivery</span>
                    <span className="font-bold text-muted">Calculating…</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-line pt-3 text-lg font-extrabold text-ink">
                  <span>Total</span>
                  <span className="text-primary">{formatKES(totalAmount)}</span>
                </div>
              </div>

              <p className="text-[10px] text-muted text-center">
                This is a payment-pending document, not proof of payment.
              </p>

              {/* Place Order Button */}
              {currentStep === 'payment' && (
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={loading || submitting || feeCalculating || !canProceedFromReview() || selectedPaymentMode === 'none' || (isNairobiCounty && !customerConfirmsDeliveryFee)}
                  className="btn btn-primary w-full gap-2 text-base !h-12"
                >
                  {loading || submitting ? 'Placing Order…' : 'Confirm Order'}
                </button>
              )}

              <p className="text-center text-[10px] text-muted">
                By placing your order, you agree to OREMITECH Kenya{' '}
                <Link to="/policies/terms" className="text-primary hover:underline">Terms of Service</Link>{' '}
                and{' '}
                <Link to="/policies/returns" className="text-primary hover:underline">Returns Policy</Link>
              </p>

              {/* Proforma Preview Button */}
              <button
                type="button"
                onClick={() => setShowPreview(true)}
                className="btn btn-outline w-full gap-2"
              >
                <Printer className="h-5 w-5" />
                Review Order Summary / Proforma
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Sticky Bottom Bar */}
        <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-line shadow-lg p-3 z-50">
          {currentStep === 'payment' && (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading || submitting || feeCalculating || !canProceedFromReview() || selectedPaymentMode === 'none' || (isNairobiCounty && !customerConfirmsDeliveryFee)}
              className="btn btn-primary w-full gap-2 text-base !h-12"
            >
            {loading || submitting ? 'Placing Order…' : `Confirm Order - ${formatKES(totalAmount)}`}
          </button>
          )}
        </div>

        {/* Mobile Bottom Padding */}
        <div className="lg:hidden h-20" />

        {/* Proforma Preview Modal */}
        {showPreview && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 p-4" onClick={() => setShowPreview(false)} role="dialog" aria-modal="true">
            <div className="bg-white rounded-lg max-w-3xl mx-auto" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between px-4 py-3 border-b border-line">
                <h2 className="text-base font-semibold text-ink">Order summary</h2>
                <div className="flex gap-2">
                  <button type="button" onClick={() => printInvoice(invoicePreview)} className="btn btn-outline !h-9 text-xs font-bold gap-2">
                    <Printer className="h-4 w-4" /> Print / Save PDF
                  </button>
                  <button type="button" onClick={() => setShowPreview(false)} className="btn btn-primary !h-9 text-xs font-bold">Close</button>
                </div>
              </div>
              <div className="p-4">
                <InvoiceDocument view={{ ...invoicePreview, isProforma: true }} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
