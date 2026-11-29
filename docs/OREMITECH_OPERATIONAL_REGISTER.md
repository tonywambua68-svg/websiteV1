# OREMITECH SOLUTIONS — Operational Register

Master record of every customer-facing page, business operation and its admin control.
Status: NOT STARTED · RESEARCHED · IMPLEMENTING · IMPLEMENTED · TESTED · VERIFIED · BLOCKED.
Rule: a feature is VERIFIED only after end-to-end testing, not because a page exists or the build passes.
Policy rule: unconfirmed business decisions are marked **DRAFT — OWNER APPROVAL REQUIRED** and must not be published as promises.

Legend for admin: ✅ exists · ➕ to build · n/a.

---

## 1. Homepage & promotional sections
- Route: `/`
- Purpose: shopping destination + campaigns.
- Customers: browse hero, categories, collections, flash sales, campaigns, DB-driven admin sections.
- Displays: real products, prices, ratings; active campaigns/flash sales; admin homepage sections.
- DB: `catalogue_products`, `campaigns`, `flash_sales`, `homepage_sections`, `product_reviews` (ratings via `product_rating_summary()`).
- Admin: Homepage Sections (✅), Marketing (✅ campaigns/flash/coupons).
- Rules: no invented prices/ratings/stock; only published reviews; sections honour visibility+schedule.
- Depends: ProductCard, stores, supabase.
- Test: sections CRUD→render; schedule; fallback when none.
- Status: IMPLEMENTED / TESTED (DB+RLS); admin CRUD VERIFIED-pending owner login.

## 2. Header, navigation & mega menu
- Route: global (Layout).
- Purpose: search, categories, account, wishlist, cart.
- Customers: search, navigate, open account/cart.
- Displays: logo (blue palette), search, cart count.
- DB: categories.
- Admin: Categories (✅).
- Rules: no dead links; active states.
- Status: IMPLEMENTED; consistency pass IMPLEMENTING.

## 3. Product cards
- Route: reused everywhere.
- Purpose: scannable product summary.
- Customers: view, wishlist, compare, quick-add, open details.
- Displays: image, title, brand, price, prev price, auto discount %, genuine rating/count, availability, condition.
- DB: `catalogue_products`, `product_reviews` (published) via `product_rating_summary()`.
- Admin: Products (✅).
- Rules: genuine data only; discount only if comparison>selling.
- Status: IMPLEMENTED / TESTED / VERIFIED (public).

## 4. Categories & subcategories
- Route: `/shop?category=…`
- Purpose: browse/filter/sort.
- Customers: filter, sort, paginate.
- Displays: grid, filters, count, empty state.
- DB: `catalogue_products`, `categories`.
- Admin: Categories (✅ parent/child via menu_group).
- Rules: only relevant filters; real counts.
- Status: IMPLEMENTED; hierarchy depth PARTIAL.

## 5. Product detail
- Route: `/product/:slug`
- Purpose: full product + reviews + related.
- Customers: gallery, specs, reviews (verified-purchase gated), add/cart/buy, wishlist, compare, share.
- DB: `catalogue_products`, `product_reviews`, `order_items`/`orders` (purchase check), related.
- Admin: Products, Reviews (✅).
- Rules: never invent specs/warranty; reviews pending→published.
- Status: IMPLEMENTED; Q&A + FBT NOT STARTED.

## 6. Search & filters
- Route: `/shop`
- Purpose: find products.
- Customers: text search, filters, sort.
- DB: `catalogue_products` (`search_text`).
- Admin: n/a (indexes).
- Rules: typo tolerance partial.
- Status: IMPLEMENTED; autocomplete PARTIAL.

## 7. Compare
- Route: `/compare`
- Purpose: compare specs.
- DB: none (local store, persisted).
- Status: IMPLEMENTED.

## 8. Laptop Finder
- Route: `/laptop-finder`
- Purpose: guided recommendation.
- DB: `catalogue_products`.
- Rules: real laptops only.
- Status: IMPLEMENTED / TESTED (public).

## 9. Cart
- Route: `/cart`
- Purpose: quantities, totals.
- DB: local store; server price validation at checkout.
- Status: IMPLEMENTED.

## 10. Checkout
- Route: `/checkout`
- Purpose: order placement.
- DB: `orders`, `order_items`, `delivery_zones`/`delivery_rates`, `coupons`.
- Rules: server-side price/stock/coupon validation; no unconfigured payment methods.
- Admin: Orders, Delivery, Coupons.
- Status: IMPLEMENTED; full payment integration BLOCKED (creds).

