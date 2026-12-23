import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import posthog from 'posthog-js'
import {
  Building2, GraduationCap, Briefcase, Landmark, MonitorPlay, FlaskConical,
  Wifi, Laptop, Plus, Trash2, CheckCircle2, ArrowRight, ShieldCheck, FileText,
} from 'lucide-react'
import { getSupabase } from '@/lib/supabase'
import { triggerEmailOutbox } from '@/lib/emailTrigger'

interface Row {
  product: string
  specification: string
  quantity: string
}

const ORG_TYPES = [
  'School', 'College', 'University', 'Training Institution', 'Company / Office',
  'Government Institution', 'NGO', 'Cyber Café', 'Computer Laboratory', 'Other',
]

const TIMELINES = ['Immediately', 'Within 1 month', '1–3 months', '3–6 months', 'Just exploring']

const WHO_WE_SERVE = [
  { icon: GraduationCap, label: 'Schools & Universities' },
  { icon: Briefcase, label: 'Companies & Offices' },
  { icon: Landmark, label: 'NGOs & Institutions' },
  { icon: MonitorPlay, label: 'Training Centres' },
  { icon: FlaskConical, label: 'Computer Laboratories' },
  { icon: Wifi, label: 'Cyber Cafés' },
]

const WHAT_WE_SUPPLY = [
  'Business laptops', 'Desktop computers', 'Workstations', 'Monitors',
  'Computer accessories', 'Networking equipment', 'Storage devices', 'Other electronics',
]

function newRow(): Row {
  return { product: '', specification: '', quantity: '1' }
}

function makeReference(): string {
  const d = new Date()
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase()
  return `BQ-${stamp}-${rand}`
}

