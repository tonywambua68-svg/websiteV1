import { FormEvent, useState } from 'react'
import { Link } from 'react-router-dom'
import Logo from '@/components/Logo'
import SocialLinks from '@/components/SocialLinks'
import { getSupabase } from '@/lib/supabase'
import { triggerEmailOutbox } from '@/lib/emailTrigger'
import { useSettingsStore } from '@/store/settingsStore'
import { MapPin, Mail, ShieldCheck, Truck, CreditCard, RotateCcw } from 'lucide-react'
import { WhatsAppIcon } from '@/components/WhatsAppIcon'

export default function Footer() {
  const settings = useSettingsStore((state) => state.settings)
  const [email, setEmail] = useState('')
  const [note, setNote] = useState('')

  const subscribe = async (event: FormEvent) => {
    event.preventDefault()
    const supabase = getSupabase()
    if (!supabase) {
      setNote('Newsletter signup needs the shop database.')
      return
    }
    const { error } = await supabase
      .from('newsletter_subscriptions')
      .insert({ email: email.trim().toLowerCase(), status: 'active', consent: true })
    if (error) {
      setNote(error.code === '23505' ? 'You are already subscribed.' : error.message)
    } else {
      setNote('Thank you for subscribing!')
      setEmail('')
      triggerEmailOutbox()
    }
  }

  const year = new Date().getFullYear()

  return (
    <footer className="mt-16 bg-[#0b1117] text-slate-300 border-t border-slate-800">
      {/* Trust strip */}
      <div className="border-b border-slate-800/80 bg-[#101820]">
        <div className="wrap grid grid-cols-2 gap-4 py-6 md:grid-cols-4">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-blue-500/10 text-primary"><Truck className="h-5 w-5" /></div>
            <div>
              <p className="text-xs font-bold text-white">Delivery Options</p>
              <p className="text-[11px] text-slate-400">Shown at checkout</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-emerald-500/10 text-success"><CreditCard className="h-5 w-5" /></div>
            <div>
              <p className="text-xs font-bold text-white">Payment Options</p>
              <p className="text-[11px] text-slate-400">Confirmed methods at checkout</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-cyan/10 text-cyan"><ShieldCheck className="h-5 w-5" /></div>
            <div>
              <p className="text-xs font-bold text-white">Verified Specs</p>
              <p className="text-[11px] text-slate-400">Detailed Product Information</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-amber/10 text-amber"><RotateCcw className="h-5 w-5" /></div>
            <div>
              <p className="text-xs font-bold text-white">Order Tracking</p>
              <p className="text-[11px] text-slate-400">Follow Your Delivery</p>
            </div>
          </div>
        </div>
      </div>

      {/* Contact Link Strip */}
      <div className="wrap pt-10">
        <div className="flex flex-col gap-3 rounded-xl border border-white/10 bg-white/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-300">Questions about an order or a product?</p>
          <Link
            to="/contact"
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-extrabold text-ink transition-colors hover:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-cyan focus:ring-offset-2 focus:ring-offset-[#101828]"
          >
            Contact Us →
          </Link>
        </div>
      </div>

      {/* 5-column marketplace footer */}
      <div className="wrap grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-5">
        {/* 1. About OREMITECH */}
        <div>
          <Logo light />
          <p className="mt-4 text-xs leading-relaxed text-slate-400">
            {settings.tagline || 'Kenya’s technology and laptop marketplace. Clear specifications, transparent KSh pricing, and order tracking.'}
          </p>
          <div className="mt-4 space-y-2 text-xs">
            <Link to="/about" className="block hover:text-white transition-colors">About Us</Link>
            <Link to="/contact" className="block hover:text-white transition-colors">Contact Us</Link>
            <Link to="/business-sales" className="block hover:text-white transition-colors">Business &amp; Bulk Sales</Link>
            <Link to="/shop" className="block hover:text-white transition-colors">Our Services</Link>
          </div>
          <div className="mt-4 space-y-2 text-xs">
            {settings.store_location && (
              <p className="flex items-center gap-2 text-slate-400"><MapPin className="h-4 w-4 text-primary shrink-0" /><span>{settings.store_location}</span></p>
            )}
            {settings.store_email && (
              <a className="flex items-center gap-2 text-slate-300 hover:text-white transition-colors" href={`mailto:${settings.store_email}`}>
                <Mail className="h-4 w-4 text-cyan shrink-0" /><span>{settings.store_email}</span>
              </a>
            )}
          </div>
        </div>

        {/* 2. Customer Service */}
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-white">Customer Service</p>
          <div className="mt-3 grid gap-2 text-xs">
            <Link to="/help" className="hover:text-white transition-colors">Help Centre</Link>
            <Link to="/how-to-order" className="hover:text-white transition-colors">How to Order</Link>
            <Link to="/order-tracking" className="hover:text-white transition-colors">Track Your Order</Link>
            <Link to="/returns" className="hover:text-white transition-colors">Returns &amp; Refunds</Link>
            <Link to="/report-product" className="hover:text-white transition-colors">Report a Product</Link>
            <Link to="/contact" className="hover:text-white transition-colors">Contact Support</Link>
          </div>
        </div>

        {/* 3. Shopping */}
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-white">Shopping</p>
          <div className="mt-3 grid gap-2 text-xs">
            <Link to="/shop" className="hover:text-white transition-colors">All Products</Link>
            <Link to="/shop?category=laptops" className="hover:text-white transition-colors">Laptops</Link>
            <Link to="/shop?category=desktops" className="hover:text-white transition-colors">Desktops &amp; Workstations</Link>
            <Link to="/shop?category=computer-accessories" className="hover:text-white transition-colors">Computer Accessories</Link>
            <Link to="/shop?category=monitors" className="hover:text-white transition-colors">Monitors</Link>
            <Link to="/shop?offers=1" className="font-semibold text-amber hover:underline">Today&rsquo;s Deals</Link>
          </div>
        </div>

        {/* 4. Policies */}
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-white">Policies</p>
          <div className="mt-3 grid gap-2 text-xs">
            <Link to="/policies/privacy" className="hover:text-white transition-colors">Privacy Policy</Link>
            <Link to="/policies/terms" className="hover:text-white transition-colors">Terms &amp; Conditions</Link>
            <Link to="/policies/delivery" className="hover:text-white transition-colors">Delivery Policy</Link>
            <Link to="/policies/returns" className="hover:text-white transition-colors">Returns Policy</Link>
            <Link to="/policies/warranty" className="hover:text-white transition-colors">Warranty</Link>
            <button type="button" onClick={() => window.dispatchEvent(new Event('oremitech:open-cookie-settings'))} className="text-left hover:text-white transition-colors">
              Cookie Settings
            </button>
          </div>
        </div>

        {/* 5. Connect with us */}
        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-white">Connect With Us</p>
          <div className="mt-3">
            <SocialLinks />
          </div>
          <div className="mt-4 space-y-2 text-xs">
            {settings.whatsapp_e164 && (
              <a className="flex items-center gap-2 text-slate-300 hover:text-white transition-colors" href={`https://wa.me/${settings.whatsapp_e164.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp">
                <WhatsAppIcon className="h-4 w-4 text-[#25D366] shrink-0" /><span>WhatsApp</span>
              </a>
            )}
            <a href="#newsletter" className="hover:text-white transition-colors">Subscribe to Newsletter</a>
          </div>
        </div>
      </div>

      {/* Newsletter strip */}
      <div id="newsletter" className="border-t border-slate-800/80 bg-[#101820]">
        <div className="wrap flex flex-col gap-3 py-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-white">Tech Newsletter</p>
            <p className="mt-1 text-xs text-slate-400">Get alerts on new arrivals, price drops and verified stock updates.</p>
          </div>
          <form onSubmit={subscribe} className="flex w-full max-w-md gap-2">
            <input
              className="w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-primary focus:outline-none"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Enter your email"
            />
            <button className="rounded-md bg-primary px-4 py-2 text-xs font-bold text-white hover:bg-primary-hover shadow-sm transition-colors" type="submit">
              Subscribe
            </button>
          </form>
        </div>
        {note && <p className="wrap pb-3 text-[11px] text-cyan">{note}</p>}
        <p className="wrap pb-4 text-[11px] text-slate-500">
          <Link to="/newsletter-unsubscribe" className="hover:text-white transition-colors">Unsubscribe</Link>
        </p>
      </div>

      {/* Bottom bar */}
      <div className="border-t border-slate-800/80 bg-[#070b0e] py-4 text-[11px] text-slate-500">
        <div className="wrap flex flex-col items-center justify-between gap-2 sm:flex-row">
          <p>© {year} OREMITECH SOLUTIONS. All rights reserved.</p>
          <p>Prices in Kenyan Shillings (KES) · Accepted payment methods are shown at checkout.</p>
          <div className="flex items-center gap-3">
            <Link to="/policies/privacy" className="hover:text-white transition-colors">Privacy</Link>
            <Link to="/policies/terms" className="hover:text-white transition-colors">Terms</Link>
            <Link to="/policies/cookies" className="hover:text-white transition-colors">Cookies</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}