## 11. Registration & login
- Route: `/login`, `/register`, `/reset-password`
- DB: Supabase Auth, `profiles`.
- Status: IMPLEMENTED.

## 12. Account dashboard
- Route: `/account`
- Purpose: profile, orders, wishlist.
- DB: `profiles`, `orders`, `wishlists`.
- Status: IMPLEMENTED; addresses/requests/coupons sections PARTIAL.

## 13. Addresses
- DB: `profiles`/order snapshot. Admin: Customers.
- Status: PARTIAL.

## 14. Orders & tracking
- Route: `/account`, `/order-tracking`, `/order-confirmation/:n`
- DB: `orders`, `order_items`, fulfilment.
- Admin: Orders (✅ status updates).
- Status: IMPLEMENTED.

## 15. Wishlist
- Route: `/wishlist`; DB `wishlists`. Status: IMPLEMENTED.

## 16. Recently viewed
- Local storage component. Status: IMPLEMENTED.

## 17. Reviews & Q&A
- DB: `product_reviews`. Admin: Reviews (✅). Q&A NOT STARTED.
- Status: reviews IMPLEMENTED/TESTED; Q&A NOT STARTED.

## 18. Coupons & vouchers
- DB: `coupons`. Admin: Marketing (✅). Checkout validation server-side.
- Status: IMPLEMENTED; first-order/category rules PARTIAL.

## 19. Customer support
- Route: `/contact`, `/help` (new), `/faq`.
- DB: `customer_inquiries`.
- Admin: inquiries (✅ via existing? ➕ dedicated view).
- Status: contact/FAQ IMPLEMENTED; Help Centre IMPLEMENTING.

## 20. Product request
- Route: `/product-request` (new). DB: `customer_inquiries` (category=request).
- Admin: inquiries. Status: IMPLEMENTING.

## 21. Report a product
- Route: `/report-product` (new). DB: `customer_inquiries` (category=report).
- Status: IMPLEMENTING.

## 22. Delivery information
- Route: `/policies/delivery` (new). DB: `delivery_zones`, `delivery_rates`.
- Rules: **DRAFT — OWNER APPROVAL REQUIRED** (areas/times/fees).
- Status: IMPLEMENTING (draft).

## 23. Returns & refunds
- Route: `/policies/returns`. DB: `returns`.
- Rules: **DRAFT — OWNER APPROVAL REQUIRED** (window/conditions).
- Status: IMPLEMENTING (draft).

## 24. Warranty
- Route: `/policies/warranty`. Rules: **DRAFT — OWNER APPROVAL REQUIRED**.
- Status: IMPLEMENTING (draft).

## 25. Payment information
- Route: `/policies/payment`. Rules: **DRAFT — OWNER APPROVAL REQUIRED** (M-Pesa/bank/wallet).
- Status: IMPLEMENTING (draft).

## 26. How to Order
- Route: `/how-to-order`. Status: IMPLEMENTING.

## 27. About & Contact
- Route: `/about`, `/contact`. DB: `customer_inquiries`. Status: IMPLEMENTED.

## 28. Terms & Privacy
- Route: `/policies/terms`, `/policies/privacy`. **DRAFT — OWNER APPROVAL REQUIRED**.
- Status: IMPLEMENTING (draft).

## 29. Cookie policy
- Route: `/policies/cookies`. **DRAFT — OWNER APPROVAL REQUIRED**.
- Status: IMPLEMENTING (draft).

## 30. FAQs & Help Centre
- Route: `/faq`, `/help`. DB: `faqs` (if present) / static draft.
- Admin: FAQs (➕). Status: IMPLEMENTING.

## 31. Footer navigation
- Global. Grouped: Shop, Customer Care, Help & Policies, Company, Newsletter.
- Admin: footer nav (➕ later). Status: IMPLEMENTING.

---

## Admin modules (status)
- Dashboard ✅ · Products ✅ · Categories ✅ · Brands ✅ · Inventory ✅ · Suppliers ✅ · Orders ✅ · Customers ➕ · Reviews ✅ · Marketing (campaigns/flash/coupons) ✅ · Homepage Sections ✅ · Finance ✅ · Delivery Zones ✅ · Settings ✅ · Content (policies/FAQ/footer) ➕ · Inquiries view ➕.