export default function BusinessSales() {
  const [form, setForm] = useState({
    organisation_name: '', contact_name: '', business_email: '', phone: '',
    organisation_type: '', delivery_location: '', expected_timeline: '', budget: '',
    additional_requirements: '', consent: false,
  })
  const [rows, setRows] = useState<Row[]>([newRow()])
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [reference, setReference] = useState<string | null>(null)

  const canSubmit = useMemo(
    () => form.organisation_name.trim().length > 1 && form.contact_name.trim().length > 1 && form.consent,
    [form],
  )

  const updateRow = (idx: number, patch: Partial<Row>) =>
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)))

  const addRow = () => setRows((prev) => [...prev, newRow()])
  const removeRow = (idx: number) =>
    setRows((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!canSubmit) { setError('Please enter the organisation and contact name, and accept to be contacted.'); return }
    const validRows = rows.filter((r) => r.product.trim())
    if (validRows.length === 0) { setError('Add at least one product requirement.'); return }
    if (form.business_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.business_email)) {
      setError('Please enter a valid business email.'); return
    }

    setState('sending')
    const supabase = getSupabase()
    const id = crypto.randomUUID()
    const ref = makeReference()

    const { error: enqErr } = await supabase.from('bulk_enquiries').insert({
      id,
      reference: ref,
      organisation_name: form.organisation_name.trim(),
      contact_name: form.contact_name.trim(),
      business_email: form.business_email.trim() || null,
      phone: form.phone.trim() || null,
      organisation_type: form.organisation_type || null,
      delivery_location: form.delivery_location.trim() || null,
      expected_timeline: form.expected_timeline || null,
      budget: form.budget.trim() || null,
      additional_requirements: form.additional_requirements.trim() || null,
      consent: form.consent,
      status: 'new',
    })
    if (enqErr) { setError(enqErr.message); setState('idle'); return }

    const itemRows = validRows.map((r, idx) => ({
      enquiry_id: id,
      product: r.product.trim(),
      specification: r.specification.trim() || null,
      quantity: Math.max(1, Number(r.quantity) || 1),
      sort_order: idx,
    }))
    const { error: itemErr } = await supabase.from('bulk_enquiry_items').insert(itemRows)
    if (itemErr) { setError(itemErr.message); setState('idle'); return }

    posthog.capture('business_enquiry_submitted', {
      organisation_type: form.organisation_type || null,
      line_count: itemRows.length,
      total_quantity: itemRows.reduce((sum, row) => sum + row.quantity, 0),
    })

    setReference(ref)
    setState('done')
    triggerEmailOutbox()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="min-h-screen bg-page pb-16">
      {/* Hero */}
      <div className="wrap pt-6">
        <section className="grid gap-6 rounded-xl bg-ink p-5 text-white shadow-xs sm:p-7 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-cyan">
              <Building2 className="h-3.5 w-3.5" /> Business &amp; Bulk Sales
            </span>
            <h1 className="mt-3 font-display text-2xl font-extrabold leading-tight sm:text-3xl">
              Technology Solutions for Businesses &amp; Institutions
            </h1>
            <p className="mt-2 max-w-xl text-sm text-slate-300">
              Equip your organisation with laptops, desktops, monitors and essential technology.
              Tell us what you need and request a quotation from OREMITECH.
            </p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <a href="#quote" className="btn btn-primary !h-11 text-sm font-bold">Request a Bulk Quote</a>
              <Link to="/shop" className="btn btn-outline !h-11 border-white/30 bg-white/5 text-sm font-bold text-white hover:bg-white/10">
                Explore Products <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <p className="mt-4 flex items-center gap-1.5 text-[11px] text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-success" /> Your request is an enquiry, not an order. No payment is taken.
            </p>
          </div>
          <div className="hidden lg:block">
            <div className="grid grid-cols-2 gap-3">
              {WHO_WE_SERVE.slice(0, 4).map((w) => (
                <div key={w.label} className="rounded-xl border border-white/10 bg-white/5 p-4">
                  <w.icon className="h-6 w-6 text-cyan" />
                  <p className="mt-2 text-xs font-bold text-white">{w.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      <div className="wrap pt-5 space-y-5">
        {/* Who we serve */}
        <section className="rounded-xl border border-line bg-card p-4 shadow-xs sm:p-5">
          <h2 className="font-display text-lg font-extrabold text-ink">Who We Serve</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {WHO_WE_SERVE.map((w) => (
              <div key={w.label} className="flex items-center gap-2 rounded-lg border border-line bg-white p-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><w.icon className="h-4 w-4" /></span>
                <span className="text-xs font-bold text-ink">{w.label}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">And other organisations and individuals purchasing multiple devices.</p>
        </section>

        {/* What we supply + Why quote */}
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-line bg-card p-4 shadow-xs sm:p-5">
            <h2 className="font-display text-lg font-extrabold text-ink">What We Supply</h2>
            <ul className="mt-4 grid grid-cols-2 gap-2">
              {WHAT_WE_SUPPLY.map((s) => (
                <li key={s} className="flex items-center gap-2 text-xs font-semibold text-ink">
                  <Laptop className="h-3.5 w-3.5 text-primary" /> {s}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[11px] text-muted">Only products OREMITECH can genuinely source or supply are listed.</p>
          </section>

          <section className="rounded-xl border border-line bg-card p-4 shadow-xs sm:p-5">
            <h2 className="font-display text-lg font-extrabold text-ink">Why Request a Quote?</h2>
            <ul className="mt-4 space-y-2 text-xs font-semibold text-ink">
              <li className="flex gap-2"><FileText className="h-4 w-4 shrink-0 text-primary" /> Submit your exact requirements for a tailored quotation.</li>
              <li className="flex gap-2"><CheckCircle2 className="h-4 w-4 shrink-0 text-primary" /> Our team reviews quantities, specifications and budget.</li>
              <li className="flex gap-2"><CheckCircle2 className="h-4 w-4 shrink-0 text-primary" /> Receive a formal quotation with confirmed pricing and terms.</li>
            </ul>
          </section>
        </div>

        {/* Quotation form */}
        <section id="quote" className="scroll-mt-20 rounded-xl border border-line bg-card p-4 shadow-xs sm:p-6">
          {state === 'done' ? (
            <div className="mx-auto max-w-xl py-6 text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-success/15 text-success"><CheckCircle2 className="h-7 w-7" /></span>
              <h2 className="mt-4 font-display text-xl font-extrabold text-ink">Request received</h2>
              <p className="mt-2 text-sm text-muted">
                Thank you. Your bulk enquiry has been submitted and our team will follow up using the details you provided.
              </p>
              <div className="mt-4 inline-block rounded-lg border border-line bg-page px-4 py-2">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-muted">Your reference</p>
                <p className="font-mono text-lg font-extrabold text-ink">{reference}</p>
              </div>
              <p className="mt-4 text-[11px] text-muted">This is an enquiry, not an order. No payment has been taken.</p>
              <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
                <button type="button" onClick={() => { setState('idle'); setReference(null); setRows([newRow()]) }} className="btn btn-outline !h-10 text-xs font-bold">Submit another request</button>
                <Link to="/shop" className="btn btn-primary !h-10 text-xs font-bold">Continue shopping</Link>
              </div>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-[1.5fr_0.5fr] lg:items-start">
            <form onSubmit={submit}>
              <h2 className="font-display text-lg font-extrabold text-ink">Request a Bulk Quotation</h2>
              <p className="mt-1 text-xs text-muted">Fields marked * are required. You can add several products.</p>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="sm:col-span-2">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-muted">Organisation or business name *</span>
                  <input required value={form.organisation_name} onChange={(e) => setForm({ ...form, organisation_name: e.target.value })} className="input mt-1 w-full text-sm" placeholder="e.g. Acme Company Ltd" />
                </label>
                <label>
                  <span className="text-[11px] font-bold uppercase tracking-wide text-muted">Contact person *</span>
                  <input required value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} className="input mt-1 w-full text-sm" placeholder="Full name" />
                </label>
                <label>
                  <span className="text-[11px] font-bold uppercase tracking-wide text-muted">Business email</span>
                  <input type="email" value={form.business_email} onChange={(e) => setForm({ ...form, business_email: e.target.value })} className="input mt-1 w-full text-sm" placeholder="you@organisation.com" />
                </label>
                <label>
                  <span className="text-[11px] font-bold uppercase tracking-wide text-muted">Phone number</span>
                  <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input mt-1 w-full text-sm" placeholder="07xx / 01xx" />
                </label>
                <label>
                  <span className="text-[11px] font-bold uppercase tracking-wide text-muted">Organisation type</span>
                  <select value={form.organisation_type} onChange={(e) => setForm({ ...form, organisation_type: e.target.value })} className="input mt-1 w-full text-sm">
                    <option value="">Select…</option>
                    {ORG_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </label>
                <label>
                  <span className="text-[11px] font-bold uppercase tracking-wide text-muted">Delivery location</span>
                  <input value={form.delivery_location} onChange={(e) => setForm({ ...form, delivery_location: e.target.value })} className="input mt-1 w-full text-sm" placeholder="Town / county" />
                </label>
                <label>
                  <span className="text-[11px] font-bold uppercase tracking-wide text-muted">Expected purchase timeline</span>
                  <select value={form.expected_timeline} onChange={(e) => setForm({ ...form, expected_timeline: e.target.value })} className="input mt-1 w-full text-sm">
                    <option value="">Select…</option>
                    {TIMELINES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </label>
                <label className="sm:col-span-2">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-muted">Estimated budget (optional)</span>
                  <input value={form.budget} onChange={(e) => setForm({ ...form, budget: e.target.value })} className="input mt-1 w-full text-sm" placeholder="e.g. KSh 500,000" />
                </label>
              </div>

              {/* Product rows */}
              <div className="mt-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wide text-muted">Products required *</h3>
                  <button type="button" onClick={addRow} className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-[11px] font-bold text-primary hover:border-primary">
                    <Plus className="h-3.5 w-3.5" /> Add product
                  </button>
                </div>
                <div className="mt-2 space-y-2">
                  {rows.map((r, idx) => (
                    <div key={idx} className="grid grid-cols-1 gap-2 rounded-lg border border-line bg-white p-3 sm:grid-cols-[1.1fr_1.4fr_0.6fr_auto] sm:items-end">
                      <label>
                        <span className="text-[10px] font-bold uppercase text-muted">Product</span>
                        <input value={r.product} onChange={(e) => updateRow(idx, { product: e.target.value })} className="input mt-1 w-full !h-9 text-xs" placeholder="Laptop / Monitor / Desktop" />
                      </label>
                      <label>
                        <span className="text-[10px] font-bold uppercase text-muted">Specification / preferred model</span>
                        <input value={r.specification} onChange={(e) => updateRow(idx, { specification: e.target.value })} className="input mt-1 w-full !h-9 text-xs" placeholder="Core i5, 16GB RAM, 512GB SSD" />
                      </label>
                      <label>
                        <span className="text-[10px] font-bold uppercase text-muted">Qty</span>
                        <input type="number" min={1} value={r.quantity} onChange={(e) => updateRow(idx, { quantity: e.target.value })} className="input mt-1 w-full !h-9 text-xs" />
                      </label>
                      <button type="button" onClick={() => removeRow(idx)} disabled={rows.length <= 1} aria-label="Remove product" className="grid h-9 w-9 place-items-center rounded-lg border border-line text-error hover:bg-error/10 disabled:opacity-30">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <label className="mt-5 block">
                <span className="text-[11px] font-bold uppercase tracking-wide text-muted">Additional requirements</span>
                <textarea rows={3} value={form.additional_requirements} onChange={(e) => setForm({ ...form, additional_requirements: e.target.value })} className="input mt-1 w-full text-sm" placeholder="Delivery needs, warranty, configuration, branding, payment terms…" />
              </label>

              <label className="mt-4 flex items-start gap-2 text-xs font-semibold text-ink">
                <input type="checkbox" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} className="mt-0.5 h-4 w-4 rounded border-line" />
                I agree to be contacted by OREMITECH about this request.
              </label>

              {error && <p className="mt-3 rounded-lg border border-error/30 bg-error/10 p-3 text-xs font-bold text-error">{error}</p>}

              <button type="submit" disabled={state === 'sending' || !canSubmit} className="btn btn-primary mt-5 !h-12 w-full text-sm font-bold disabled:opacity-50">
                {state === 'sending' ? 'Submitting…' : 'Submit Quotation Request'}
              </button>
            </form>
            <aside className="hidden space-y-4 lg:block">
              <div className="rounded-xl border border-line bg-page p-4">
                <h3 className="font-display text-sm font-extrabold text-ink">What happens next</h3>
                <ol className="mt-3 space-y-2 text-[11px] font-semibold text-muted">
                  <li className="flex gap-2"><span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary text-[10px] font-extrabold text-white">1</span> We review your requirements and quantities.</li>
                  <li className="flex gap-2"><span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary text-[10px] font-extrabold text-white">2</span> Our team confirms pricing and availability.</li>
                  <li className="flex gap-2"><span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary text-[10px] font-extrabold text-white">3</span> You receive a formal quotation with terms.</li>
                </ol>
              </div>
              <div className="rounded-xl border border-line bg-page p-4">
                <h3 className="font-display text-sm font-extrabold text-ink">Need help?</h3>
                <p className="mt-1 text-[11px] text-muted">Talk to our team before submitting.</p>
                <Link to="/contact" className="mt-2 inline-flex items-center gap-1 text-[11px] font-extrabold text-primary">
                  Contact OREMITECH <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="rounded-xl border border-success/30 bg-success/10 p-4">
                <p className="flex items-center gap-1.5 text-[11px] font-bold text-success">
                  <ShieldCheck className="h-3.5 w-3.5" /> Enquiry only — no payment taken.
                </p>
              </div>
            </aside>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}