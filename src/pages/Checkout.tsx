import { useState, FormEvent, useEffect, useRef } from 'react'
import { useNavigate, Link, Navigate } from 'react-router-dom'
import posthog from 'posthog-js'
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
  MapPin,
  Lock,
  Edit2,
  ChevronDown,
  ChevronUp,
  Smartphone,
  Send,
  XCircle,
  ShoppingBag,
  Tag,
} from 'lucide-react'
import { formatKES, normalizePhone, isKenyanPhone, whatsappHref } from '@/lib/commerce'
import { KENYA_COUNTIES } from '@/lib/kenyaCounties'
import InvoiceDocument, { type InvoiceView } from '@/components/invoice/InvoiceDocument'
import { resolvePaymentMode, canSubmitOrder, type PaymentMode } from '@/lib/paymentSelection'
import { printInvoice } from '@/lib/printInvoice'
import { WhatsAppIcon } from '@/components/WhatsAppIcon'

const PLACEHOLDER = '/images/products/laptop-placeholder.svg'

export default function Checkout() {
  const navigate = useNavigate()
  const { items, totals, refreshPrices } = useCartStore()
  const { user, isAuthenticated, checkAuth } = useAuthStore()
  const supportPhone = useSettingsStore((state) => state.settings.whatsapp_e164)
  const previewSettings = useSettingsStore((state) => state.settings)
  const { subtotal } = totals()

  const [paybill, setPaybill] = useState<{
    enabled: boolean
    number: string | null
    business_name: string | null
    instructions: string | null
  }>({ enabled: false, number: null, business_name: null, instructions: null })
  const [stkEnabled, setStkEnabled] = useState(false)

  useEffect(() => {
    const supabase = getSupabase()
    if (!supabase) return
    supabase
      .from('payment_settings')
      .select('*')
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setPaybill({
            enabled: !!data.paybill_enabled,
            number: data.paybill_number,
            business_name: data.paybill_business_name,
            instructions: data.paybill_instructions,
          })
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

  const [submitting, setSubmitting] = useState(false)
  const submissionLock = useRef(false)
  const errorBannerRef = useRef<HTMLDivElement>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [attemptedSubmit, setAttemptedSubmit] = useState(false)
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false)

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

  type SavedAddress = {
    id: string
    label: string
    recipient_name: string
    phone: string
    location: string
    instructions: string | null
    is_default: boolean
  }
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([])
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null)
  const [saveAddress, setSaveAddress] = useState(true)
  const customerIdRef = useRef<string | null>(null)
  const [authChecked, setAuthChecked] = useState(false)
  const isGuest = authChecked && !isAuthenticated

  useEffect(() => {
    checkAuth().then(() => {
      setAuthChecked(true)
    })
    refreshPrices()
  }, [checkAuth, refreshPrices])

  // Auto-resolve the active payment mode whenever configuration or COD availability changes
  useEffect(() => {
    setSelectedPaymentMode((prev) => resolvePaymentMode({ paybillEnabled, stkEnabled, codEligible }, prev))
  }, [paybillEnabled, stkEnabled, codEligible])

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
    return () => {
      active = false
    }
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
    if (!formData.county || !formData.town.trim()) {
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
            subtotal,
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
  }, [formData.county, formData.town, subtotal])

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
    return () => {
      active = false
    }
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
    return () => {
      stopped = true
      clearInterval(timer)
    }
  }, [orderPlaced, selectedPaymentMode, stkPaymentState, confirmedOrderNumber, formData.phone])

  if (items.length === 0 && !orderPlaced) {
    return <Navigate to="/cart" replace />
  }

  const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0)
  const hasSupplierItems = items.some((item) => item.availability === 'supplier')
  const shippingFee = deliveryFee
  const couponDiscount = couponApplied?.discount ?? 0
  const totalAmount = Math.max(0, subtotal - couponDiscount) + shippingFee
  const isNairobiCounty = formData.county === 'Nairobi'
  const customerFullName = `${formData.firstName.trim()} ${formData.lastName.trim()}`
  const fullDestination = `${formData.county}, ${formData.town.trim()}${formData.area.trim() ? `, ${formData.area.trim()}` : ''} - ${formData.street.trim() || 'N/A'}`

  const phoneValid = isKenyanPhone(formData.phone)
  const firstNameInvalid = attemptedSubmit && !formData.firstName.trim()
  const lastNameInvalid = attemptedSubmit && !formData.lastName.trim()
  const phoneInvalid = (attemptedSubmit || formData.phone.trim().length > 0) && !phoneValid && attemptedSubmit
  const townInvalid = attemptedSubmit && !formData.town.trim()

  const showError = (msg: string) => {
    setErrorMessage(msg)
    requestAnimationFrame(() => {
      errorBannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
  }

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

  const applyCoupon = async () => {
    const code = couponCode.trim().toUpperCase()
    if (!code) {
      setCouponError('Enter a coupon code.')
      return
    }
    const supabase = getSupabase()
    if (!supabase) {
      setCouponError('Coupons are temporarily unavailable.')
      return
    }
    setCouponLoading(true)
    setCouponError(null)
    const { data, error } = await supabase.rpc('validate_coupon', { p_code: code, p_subtotal: subtotal })
    setCouponLoading(false)
    if (error) {
      setCouponApplied(null)
      setCouponError('Coupons are temporarily unavailable. Please try again later.')
      return
    }
    const res = data as { valid?: boolean; code?: string; discount?: number; message?: string } | null
    if (res?.valid) {
      setCouponApplied({ code: String(res.code), discount: Number(res.discount) || 0 })
      setCouponCode(String(res.code))
      posthog.capture('coupon_applied', {
        coupon_code: String(res.code),
        discount: Number(res.discount) || 0,
        subtotal,
        currency: 'KES',
      })
    } else {
      setCouponApplied(null)
      setCouponError(res?.message || 'That coupon cannot be applied.')
    }
  }

  const handleSubmit = async (e?: FormEvent) => {
    e?.preventDefault()
    if (submitting || submissionLock.current) return
    setAttemptedSubmit(true)
    setErrorMessage(null)

    if (!formData.firstName.trim() || !formData.lastName.trim()) {
      showError('Please enter your first and last name.')
      return
    }

    if (!isKenyanPhone(formData.phone)) {
      showError('Please enter a valid Kenyan phone number (e.g. 0712 345 678 or 254712345678).')
      return
    }

    if (!formData.town.trim()) {
      showError('Please enter your town or neighborhood for delivery.')
      return
    }

    if (feeCalculating) {
      showError('Still calculating your delivery rate. Please wait a moment and try again.')
      return
    }

    if (isNairobiCounty) {
      if (!customerConfirmsDeliveryFee) {
        showError('Please confirm that Nairobi delivery fees are confirmed with you after order placement.')
        return
      }
    } else if (!deliverySupported || !deliveryZoneId) {
      showError(deliveryMessage || 'Wait for a supported delivery fee before placing your order.')
      return
    }

    if (!canSubmitOrder({ paybillEnabled, stkEnabled, codEligible }, selectedPaymentMode)) {
      showError('Checkout is temporarily unavailable: no payment method is currently offered for your area. Please contact the store or try again later.')
      return
    }
    if (selectedPaymentMode === 'delivery' && !codEligible) {
      showError('Cash on delivery is not available for this location.')
      return
    }
    if (selectedPaymentMode === 'mpesa' && !mpesaAvailable) {
      showError('M-PESA is not available. Please contact the store.')
      return
    }

    submissionLock.current = true
    setSubmitting(true)

    let productsVerified = false
    try {
      productsVerified = await refreshPrices()
    } catch {
      showError('We could not verify the products in your cart. Please try again before placing the order.')
      setSubmitting(false)
      submissionLock.current = false
      return
    }

    if (!productsVerified) {
      const cartStatus = useCartStore.getState()
      showError(cartStatus.error || 'A product is no longer available from the store. Review your cart and try again.')
      setSubmitting(false)
      submissionLock.current = false
      return
    }

    const refreshedCart = useCartStore.getState()
    const checkoutItems = refreshedCart.items
    const refreshedSubtotal = refreshedCart.totals().subtotal
    if (checkoutItems.length === 0) {
      showError('Your cart no longer has products available from the store. Please return to the shop and add available products.')
      setSubmitting(false)
      submissionLock.current = false
      return
    }
    if (checkoutItems.some((item) => !isProductUuid(item.product_id))) {
      showError('A cart item could not be matched to a store product. Please remove it and add the product again from the shop.')
      setSubmitting(false)
      submissionLock.current = false
      return
    }
    if (refreshedSubtotal !== subtotal) {
      showError('Your cart prices or stock were updated. Review the refreshed total below before placing the order.')
      setSubmitting(false)
      submissionLock.current = false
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
        posthog.capture('order_placed', {
          order_id: orderId,
          order_number: orderNumber,
          total: confirmedTotal,
          currency: 'KES',
          item_count: checkoutItems.reduce((sum, item) => sum + item.quantity, 0),
          payment_method: selectedPaymentMode === 'mpesa' ? 'mpesa_paybill' : 'cash_on_delivery',
          coupon_applied: Boolean(couponApplied),
          is_outside_nairobi: isOutsideNairobi,
          is_guest: isGuest,
        })
        posthog.logger.info('checkout order placed', { order_id: orderId })
        setConfirmedOrderNumber(orderNumber)
        setConfirmedOrderTotal(confirmedTotal)
        setReferenceSubmitted(false)
        setOrderPlaced(true)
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
        posthog.capture('order_placement_failed', {
          payment_method: selectedPaymentMode === 'mpesa' ? 'mpesa_paybill' : 'cash_on_delivery',
          reason: /A product in the cart is not available/i.test(dbErr.message || '') ? 'product_unavailable' : 'other',
        })
        // Only the database error code: the message may echo what the customer typed.
        posthog.logger.error('checkout order placement failed', { error_code: String(dbErr?.code || 'unknown') })
        if (/A product in the cart is not available/i.test(dbErr.message || '')) {
          await refreshPrices()
          showError('A product became unavailable before the order was saved. Your cart has been refreshed; please review it and try again.')
        } else {
          showError(dbErr.message || 'Database order placement failed.')
        }
        setSubmitting(false)
        submissionLock.current = false
        return
      }
    } catch (err) {
      console.error('Checkout error:', err)
      showError(err instanceof Error ? err.message : 'Could not complete order placement. Please check your connection.')
    } finally {
      setSubmitting(false)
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

  // Fallback inline confirmation view (shown only if navigation state is retained)
  if (orderPlaced) {
    const waText = `Hello OREMITECH, I just placed order #${confirmedOrderNumber} for delivery to ${formData.county}. Please confirm dispatch.`
    const waLink = supportPhone ? whatsappHref(supportPhone, waText) : null

    return (
      <div className="min-h-[70vh] bg-[#F4F6FA] py-8 px-3 sm:py-12">
        <div className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-5 sm:p-8 text-center shadow-xs">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-8 w-8" />
          </div>

          <h1 className="mt-4 text-xl sm:text-2xl font-extrabold text-[#101d38]">Order Received</h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Thank you for shopping with OREMITECH. Your order has been recorded and our team will contact you on {formData.phone}.
          </p>

          <div className="mt-5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-left space-y-2 text-xs sm:text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Order Number</span>
              <span className="font-extrabold text-[#1674e8]">{confirmedOrderNumber}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Customer</span>
              <span className="font-semibold text-[#101d38] text-right">{customerFullName}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Phone</span>
              <span className="font-semibold text-[#101d38] tabular-nums">{formData.phone}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Destination</span>
              <span className="font-semibold text-[#101d38] text-right">{formData.county}, {formData.town}</span>
            </div>
            <div className="flex justify-between gap-2 border-t border-slate-200 pt-2.5 text-sm font-extrabold">
              <span className="text-[#101d38]">Order Total</span>
              <span className="text-[#1674e8] tabular-nums">{formatKES(confirmedOrderTotal ?? totalAmount)}</span>
            </div>
          </div>

          {selectedPaymentMode === 'delivery' && (
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800">
              Payment due on delivery. Your order is not yet marked as paid.
            </div>
          )}

          {hasSupplierItems && (
            <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50 p-3 text-left text-xs text-[#101d38]">
              Your order includes supplier-backed items. Our team will verify physical stock availability before dispatch.
            </div>
          )}

          {selectedPaymentMode === 'mpesa' && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left text-xs">
              <p className="font-bold text-[#101d38]">M-PESA payment: {stkPaymentState.replace(/_/g, ' ')}</p>
              <p className="mt-1 text-slate-600">{stkPaymentMessage || 'Your order has not been marked paid yet.'}</p>
              {(stkPaymentState === 'manual' || stkPaymentState === 'failed') && paybillNumber && !referenceSubmitted && (
                <>
                  <p className="mt-3 text-slate-600">
                    PayBill: <strong className="text-[#101d38]">{paybillNumber}</strong> · Account: <strong className="text-[#101d38]">{confirmedOrderNumber}</strong> · Amount:{' '}
                    <strong className="text-[#101d38]">{formatKES(confirmedOrderTotal ?? totalAmount)}</strong>
                  </p>
                  <form className="mt-3 flex flex-col gap-2 sm:flex-row" onSubmit={submitPaymentReference}>
                    <input
                      type="text"
                      value={paymentReference}
                      onChange={(event) => setPaymentReference(event.target.value.toUpperCase())}
                      placeholder="Enter M-PESA transaction code"
                      className="input flex-1 text-xs uppercase"
                      required
                    />
                    <button type="submit" className="btn btn-primary !h-10 text-xs font-bold shrink-0">
                      Submit Reference
                    </button>
                  </form>
                </>
              )}
              {referenceSubmitted && <p className="mt-2 font-bold text-emerald-600">Reference received for staff verification.</p>}
              {errorMessage && <p className="mt-2 font-semibold text-red-600">{errorMessage}</p>}
            </div>
          )}

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            {waLink && (
              <a href={waLink} target="_blank" rel="noreferrer" className="btn btn-primary text-xs font-bold gap-2">
                <WhatsAppIcon className="h-4 w-4" /> Confirm via WhatsApp
              </a>
            )}
            <Link to="/order-tracking" className="btn btn-outline text-xs font-bold">
              Track Order
            </Link>
            <Link to="/shop" className="btn btn-outline text-xs font-bold">
              Back to Shop
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const noPaymentMethodsOffered = !mpesaAvailable && !codEligible
  const placeOrderDisabled = submitting || feeCalculating || noPaymentMethodsOffered

  const PromoCodeBox = (
    <div>
      <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-600">
        <Tag className="h-3.5 w-3.5 text-[#1674e8]" />
        Promo Code
      </label>
      {couponApplied ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
          <span className="text-xs font-bold text-emerald-700 truncate">
            {couponApplied.code} applied (-{formatKES(couponApplied.discount)})
          </span>
          <button
            type="button"
            onClick={() => {
              setCouponApplied(null)
              setCouponCode('')
              setCouponError(null)
            }}
            className="text-slate-500 hover:text-red-600 text-base font-bold leading-none px-1"
            aria-label="Remove coupon"
          >
            ×
          </button>
        </div>
      ) : (
        <div className="flex gap-2">
          <input
            type="text"
            value={couponCode}
            onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
            placeholder="Enter promo code"
            className="input flex-1 !h-10 min-w-0 text-xs font-mono uppercase"
          />
          <button
            type="button"
            onClick={applyCoupon}
            disabled={couponLoading}
            className="btn btn-outline !h-10 px-3.5 text-xs font-bold shrink-0 disabled:opacity-50"
          >
            {couponLoading ? '…' : 'Apply'}
          </button>
        </div>
      )}
      {couponError && <p className="mt-1 text-xs font-semibold text-red-600">{couponError}</p>}
    </div>
  )

  const PriceBreakdownRows = (
    <div className="space-y-2.5 text-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="text-slate-600">Subtotal ({totalUnits} {totalUnits === 1 ? 'item' : 'items'})</span>
        <span className="font-bold text-[#101d38] tabular-nums">{formatKES(subtotal)}</span>
      </div>
      {couponApplied && (
        <div className="flex items-center justify-between gap-2 text-emerald-700">
          <span>Discount ({couponApplied.code})</span>
          <span className="font-bold tabular-nums">-{formatKES(couponApplied.discount)}</span>
        </div>
      )}
      <div className="flex items-start justify-between gap-2">
        <span className="text-slate-600 shrink-0">Delivery{deliveryZone ? ` (${deliveryZone})` : ''}</span>
        {feeCalculating ? (
          <span className="text-xs font-semibold text-slate-500 text-right">Calculating…</span>
        ) : !formData.town.trim() ? (
          <span className="text-xs font-medium text-slate-500 text-right">Enter town above</span>
        ) : isNairobiCounty ? (
          <span className="text-xs font-bold text-amber-700 text-right">Confirmed after order</span>
        ) : deliverySupported ? (
          <span className="font-bold text-[#101d38] tabular-nums text-right">
            {deliveryFee === 0 ? 'Free' : formatKES(deliveryFee)}
          </span>
        ) : (
          <span className="text-xs font-semibold text-red-600 text-right">{deliveryMessage || 'Check location'}</span>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-3 text-base font-extrabold text-[#101d38]">
        <span>Total</span>
        <span className="text-lg text-[#1674e8] tabular-nums">{formatKES(totalAmount)}</span>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#F4F6FA] pb-24 lg:pb-12">
      <div className="wrap py-4 sm:py-6">
        {/* Compact Checkout Top Header */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              to="/cart"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#101d38] hover:border-[#1674e8] hover:text-[#1674e8] transition-colors shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Cart</span>
            </Link>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-extrabold text-[#101d38] leading-tight truncate">
                Checkout
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-500 truncate">
                {isGuest ? 'Guest checkout — no account required' : `Signed in as ${user?.full_name || user?.email || 'Customer'}`}
              </p>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <Lock className="h-3.5 w-3.5 text-emerald-600" />
            <span>Secure OREMITECH Checkout</span>
          </div>
        </div>

        {/* Mobile Collapsible Order Summary (< lg) */}
        <div className="mb-4 lg:hidden rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <button
            type="button"
            onClick={() => setMobileSummaryOpen((o) => !o)}
            className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left hover:bg-slate-50 transition-colors"
            aria-expanded={mobileSummaryOpen}
          >
            <div className="flex items-center gap-2 min-w-0">
              <ShoppingBag className="h-4 w-4 text-[#1674e8] shrink-0" />
              <span className="text-xs font-bold text-[#101d38] truncate">
                {mobileSummaryOpen ? 'Hide order summary' : 'Show order summary'} ({totalUnits})
              </span>
              {mobileSummaryOpen ? (
                <ChevronUp className="h-4 w-4 text-slate-400 shrink-0" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
              )}
            </div>
            <span className="text-sm font-extrabold text-[#1674e8] tabular-nums shrink-0">
              {formatKES(totalAmount)}
            </span>
          </button>

          {mobileSummaryOpen && (
            <div className="border-t border-slate-200 p-4 space-y-4">
              <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
                {items.map((line) => (
                  <div key={line.product_id} className="flex items-center gap-2.5 py-2 first:pt-0 last:pb-0">
                    <img
                      src={line.image_url || PLACEHOLDER}
                      alt={line.name}
                      loading="lazy"
                      className="h-11 w-11 shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-1"
                      onError={(e) => {
                        e.currentTarget.src = PLACEHOLDER
                      }}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-[#101d38] line-clamp-1">{line.name}</p>
                      <p className="text-[11px] text-slate-500">Qty: {line.quantity}</p>
                    </div>
                    <span className="text-xs font-bold text-[#101d38] tabular-nums shrink-0">
                      {formatKES(line.unit_price * line.quantity)}
                    </span>
                  </div>
                ))}
              </div>
              {PromoCodeBox}
              {PriceBreakdownRows}
            </div>
          )}
        </div>

        {/* Validation / API Error Banner */}
        {errorMessage && (
          <div
            ref={errorBannerRef}
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm font-medium text-red-700"
          >
            <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Supplier-backed items notice */}
        {hasSupplierItems && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-3 text-xs text-[#101d38]">
            <AlertCircle className="mt-0.5 h-4 w-4 text-[#1674e8] shrink-0" />
            <div>
              <span className="font-bold">Supplier-Backed Items:</span> One or more items in your order are fulfilled through verified suppliers. Physical availability is confirmed before final dispatch.
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="grid gap-6 lg:grid-cols-[1fr_380px] lg:items-start">
            {/* LEFT COLUMN: Vertical Mobile-First Sections */}
            <div className="space-y-4 sm:space-y-5 min-w-0">
              {/* SECTION 1: CUSTOMER & DELIVERY DETAILS */}
              <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs">
                <div className="mb-4 flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#101d38] text-xs font-extrabold text-white">
                      1
                    </span>
                    <h2 className="text-base font-extrabold text-[#101d38] truncate">Customer &amp; Delivery Details</h2>
                  </div>
                  {isGuest && (
                    <Link to="/login" className="text-[11px] font-bold text-[#1674e8] hover:underline shrink-0">
                      Sign in
                    </Link>
                  )}
                </div>

                {/* Saved Addresses selector for authenticated customers */}
                {savedAddresses.length > 0 && !isGuest && (
                  <div className="mb-4 space-y-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-600">Saved Addresses</span>
                      {selectedAddressId && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedAddressId(null)
                            setFormData((cur) => ({
                              ...cur,
                              firstName: '',
                              lastName: '',
                              phone: '',
                              town: '',
                              street: '',
                              area: '',
                              deliveryNotes: '',
                            }))
                          }}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#1674e8] hover:underline"
                        >
                          <Edit2 className="h-3.5 w-3.5" /> Enter new address
                        </button>
                      )}
                    </div>
                    <div className="space-y-2">
                      {savedAddresses.map((addr) => (
                        <label
                          key={addr.id}
                          className={`flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer transition-colors ${
                            selectedAddressId === addr.id
                              ? 'border-[#1674e8] bg-blue-50/50'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <input
                            type="radio"
                            name="savedAddress"
                            checked={selectedAddressId === addr.id}
                            onChange={() => applySavedAddress(addr.id)}
                            className="mt-1 h-4 w-4 text-[#1674e8] focus:ring-[#1674e8]"
                          />
                          <div className="flex-1 min-w-0 text-xs">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-[#101d38]">{addr.label}</span>
                              {addr.is_default && (
                                <span className="rounded bg-[#1674e8] px-1.5 py-0.5 text-[10px] font-bold text-white">Default</span>
                              )}
                            </div>
                            <p className="mt-0.5 text-slate-600 truncate">{addr.recipient_name} · {addr.phone}</p>
                            <p className="text-slate-500 break-words">{addr.location}</p>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                {(!savedAddresses.length || selectedAddressId === null) && (
                  <div className="space-y-3.5">
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <div className="min-w-0">
                        <label htmlFor="checkout-first-name" className="mb-1 block text-xs font-bold text-slate-700">
                          First Name <span className="text-red-500">*</span>
                        </label>
                        <input
                          id="checkout-first-name"
                          type="text"
                          autoComplete="given-name"
                          required
                          value={formData.firstName}
                          onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                          placeholder="e.g. Samuel"
                          className={`input !h-11 ${firstNameInvalid ? '!border-red-500' : ''}`}
                        />
                        {firstNameInvalid && <p className="mt-1 text-[11px] font-medium text-red-600">First name is required.</p>}
                      </div>

                      <div className="min-w-0">
                        <label htmlFor="checkout-last-name" className="mb-1 block text-xs font-bold text-slate-700">
                          Last Name <span className="text-red-500">*</span>
                        </label>
                        <input
                          id="checkout-last-name"
                          type="text"
                          autoComplete="family-name"
                          required
                          value={formData.lastName}
                          onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                          placeholder="e.g. Ochieng"
                          className={`input !h-11 ${lastNameInvalid ? '!border-red-500' : ''}`}
                        />
                        {lastNameInvalid && <p className="mt-1 text-[11px] font-medium text-red-600">Last name is required.</p>}
                      </div>

                      <div className="min-w-0">
                        <label htmlFor="checkout-phone" className="mb-1 block text-xs font-bold text-slate-700">
                          M-PESA / Contact Phone <span className="text-red-500">*</span>
                        </label>
                        <input
                          id="checkout-phone"
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel"
                          required
                          value={formData.phone}
                          onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                          placeholder="0712 345 678"
                          className={`input !h-11 tabular-nums ${phoneInvalid ? '!border-red-500' : ''}`}
                        />
                        {phoneInvalid ? (
                          <p className="mt-1 text-[11px] font-medium text-red-600">Enter a valid Kenyan phone number (07XX or 01XX).</p>
                        ) : (
                          <p className="mt-1 text-[11px] text-slate-500">Used for delivery contact &amp; M-PESA prompt.</p>
                        )}
                      </div>

                      <div className="min-w-0">
                        <label htmlFor="checkout-email" className="mb-1 block text-xs font-bold text-slate-700">
                          Email <span className="font-normal text-slate-400">(Optional)</span>
                        </label>
                        <input
                          id="checkout-email"
                          type="email"
                          inputMode="email"
                          autoComplete="email"
                          value={formData.email}
                          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                          placeholder="receipt@example.com"
                          className="input !h-11"
                        />
                      </div>
                    </div>

                    <div className="border-t border-slate-100 pt-3.5">
                      <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-[#101d38]">
                        <MapPin className="h-3.5 w-3.5 text-[#1674e8]" />
                        <span>Delivery Destination</span>
                      </div>

                      <div className="grid gap-3.5 sm:grid-cols-2">
                        <div className="min-w-0">
                          <label htmlFor="checkout-county" className="mb-1 block text-xs font-bold text-slate-700">
                            County <span className="text-red-500">*</span>
                          </label>
                          <select
                            id="checkout-county"
                            value={formData.county}
                            onChange={(e) => setFormData({ ...formData, county: e.target.value })}
                            className="select !h-11 bg-white cursor-pointer"
                          >
                            {KENYA_COUNTIES.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="min-w-0">
                          <label htmlFor="checkout-town" className="mb-1 block text-xs font-bold text-slate-700">
                            Town / Neighborhood <span className="text-red-500">*</span>
                          </label>
                          <input
                            id="checkout-town"
                            type="text"
                            autoComplete="address-level2"
                            required
                            value={formData.town}
                            onChange={(e) => setFormData({ ...formData, town: e.target.value })}
                            placeholder="e.g. Westlands, CBD, Ruiru"
                            className={`input !h-11 ${townInvalid ? '!border-red-500' : ''}`}
                          />
                          {townInvalid && <p className="mt-1 text-[11px] font-medium text-red-600">Town or neighborhood is required.</p>}
                        </div>

                        <div className="min-w-0">
                          <label htmlFor="checkout-area" className="mb-1 block text-xs font-bold text-slate-700">
                            Estate / Area <span className="font-normal text-slate-400">(Optional)</span>
                          </label>
                          <input
                            id="checkout-area"
                            type="text"
                            value={formData.area}
                            onChange={(e) => setFormData({ ...formData, area: e.target.value })}
                            placeholder="e.g. Kilimani, Parklands"
                            className="input !h-11"
                          />
                        </div>

                        <div className="min-w-0">
                          <label htmlFor="checkout-street" className="mb-1 block text-xs font-bold text-slate-700">
                            Building / Street / Landmark
                          </label>
                          <input
                            id="checkout-street"
                            type="text"
                            autoComplete="street-address"
                            value={formData.street}
                            onChange={(e) => setFormData({ ...formData, street: e.target.value })}
                            placeholder="e.g. Apex Tower, 4th Floor"
                            className="input !h-11"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="checkout-notes" className="mb-1 block text-xs font-bold text-slate-700">
                        Delivery Instructions <span className="font-normal text-slate-400">(Optional)</span>
                      </label>
                      <textarea
                        id="checkout-notes"
                        rows={2}
                        value={formData.deliveryNotes}
                        onChange={(e) => setFormData({ ...formData, deliveryNotes: e.target.value })}
                        placeholder="e.g. Call upon arrival at the gate"
                        className="input !h-auto py-2"
                      />
                    </div>

                    {!isGuest && authChecked && (
                      <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={saveAddress}
                          onChange={(e) => setSaveAddress(e.target.checked)}
                          className="h-4 w-4 rounded border-slate-300 text-[#1674e8] focus:ring-[#1674e8]"
                        />
                        Save this address to my account for faster checkout next time
                      </label>
                    )}
                  </div>
                )}
              </section>

              {/* SECTION 2: DELIVERY STATUS & PAYMENT METHOD */}
              <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs space-y-4">
                <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#101d38] text-xs font-extrabold text-white">
                    2
                  </span>
                  <h2 className="text-base font-extrabold text-[#101d38]">Delivery &amp; Payment</h2>
                </div>

                {/* Live Delivery Fee Status */}
                {formData.town.trim() ? (
                  <>
                    {feeCalculating && (
                      <div className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-600">
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#1674e8] border-t-transparent shrink-0" />
                        <span>Checking delivery fee for {formData.town.trim()}, {formData.county}…</span>
                      </div>
                    )}

                    {!feeCalculating && deliverySupported && deliveryZone && (
                      <div className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50/70 px-3.5 py-3">
                        <Truck className="h-4 w-4 text-[#1674e8] shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1 text-xs">
                          <p className="font-bold text-[#101d38]">Delivery Zone: {deliveryZone}</p>
                          {isNairobiCounty ? (
                            <p className="mt-0.5 font-semibold text-amber-700">
                              Delivery fee will be confirmed with you after order placement.
                            </p>
                          ) : (
                            <p className="mt-0.5 text-slate-600">
                              Delivery Fee: <strong className="text-[#101d38]">{deliveryFee === 0 ? 'Free' : formatKES(deliveryFee)}</strong>
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {!feeCalculating && !deliverySupported && deliveryMessage && (
                      <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-medium text-red-700">
                        {deliveryMessage}
                      </div>
                    )}

                    {isNairobiCounty && (
                      <div
                        className={`rounded-lg border p-3.5 transition-colors ${
                          customerConfirmsDeliveryFee
                            ? 'border-emerald-200 bg-emerald-50/50'
                            : attemptedSubmit
                            ? 'border-red-300 bg-red-50/60'
                            : 'border-amber-200 bg-amber-50/70'
                        }`}
                      >
                        <label className="flex items-start gap-2.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={customerConfirmsDeliveryFee}
                            onChange={(e) => setCustomerConfirmsDeliveryFee(e.target.checked)}
                            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1674e8] focus:ring-[#1674e8] shrink-0"
                          />
                          <div className="text-xs leading-relaxed">
                            <p className="font-bold text-[#101d38]">
                              I understand the Nairobi delivery fee will be confirmed after order placement. <span className="text-red-500">*</span>
                            </p>
                            <p className="mt-0.5 text-slate-600">
                              The exact rider fee will be confirmed with you before dispatch.
                            </p>
                          </div>
                        </label>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                    <Truck className="h-4 w-4 text-slate-400 shrink-0" />
                    <span>Enter your town or neighborhood above to check delivery availability and rates.</span>
                  </div>
                )}

                {/* Payment Options */}
                <div className="space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Select Payment Method</p>

                  {mpesaAvailable && (
                    <label
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3.5 transition-colors ${
                        selectedPaymentMode === 'mpesa'
                          ? 'border-[#1674e8] bg-blue-50/40'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="radio"
                        name="payment"
                        checked={selectedPaymentMode === 'mpesa'}
                        onChange={() => setSelectedPaymentMode('mpesa')}
                        className="mt-1 h-4 w-4 text-[#1674e8] focus:ring-[#1674e8] shrink-0"
                      />
                      <Smartphone className="h-5 w-5 text-[#1674e8] shrink-0 mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[#101d38]">
                            {stkEnabled ? 'M-PESA STK Push' : 'M-PESA PayBill'}
                          </span>
                          <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-extrabold text-[#1674e8]">
                            Recommended
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                          {stkEnabled
                            ? 'After you place the order, we send an M-PESA prompt to your phone. Enter your PIN to pay.'
                            : 'Pay via the OREMITECH PayBill details shown below, then submit your M-PESA code.'}
                        </p>
                      </div>
                    </label>
                  )}

                  {codEligible && (
                    <label
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3.5 transition-colors ${
                        selectedPaymentMode === 'delivery'
                          ? 'border-[#1674e8] bg-blue-50/40'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="radio"
                        name="payment"
                        checked={selectedPaymentMode === 'delivery'}
                        onChange={() => setSelectedPaymentMode('delivery')}
                        className="mt-1 h-4 w-4 text-[#1674e8] focus:ring-[#1674e8] shrink-0"
                      />
                      <Send className="h-5 w-5 text-[#1674e8] shrink-0 mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <span className="text-sm font-bold text-[#101d38]">Pay on Delivery</span>
                        <p className="mt-1 text-xs text-slate-600">
                          Pay with cash or M-PESA when your order arrives.
                        </p>
                      </div>
                    </label>
                  )}

                  {!codEligible && !isNairobiCounty && deliverySupported && (
                    <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
                      <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>Orders outside Nairobi require M-PESA payment before dispatch.</span>
                    </div>
                  )}

                  {noPaymentMethodsOffered && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-medium text-red-700">
                      Checkout is temporarily unavailable: no payment method is currently active for your area. Please contact OREMITECH for assistance.
                    </div>
                  )}
                </div>

                {/* M-PESA PayBill Instructions */}
                {selectedPaymentMode === 'mpesa' && paybillEnabled && (
                  <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs space-y-2">
                    <p className="flex items-center gap-1.5 font-bold text-[#101d38]">
                      <Phone className="h-3.5 w-3.5 text-[#1674e8]" /> M-PESA PayBill Details
                    </p>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">PayBill Number</span>
                        <span className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono font-bold text-[#101d38]">
                          {paybillNumber}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Account Number</span>
                        <span className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono font-bold text-[#101d38] truncate max-w-[180px]">
                          {confirmedOrderNumber || formData.phone || 'Your Order No.'}
                        </span>
                      </div>
                      {paybill.business_name && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500">Business Name</span>
                          <span className="font-bold text-[#101d38] text-right">{paybill.business_name}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Amount</span>
                        <span className="font-extrabold text-[#1674e8] tabular-nums">{formatKES(totalAmount)}</span>
                      </div>
                    </div>
                    {paybill.instructions && <p className="pt-1 whitespace-pre-wrap text-slate-600">{paybill.instructions}</p>}
                  </div>
                )}

                {/* Mobile Promo Code & Totals Summary Card (before bottom CTA) */}
                <div className="lg:hidden border-t border-slate-100 pt-4 space-y-4">
                  {PromoCodeBox}
                  {PriceBreakdownRows}
                  <button
                    type="button"
                    onClick={() => setShowPreview(true)}
                    className="btn btn-outline w-full !h-10 gap-2 text-xs font-bold"
                  >
                    <Printer className="h-4 w-4" />
                    Preview Order Summary / Proforma
                  </button>
                </div>

                {/* Trust Footer */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 pt-3 text-[11px] font-medium text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Lock className="h-3.5 w-3.5 text-emerald-600" /> Secure Checkout
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Transparent KSh Pricing
                  </span>
                </div>
              </section>
            </div>

            {/* RIGHT COLUMN: DESKTOP STICKY ORDER SUMMARY */}
            <aside className="hidden lg:block">
              <div className="sticky top-24 rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h2 className="text-base font-extrabold text-[#101d38]">Order Summary</h2>
                  <span className="text-xs font-bold text-slate-500">
                    {totalUnits} {totalUnits === 1 ? 'item' : 'items'}
                  </span>
                </div>

                <div className="max-h-60 space-y-2.5 overflow-y-auto pr-1 divide-y divide-slate-100">
                  {items.map((line) => (
                    <div key={line.product_id} className="flex items-center gap-3 pt-2.5 first:pt-0">
                      <img
                        src={line.image_url || PLACEHOLDER}
                        alt={line.name}
                        loading="lazy"
                        className="h-11 w-11 shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-1"
                        onError={(e) => {
                          e.currentTarget.src = PLACEHOLDER
                        }}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-[#101d38] line-clamp-1">{line.name}</p>
                        {line.specs && <p className="text-[11px] text-slate-400 truncate">{line.specs}</p>}
                        <p className="text-[11px] text-slate-500">Qty: {line.quantity}</p>
                      </div>
                      <span className="shrink-0 text-xs font-bold text-[#101d38] tabular-nums">
                        {formatKES(line.unit_price * line.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="border-t border-slate-100 pt-4">{PromoCodeBox}</div>

                <div className="border-t border-slate-100 pt-4">{PriceBreakdownRows}</div>

                <p className="text-center text-[11px] text-slate-400">
                  Pending order summary — payment is verified separately.
                </p>

                <button
                  type="submit"
                  disabled={placeOrderDisabled}
                  className="btn btn-primary w-full !h-12 text-sm font-extrabold shadow-sm"
                >
                  {submitting ? 'Placing Order…' : `Place Order · ${formatKES(totalAmount)}`}
                </button>

                <p className="text-center text-[11px] text-slate-500 leading-relaxed">
                  By placing your order, you agree to OREMITECH Kenya{' '}
                  <Link to="/policies/terms" className="text-[#1674e8] hover:underline">
                    Terms of Service
                  </Link>{' '}
                  and{' '}
                  <Link to="/policies/returns" className="text-[#1674e8] hover:underline">
                    Returns Policy
                  </Link>
                  .
                </p>

                <button
                  type="button"
                  onClick={() => setShowPreview(true)}
                  className="btn btn-outline w-full !h-10 gap-2 text-xs font-bold"
                >
                  <Printer className="h-4 w-4" />
                  Review Order Summary / Proforma
                </button>
              </div>
            </aside>
          </div>

          {/* Mobile Sticky Bottom Checkout Bar */}
          <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-xs px-3 py-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(16,29,56,0.08)]">
            <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                  Total{isNairobiCounty ? ' (+ delivery TBD)' : ''}
                </p>
                <p className="text-base font-extrabold text-[#101d38] tabular-nums truncate">
                  {formatKES(totalAmount)}
                </p>
              </div>
              <button
                type="submit"
                disabled={placeOrderDisabled}
                className="btn btn-primary !h-11 px-5 text-sm font-extrabold shrink-0"
              >
                {submitting ? 'Placing…' : 'Place Order'}
              </button>
            </div>
          </div>
        </form>

        {/* Proforma Preview Modal */}
        {showPreview && (
          <div
            className="fixed inset-0 z-50 overflow-y-auto bg-black/60 p-3 sm:p-4"
            onClick={() => setShowPreview(false)}
            role="dialog"
            aria-modal="true"
          >
            <div className="mx-auto max-w-3xl rounded-xl bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
                <h2 className="text-sm sm:text-base font-bold text-[#101d38]">Order Summary / Proforma</h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => printInvoice(invoicePreview)}
                    className="btn btn-outline !h-9 text-xs font-bold gap-1.5"
                  >
                    <Printer className="h-4 w-4" /> Print / Save PDF
                  </button>
                  <button type="button" onClick={() => setShowPreview(false)} className="btn btn-primary !h-9 text-xs font-bold">
                    Close
                  </button>
                </div>
              </div>
              <div className="p-3 sm:p-4 overflow-x-auto">
                <InvoiceDocument view={{ ...invoicePreview, isProforma: true }} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