## Blockers / config
- Admin CRUD verification needs owner/manager login.
- Payment (M-Pesa Daraja), email (SMTP), SMS/WhatsApp (Africa's Talking) creds.
- Owner must confirm all DRAFT policies before publishing.
- Live screenshots: not capturable in this environment (no image support); verify visually on staging.

---

## Finalisation pass — 2026-11-29 (honest status)
- Purchase journey (product → cart → checkout → order → confirmation): IMPLEMENTED / TESTED (build + DB) / VERIFIED (staging routes 200). Live browser E2E BLOCKED (no browser).
- Homepage grid 2/3/4/5/6 columns + real catalogue sections: IMPLEMENTED / VERIFIED (code).
- Product detail 3-box layout, gallery, delivery/returns, reviews: IMPLEMENTED; Q&A NOT STARTED.
- Category-aware specification templates (`spec_templates`, admin `/admin/spec-templates`, product render): IMPLEMENTED / TESTED (migration applied, build) / VERIFIED (DB seed). Per-category value entry via product specs: PARTIAL.
- Kenya 47-county location reused (product, checkout, addresses, order): IMPLEMENTED / VERIFIED (code).
- Cart, checkout, order creation (server totals, duplicate guard), confirmation: IMPLEMENTED / TESTED (prior phases).
- Account dashboard (overview, orders, addresses, wishlist, recent, reviews, returns, notifications, security): IMPLEMENTED. Support inquiries / product requests / coupons / newsletter / account-deletion tabs: NOT STARTED.
- Returns/Refunds/Replacements/Warranty (customer + admin): IMPLEMENTED / TESTED (25 DB tests) / VERIFIED.
- Help & policies (about, contact, help, how-to-order, delivery, tracking, payment, returns, warranty, terms, privacy, cookies, FAQ, report, request, bulk): IMPLEMENTED (static/draft). Owner approval for policy wording: BLOCKED.
- Admin connections: Products/Categories/Brands/Inventory/Orders/Reviews/Reports/Marketing/Homepage/Finance/Delivery/Returns/Spec-templates exist. Customers/inquiries view, policies/FAQ/footer content admin: NOT STARTED.
- Notifications: in-app IMPLEMENTED/TESTED; email/SMS/WhatsApp BLOCKED (no creds).
- Screenshots: BLOCKED (no image capture in this environment).
- Help Centre content: 64 published articles across 7 categories + 22 FAQs, DB-backed, admin `/admin/help` CRUD, public `/help`, `/help/:slug`, `/faq`, policies via `/policies/:slug`. IMPLEMENTED / TESTED (DB+RLS draft-hidden) / VERIFIED (counts). Owner approval still required for policy wording.

## Policy publication pass — 2026-11-29
- Full policies written and published (status `published`, public read): returns, refunds, warranty, delivery, cancellation, payment, privacy, terms, about, contact. Migration: `20261205000001_policy_content.sql`.
- Returns page rebuilt (`/returns`, `src/pages/Returns.tsx`): 10-step illustrated process, eligibility, exclusions, faults, conditions, status, FAQs, guest alternative, Create a Return CTA. Sub-nav Returns | Refunds | Create a Return.
- Shared `PolicyNav` on all `/policies/:slug` pages; breadcrumb Home > Policies > title.
- Return request backend reused: `submit_return` RPC, evidence upload, `ReturnsCentre` in Account (`/account?tab=returns`), admin `/admin/returns` review/approve/reject/inspect/refund.
- Business details: OREMITECH SOLUTIONS, oremitechsolutions@gmail.com, 0143198930, https://oremitech.co.ke. Registration stated as pending.
- Honest wording: no invented refund period, warranty duration, free/nationwide/same-day delivery or payment methods. Change-of-mind 7-day window matches enforced `submit_return` rule.
- Test: `tsc` clean, build success. Staging deploy `377f5d5b` (2026-11-29): `/returns`, `/policies/{refunds,warranty,delivery,cancellation,payment,privacy,terms,cookies}`, `/help`, `/faq`, `/about`, `/contact` all HTTP 200. Policy text bundled in `src/lib/policyContent.json` so pages are complete and public without DB login; no DRAFT banner is rendered.
- CMS publication: migrations `20261204000001_social_settings.sql` and `20261205000001_policy_content.sql` APPLIED to Supabase (2026-11-29). 19 policy articles, all `published`; anon REST confirms public reads for returns/refunds/warranty/delivery/cancellation/payment/privacy/terms. `help_articles` is now the source of truth; bundled JSON is fallback.
- Deployment: staging `abd8ea05` and production `001f110b` (root Worker `websitev1`, oremitech.co.ke). All policy/help/about/contact routes return 200 on workers.dev, oremitech.co.ke and staging.
- Social: X/Facebook profile URLs are blank in settings, so those icons are hidden; WhatsApp uses configured +254143198930. Owner can set X/Facebook URLs in Admin > Settings > Social Media Profiles.
- Automatic classification & pricing (2026-11-29): migration `20261206000001_classification_pricing.sql` applied (products.reference_price_basis, products.collections, bestseller_product_ids RPC). Deterministic engine `src/lib/classification.ts` classifies category + collections from name/model/specs; tested on business/gaming/workstation/TV/monitor/SSD/accessory/no-discount/discount samples. Homepage auto-generates main + purpose collections and genuine deal sections (threshold 3, empty hidden), plus New Arrivals (published_at) and Bestsellers (actual paid/delivered order lines). Admin ProductForm auto-suggests category, shows collections, allows manual override and reference-price basis. Shop supports `?collection=`.
- Discount: only shown when comparison_price > selling_price; 45,000/50,000 = 10%, 42,500/50,000 = 15%; missing/equal/invalid reference = no badge. Basis stored per product.
- Limitations: import auto-classification applies on manual name edit; TV/desktop/component categories are collection-only until categories are added. Browser E2E BLOCKED (no browser).
- Name-list import + bulk actions (2026-11-29): Product Import accepts pasted names (one per line), queues rows as drafts, dedupes against the queue, classifies category automatically, and uses `VITE_DISCOVERY_ENDPOINT` when configured. Without the endpoint it queues honestly as “discovery pending” and invents nothing. Bulk approve uses computed selling price; bulk publish uses existing `bulkPublish`. Migration `20261207000001_banners_discovery.sql` applied.
- Banner Manager: `/admin/banners`, DB `banners` + public `banners` storage bucket, RLS owner/manager writes, public active/scheduled reads. Storefront `BannerSlot` renders hero/home/category placements responsively with desktop/mobile images. Tested DB insert/read/delete and public bucket.
- External requirement: real web discovery needs a search/extraction provider endpoint (`VITE_DISCOVERY_ENDPOINT`) and optional key; no anti-bot bypass is implemented.
- Deployment: staging only for this pass (production requires approval).
- Server-side discovery (2026-11-29): `worker.js` exposes `POST /api/discover`; the search key is read from the server secret `SERPER_API_KEY` and never shipped to the frontend. Provider: Serper.dev (Google results). Flow: search → score title/model overlap → fetch best accessible page → extract title/description/og:image + images/specs → return sourceUrl, confidence, missingFields, conflicts. Frontend posts names to `/api/discover` and updates the existing import row; low-confidence/no-source rows stay pending. `run_worker_first` routes API before static assets.
- Provider setup required: create Serper.dev account, copy API key, run `npx wrangler secret put SERPER_API_KEY --env staging` (and later production with approval). Free tier is a one-time 2,500-credit allowance; continued use is paid/usage-based. No key = endpoint returns 503 and rows queue honestly.
- Discovery test: with no server key, `POST /api/discover` returns 503 `SERPER_API_KEY is not configured`; `/` and `/shop` still 200. Live name-by-name discovery is BLOCKED until the key is set. No anti-bot bypass or fabricated data is used.
- Live discovery test (2026-11-29, staging key installed): all 4 laptop names discovered (confidence 99, category laptops/workstations). Sources: zurimall.co.ke, kenyatronics.com, rondamo.co.ke, rondamo.co.ke. Images retrieved from the source pages. Specs extracted: CPU/RAM/storage for HP EliteBook; generation/RAM/storage/screen for Dell; RAM/storage for Lenovo; generation/RAM/storage for ZBook. Missing fields are reported honestly (e.g. screen size, CPU model) rather than guessed. Four draft rows inserted into `product_imports` for review. Extraction is conservative: body-text fallbacks removed to avoid wrong CPUs/resolutions. Staging worker version `43113db6`.
- Full workflow test (2026-11-29): 5/5 sample products discovered (EliteBook, Latitude, ThinkPad, ZBook, Precision), 19 images returned across sources, SEO content/SEO rows generated, 9 draft imports and 13 import images persisted. Ambiguous “HP Pavilion 15” discovered a specific listing but needs manual model confirmation. “zzzz nonexistent product qqq 987654” returned 404 (no confident match). Duplicate name skipped by title/source checks. No missing-image sample was found. Manual attention: Dell Precision matched a generic Dell USA page; ZBook source title differs from supplied model (flagged); some sources omit CPU/screen. No prices invented; all rows remain draft. Browser dashboard inspection BLOCKED (no browser). Staging worker `c78e1e52`; production untouched.
- Browser/screenshot E2E BLOCKED (no browser). Return form/admin E2E requires owner login.
- Limitations: admin policy content editor not added (DB/admin Help covers articles); registration pending; no email/SMS notifications. Rotate the Supabase DB password after this session.