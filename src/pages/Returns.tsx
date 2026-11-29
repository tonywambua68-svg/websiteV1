import { Link } from 'react-router-dom'
import {
  RotateCcw, ShieldCheck, PackageX, Wrench, ClipboardList, Clock, HelpCircle,
  ChevronRight, ArrowRight, User, FileText, Camera, CheckCircle2, Phone,
} from 'lucide-react'

const STEPS = [
  { title: 'Sign in', text: 'Sign in to your OREMITECH account.' },
  { title: 'Open My Orders', text: 'Open My Orders in your account.' },
  { title: 'Select the order', text: 'Select the order containing the product.' },
  { title: 'Select the product', text: 'Select the product you want to report or return.' },
  { title: 'Choose a reason', text: 'Submit a return request and select the reason.' },
  { title: 'Explain and attach', text: 'Explain the issue and attach supporting photographs where relevant.' },
  { title: 'Submit', text: 'Submit your request.' },
  { title: 'Wait for review', text: 'Wait for OREMITECH to review the request and provide return instructions.' },
  { title: 'Follow instructions', text: 'Follow the confirmed return instructions.' },
  { title: 'Receive updates', text: 'Receive updates on the outcome.' },
]

const FAQS = [
  ['Can I return a change-of-mind purchase?', 'Change-of-mind returns are accepted within 7 days of delivery for eligible products in their original condition with packaging and accessories. Some products are excluded.'],
  ['What if the product is faulty or wrong?', 'Report it promptly with your order number, a description and photographs. Faults and incorrect items are assessed separately from change-of-mind returns.'],
  ['Do I need the original packaging?', 'It is required for change-of-mind returns where the product must be in its original condition, and it helps for any return.'],
  ['How long does a return take?', 'Each request is reviewed individually. OREMITECH does not promise a fixed period before the review and any inspection are complete.'],
  ['What if I am not signed in?', 'Use the Track Order page with your order number and phone number, or contact support with those details.'],
  ['Will I be told the outcome?', 'Yes. The request status and updates are recorded in your account and reflect the actual stage.'],
]

const SECTIONS = [
  { id: 'eligibility', title: 'Return Eligibility', icon: ShieldCheck },
  { id: 'exclusions', title: 'Products That May Not Qualify', icon: PackageX },
  { id: 'faults', title: 'Faults and Incorrect Items', icon: Wrench },
  { id: 'conditions', title: 'Return Conditions', icon: ClipboardList },
  { id: 'process', title: 'Return Process', icon: RotateCcw },
  { id: 'after', title: 'What Happens Next', icon: Clock },
  { id: 'status', title: 'Status and Follow-up', icon: FileText },
  { id: 'faq', title: 'FAQs', icon: HelpCircle },
]

export default function Returns() {
  return (
    <div className="min-h-screen bg-page pb-16">
      <div className="wrap pt-4">
        <nav className="flex items-center gap-1 text-[11px] text-muted">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-ink">Returns &amp; Refunds</span>
        </nav>

        <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-card">
          <div className="bg-gradient-to-r from-primary to-accent p-6 sm:p-8 text-white">
            <div className="flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-white/15"><RotateCcw className="h-6 w-6" /></div>
              <div>
                <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Returns &amp; Refunds</h1>
                <p className="mt-1 text-sm text-white/85">Clear steps, honest timelines and a request you can follow.</p>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link to="/account?tab=returns" className="inline-flex h-10 items-center gap-2 rounded-lg bg-white px-4 text-xs font-extrabold text-primary hover:bg-blue-50"><RotateCcw className="h-4 w-4" />Create a Return</Link>
              <Link to="/order-tracking" className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/40 px-4 text-xs font-bold text-white hover:bg-white/10"><PackageX className="h-4 w-4" />Track an Order</Link>
              <Link to="/contact" className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/40 px-4 text-xs font-bold text-white hover:bg-white/10"><Phone className="h-4 w-4" />Contact Support</Link>
            </div>
          </div>
          <div className="flex gap-2 overflow-x-auto border-b border-line bg-white px-4 py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <a href="#how-to-return" className="shrink-0 rounded-full bg-blue-50 px-3 py-1.5 text-[11px] font-bold text-primary">How to Return</a>
            <a href="#eligibility" className="shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold text-muted hover:text-primary">Eligibility</a>
            <a href="#process" className="shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold text-muted hover:text-primary">Process</a>
            <a href="#faq" className="shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold text-muted hover:text-primary">FAQs</a>
            <Link to="/policies/refunds" className="shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold text-muted hover:text-primary">Refund Policy</Link>
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_280px]">
          <div className="space-y-6">
            <section className="rounded-xl border border-line bg-card p-6">
              <h2 className="font-display text-lg font-bold text-ink">Return Policy</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                OREMITECH SOLUTIONS wants you to receive the correct product in the expected condition. If something is wrong, submit a return request from your account and our team will review it individually under this policy and applicable Kenyan consumer law. A request is not an approved return until OREMITECH records a decision.
              </p>
            </section>

            <section id="how-to-return" className="rounded-xl border border-line bg-card p-6">
              <h2 className="font-display text-lg font-bold text-ink">How to Return an Item</h2>
              <p className="mt-1 text-sm text-muted">Follow these numbered steps in your account.</p>
              <ol className="mt-4 grid gap-3 sm:grid-cols-2">
                {STEPS.map((step, i) => (
                  <li key={step.title} className="flex gap-3 rounded-lg border border-line bg-page/60 p-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary text-[11px] font-extrabold text-white">{i + 1}</span>
                    <div>
                      <p className="text-xs font-bold text-ink">{step.title}</p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{step.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="mt-4 flex flex-col gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[11px] font-bold text-blue-900">Ready to start? Open Returns and Refunds in your account.</p>
                <Link to="/account?tab=returns" className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-[11px] font-extrabold text-white hover:bg-primary-hover">Create a Return<ArrowRight className="h-3.5 w-3.5" /></Link>
              </div>
            </section>

            <section className="rounded-xl border border-amber-200 bg-amber-50 p-5">
              <div className="flex items-start gap-3">
                <User className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                <div>
                  <h2 className="font-display text-sm font-bold text-amber-900">Guest customers</h2>
                  <p className="mt-1 text-xs leading-relaxed text-amber-900/90">
                    If you checked out as a guest, use the Track Order page with your order number and phone number, or contact support with the same details. Do not send a product back until OREMITECH confirms return instructions.
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Link to="/order-tracking" className="link-pill">Track Order</Link>
                    <Link to="/contact" className="link-pill">Contact Support</Link>
                  </div>
                </div>
              </div>
            </section>

            <section id="eligibility" className="rounded-xl border border-line bg-card p-6">
              <div className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-success" /><h2 className="font-display text-lg font-bold text-ink">Return Eligibility</h2></div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                You may request a return when a product is faulty, damaged, not as described, or the wrong item was supplied. Change-of-mind returns are accepted within 7 days of delivery for eligible products in their original condition with packaging and accessories. The product record and the terms shown at checkout take priority.
              </p>
            </section>

            <section id="exclusions" className="rounded-xl border border-line bg-card p-6">
              <div className="flex items-center gap-2"><PackageX className="h-5 w-5 text-error" /><h2 className="font-display text-lg font-bold text-ink">Products That May Not Qualify for Change-of-Mind Returns</h2></div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Products that cannot be resold because they were opened, used, customised, personalised, installed, activated, downloaded or are hygiene-sensitive may be excluded from change-of-mind returns. A fault or incorrect supply is assessed separately and is not refused merely because the product was opened.
              </p>
            </section>

            <section id="faults" className="rounded-xl border border-line bg-card p-6">
              <div className="flex items-center gap-2"><Wrench className="h-5 w-5 text-primary" /><h2 className="font-display text-lg font-bold text-ink">Product Faults and Incorrect Items</h2></div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Report faults or incorrect items promptly with your order number, the product, a clear description and photographs or video where relevant. Do not send the product back until OREMITECH confirms return instructions. Never continue using a product that may be unsafe.
              </p>
            </section>

            <section id="conditions" className="rounded-xl border border-line bg-card p-6">
              <div className="flex items-center gap-2"><ClipboardList className="h-5 w-5 text-primary" /><h2 className="font-display text-lg font-bold text-ink">Return Conditions</h2></div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Return the product with all accessories, manuals, packaging and proof of purchase where available. OREMITECH may inspect the returned product and compare it with the evidence supplied. If the returned item is not as described, the request may be rejected with a reason.
              </p>
            </section>

            <section id="process" className="rounded-xl border border-line bg-card p-6">
              <div className="flex items-center gap-2"><RotateCcw className="h-5 w-5 text-primary" /><h2 className="font-display text-lg font-bold text-ink">Return Process</h2></div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Submit the request in your account, wait for OREMITECH to review it and issue instructions, follow those instructions, and track the outcome. The reference number is shown immediately and the status reflects the actual recorded stage.
              </p>
              <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-bold text-muted">
                <span className="inline-flex items-center gap-1 rounded-full bg-page px-2.5 py-1"><Camera className="h-3.5 w-3.5" />Photos help</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-page px-2.5 py-1"><CheckCircle2 className="h-3.5 w-3.5" />Reference issued</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-page px-2.5 py-1"><Clock className="h-3.5 w-3.5" />Reviewed individually</span>
              </div>
            </section>

            <section id="after" className="rounded-xl border border-line bg-card p-6">
              <div className="flex items-center gap-2"><Clock className="h-5 w-5 text-primary" /><h2 className="font-display text-lg font-bold text-ink">What Happens After a Return Request?</h2></div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                You receive a reference such as RET-2026-00001. OREMITECH reviews the request and evidence, then records a decision and any return instructions. A request is not the same as an approved return, and an approved return is not an approved refund.
              </p>
            </section>

            <section id="status" className="rounded-xl border border-line bg-card p-6">
              <div className="flex items-center gap-2"><FileText className="h-5 w-5 text-primary" /><h2 className="font-display text-lg font-bold text-ink">Return Status and Follow-up</h2></div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Open My Account, go to Returns and Refunds, and select the request to see its status and updates. Guest customers can use Track Order or contact support. Do not send a product back without confirmed instructions.
              </p>
              <Link to="/account?tab=returns" className="link-pill mt-3">View My Returns</Link>
            </section>

            <section id="faq" className="rounded-xl border border-line bg-card p-6">
              <div className="flex items-center gap-2"><HelpCircle className="h-5 w-5 text-primary" /><h2 className="font-display text-lg font-bold text-ink">Frequently Asked Questions</h2></div>
              <div className="mt-3 divide-y divide-line">
                {FAQS.map(([q, a]) => (
                  <details key={q} className="group py-3">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-ink">
                      {q}
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted transition group-open:rotate-90" />
                    </summary>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">{a}</p>
                  </details>
                ))}
              </div>
            </section>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
            <div className="rounded-xl border border-line bg-card p-4">
              <p className="text-[11px] font-extrabold uppercase tracking-wide text-muted">On this page</p>
              <nav className="mt-2 space-y-1">
                {SECTIONS.map((s) => (
                  <a key={s.id} href={`#${s.id}`} className="flex items-center gap-2 rounded px-2 py-1.5 text-xs font-semibold text-muted hover:bg-blue-50 hover:text-primary">
                    <s.icon className="h-3.5 w-3.5" />{s.title}
                  </a>
                ))}
                <a href="#how-to-return" className="flex items-center gap-2 rounded px-2 py-1.5 text-xs font-semibold text-muted hover:bg-blue-50 hover:text-primary"><RotateCcw className="h-3.5 w-3.5" />How to Return</a>
              </nav>
            </div>
            <div className="rounded-xl border border-line bg-card p-4">
              <p className="text-sm font-bold text-ink">Need help?</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">Contact support with your order number. Guest customers can use Track Order.</p>
              <div className="mt-3 flex flex-col gap-2">
                <Link to="/contact" className="btn btn-primary !h-9 text-[11px] font-bold">Contact Support</Link>
                <Link to="/policies/refunds" className="btn btn-outline !h-9 text-[11px] font-bold">Refund Policy</Link>
                <Link to="/policies/warranty" className="btn btn-outline !h-9 text-[11px] font-bold">Warranty Policy</Link>
              </div>
            </div>
            <div className="rounded-xl border border-line bg-card p-4 text-[11px] leading-relaxed text-muted">
              OREMITECH SOLUTIONS · Technology. Quality. Smart Choices.<br />
              <a href="mailto:oremitechsolutions@gmail.com" className="font-semibold text-primary hover:underline">oremitechsolutions@gmail.com</a><br />
              0143198930 · https://oremitech.co.ke
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}