# KeepSell — Digital Product Marketplace: Full Project Plan

## Context

This is a brand-new project (empty directory, no existing code). The goal is a production-grade digital-goods marketplace where, in v1, **one admin/founder** is the only seller — customers browse without logging in, register/log in, buy through a payment gateway, and access purchased files (PDFs, ebooks, images, video, zips, templates, source code, design assets, audio) from their account. Files must never be directly linkable — every download has to be authorized per-request. Critically, every architectural decision below is chosen so that a **future multi-seller version is an additive extension, not a rebuild**.

Since this was greenfield (nothing to explore in the repo), the plan is grounded in a dedicated research pass across six angles — tech stack, payment/tax strategy, secure file delivery, competitor analysis, hosting cost, and naming/domain availability — run as parallel research agents, then synthesized into one decisive recommendation. Sources are cited inline where a specific number or claim matters. You (the user) opted to have all four open decisions (region, stack, hosting, naming) resolved by recommendation rather than pre-specifying them, so this plan picks one answer per category and explains the reasoning, rather than presenting a menu.

**This project is fully standalone.** Nothing here is copied, adapted, or referenced from any other project on this machine — every module (auth, catalog, payments, downloads) is built from scratch using standard, publicly documented framework packages. No other local codebase or design system is used as a source of code or visual direction.

*Note: the Hosting & Infrastructure section from the original research is intentionally omitted from this copy — hosting/deployment decisions are being tracked separately.*

---

## 1. Name & Domain: **KeepSell**

Chosen from ~35 brainstormed candidates, checked for real `.com`/`.io`/`.shop` availability and web-searched for collisions.

- **`keepsell.com` — available**, along with `.io` and `.shop`. Zero real-world naming collisions found.
- Why it works: "Keep" signals the buyer's permanent library/ownership promise ("once you buy it, it's yours to keep and re-download"); "Sell" signals the marketplace/seller side you're building toward. Short, unambiguous to spell/say, reads naturally as "Sell your templates on KeepSell" / "your KeepSell library."
- **Backups:** KeepCrate (`keepcrate.com`/`.io` available, but sits in a noisier naming neighborhood — Cratejoy, Cratebox.io, Crate AI are adjacent existing products). Crateway (`crateway.io` only — `.com` is already taken by a third party).
- **Rejected:** Vaultwise — real collision with an existing digital-vault product in an adjacent trust/security space.
- **Action item:** register `keepsell.com` (+ `.io`/`.shop` defensively) promptly — availability is point-in-time.

---

## 2. Tech Stack: Django 5.2 LTS + DRF + Postgres, separate React (Vite) frontend, Celery + Redis

**Decision:** Django REST Framework backend, React/Vite SPA frontend (matches your existing frontend experience), Celery + Redis for background jobs (malware scanning, future video transcoding).

**Why this over the alternatives:**
- No framework gives you protected-downloads or multi-seller commerce logic for free — that layer is hand-built regardless of stack. Given that, the deciding factors are solo-maintenance burden and how cleanly the schema evolves toward multi-seller.
- **Django admin doubles as your seller/inventory back-office for v1** — no need to hand-build an admin UI for managing products, orders, and users. Saves real weeks of work.
  - **DECISION UPDATE (2026-07-07):** the founder opted to build a **custom, branded back-office** inside the React app (routes under `/admin`, e.g. `/admin/dashboard`) instead of relying on the Django admin. Django admin remains available as a technical fallback, but the custom panel (staff-only, styled per design.md) is now the primary way to manage products/files/orders. This is more work than the original plan intended, chosen deliberately for brand consistency and UX control.
- Django 5.2 LTS has security support through April 2028 — as a solo maintainer, you're not re-patching auth every quarter.
- Celery + Redis is the boring, battle-tested 2026 pattern for async jobs (malware scan triggers now; video transcoding/watermarking later).
- You own the schema outright — no fighting a headless-commerce ORM's opinions about "products"/"orders" to bend them toward digital-file entitlements.
- Auth is built fresh with standard, well-documented packages (`djangorestframework-simplejwt` for JWT, `django-allauth` for Google OAuth, a custom email-OTP verification flow) — all well-trodden, independently documented patterns, no dependency on any other project's code.

**Rejected alternatives:**
- **Next.js full-stack** — viable, and the presigned-URL pattern is equally well-documented, but you'd hand-roll auth/admin/jobs from scratch, and Vercel's 2025 bandwidth-pricing restructure is actively dangerous for a download-heavy business (one documented case: a DDoS alone produced a $23k bill). Would only reconsider if deployed off Vercel entirely.
- **Medusa.js** — has a genuine built-in "Digital Products" recipe (token-gated download URLs) and a module system that a community has already used to bolt on multi-vendor support — the closest out-of-the-box fit for requirement (a). But it's a rougher, less mature platform for a solo bet: reported production crashes, thin plugin ecosystem (vs. building it yourself), community-only support.
- **Saleor / Vendure** — both explicitly built for physical/enterprise commerce; neither documents protected-digital-download support out of the box; Saleor's Cloud pricing ($300–795/mo) is prohibitive for a bootstrapped solo seller.

---

## 3. Payments & Tax: Razorpay (test mode for now), behind an internal `PaymentProvider` abstraction

**Decision:** Use **Razorpay** as the payment processor for v1 — in **Test Mode** while building/testing locally, switching to live keys only once you're ready to accept real money.

**Why the change from the original Paddle recommendation:** the earlier research picked Paddle because it's a Merchant of Record (handles global VAT/GST/sales-tax remittance for you). That's the right call *if* you're launching to real, paying, geographically-unknown customers on day one — but it also requires an onboarding/KYC process before you can even test a checkout flow, which is overhead you don't want right now. You've explicitly chosen to prioritize a simple, fast local/testing setup over global tax automation at this stage, which is a reasonable trade — Razorpay has a well-documented **test mode with instant test API keys**, no KYC required to start building, and is straightforward to integrate (Orders API/Checkout + webhook + payment-signature verification).

**What you give up (be aware of this, not blocking anything today):** Razorpay is **not** a Merchant of Record — it doesn't calculate, collect, or remit VAT/GST/sales tax on your behalf for international sales the way Paddle does. It does handle Indian GST invoicing natively, so it's a strong fit if your customers are India-based. If you later sell meaningfully to customers outside India and want the "we handle worldwide tax" guarantee, that's exactly what the abstraction below is for — you'd add Paddle or Stripe as a *second* adapter then, not rip anything out.

### The abstraction (this — not the gateway brand — is what protects the multi-seller pivot, and what makes swapping/adding gateways later cheap)

Build these from day one, even with a single gateway:
- An internal `PaymentProvider` interface in Django: `create_order(product, customer)`, `verify_payment(payment_id, order_id, signature)`, `handle_webhook(event)`, `get_entitlement(order_id)`, `refund(order_id)`. Razorpay is the first (and for now, only) adapter implementing it.
- `Order`/`Payment` tables store an internal `order_id` plus `provider` ("razorpay") + `provider_reference` as metadata. **No application logic anywhere branches on "is this Razorpay or something else"** outside the adapter module.
- Webhooks translate into an internal, provider-agnostic domain event (`PaymentSucceeded`) that the rest of the app consumes — idempotent, keyed by your own order id, and Razorpay's webhook signature is verified before anything is trusted.
- Model `Seller` as a first-class table now, with exactly one row (you). Every `Product` and payout obligation has a `seller_id` FK from day one.

**Future multi-seller path stays open two ways:** (1) **Razorpay Route** — Razorpay's own marketplace/split-settlement product — lets a single payment be split across multiple linked accounts, which is Razorpay's direct equivalent of Stripe Connect, so multi-seller payouts may not even require switching gateways. (2) If you later need global MoR-style tax handling for international sellers/buyers, add Paddle or Stripe as a second adapter behind the same `PaymentProvider` interface, used alongside Razorpay rather than replacing it. Either path is additive engineering, not a rewrite of checkout/entitlements/webhooks, because nothing outside the adapter module knows which gateway it's talking to.

---

## 4. File Storage & Secure Delivery: Postgres-backed storage for now, swap to object storage when scaling

**Storage: the database itself (Postgres `BinaryField`), not Cloudflare R2/S3** — for now. This drops the requirement for any external cloud storage account while you build and test, at the cost of not being the long-term-scalable answer (see the migration path below).

**How it stays swappable:** file bytes are read/written through a small custom Django `Storage` backend (Django's pluggable Storage API), not scattered raw DB queries across the codebase. A `File` row holds `content` (the bytes) plus metadata. Because every read/write goes through that one Storage abstraction, moving to R2/S3 later is a backend swap, not an application rewrite.

**Delivery flow:**
1. Buyer hits an authenticated `/download/<file_id>` route.
2. Backend checks: logged in → owns an `Entitlement` row for this product → not rate-limited.
3. Backend reads the bytes from Postgres via the Storage abstraction and streams them back directly (`FileResponse`, correct `Content-Disposition`/mimetype).
4. Backend logs the request (`DownloadLog`: user, file, IP, timestamp) for abuse review.

There's no presigned URL/expiry concept needed here at all: the file has no existence outside this authenticated view, so every single download request is already gated by the auth + entitlement check in real time — arguably a simpler security model than R2's "issue a temporary link" flow, at this scale.

**Limits:** Redis-backed rate limit (e.g. 20 downloads/day per user per product) plus a coarser per-IP limit, same as before — just gating the streaming endpoint directly instead of a link-generation step.

**Malware scanning: still included in v1** — a Celery task runs ClamAV against the stored bytes right after upload and flips `scan_status` before the file becomes purchasable. The mechanism changes (no S3 event trigger — instead a Celery task fired from the upload view/signal) but the requirement and value are unchanged.

**Honest trade-offs of this choice (why it's "for now," not the permanent answer):**
- Every download flows through your own app server's CPU and bandwidth — no offloading to a CDN/object store. Fine at testing/low-traffic scale; a real cost and latency problem once download volume grows.
- Large binary rows bloat Postgres: bigger disk usage, slower backups, and DB storage/compute pricing is higher per GB than object storage. A handful of test PDFs/zips is nothing; many GBs of video/zip catalog is a real problem.

**Migration path when you do scale (this is the "upgrade later" plan, not just a hope):**
1. Swap the custom Storage backend's config to point at Cloudflare R2 (or S3) instead of Postgres — this is the one class that changes.
2. Run a one-time management command that copies existing `File.content` bytes out of Postgres into the new object store and records the resulting object key.
3. Switch the download view from "stream bytes directly" to "check entitlement, then redirect to a short-lived presigned URL" (the R2 flow from the original research — 10-minute expiry, same rate limiting).
No changes to `Product`, `Order`, `Entitlement`, or any other model are needed — the storage swap is isolated to the `File` model's content field and the download view.

**Explicitly deferred to v2+** (unchanged — independent of storage backend):
- Per-user PDF/image watermarking — add only if actual piracy is observed on a specific product.
- Video DRM/tokenized streaming — don't build until video SKUs actually exist (and revisit the storage backend first, since large video files are the strongest reason to move off Postgres early).
- License-key device-locking for source code/templates — a simple API-validated license-key string is enough for v1.
- Geo/IP restriction, dedicated CDN in front of protected downloads.

**Multi-seller-ready from day one regardless of backend:** `File`/`Product` rows carry `seller_id` from day one, and the Storage abstraction's key/identifier scheme is namespaced as `sellers/{seller_id}/products/{product_id}/{file_id}` even while the actual bytes live in Postgres — so the eventual move to object storage doesn't need a renaming pass.

---

## 5. Database Schema (entity-level, Django models)

Designed so `seller_id` exists everywhere from day one — multi-seller becomes "insert new `Seller` rows," not a migration.

- **User** — buyers and (eventually) sellers share this table, differentiated by role. `id, email, password_hash, is_seller, created_at`. Registration, login, OTP verification, Google OAuth, password reset, and JWT issuance are built fresh in a new `accounts` app using standard packages (`djangorestframework-simplejwt`, `django-allauth`).
- **Seller** — first-class entity, exactly one row in v1 (the founder). `id, user_id → User, display_name, payout_provider_ref, kyc_status, created_at`. Every seller-scoped table FKs here, not to `User` directly.
- **Product** — `id, seller_id → Seller (defaults to the admin's row), title, description, price, currency, product_type (pdf/ebook/image/video/zip/template/source_code/design_asset/audio), status, created_at`.
- **File** — a product can have multiple assets (bundle, preview vs. full file). `id, product_id → Product, seller_id (denormalized for single-table auth checks), content (binary — the file bytes, stored via a pluggable Storage backend so this can move to R2/S3 later without a schema change), storage_key ("sellers/{seller_id}/products/{product_id}/{file_id}" — the namespaced identifier the Storage abstraction uses, even while bytes live in Postgres), filename, mimetype, size_bytes, checksum, scan_status (pending/clean/quarantined), created_at`.
- **Order** — the payment-gateway-facing record. `id, buyer_id → User, status, provider ("razorpay"), provider_reference, total_amount, currency, created_at`. Gateway-specific fields are isolated to `provider`/`provider_reference` only — adding a second gateway later is a new value in `provider`, not a schema change.
- **OrderItem** — `id, order_id → Order, product_id → Product, seller_id → Seller, unit_price`. Line-item granularity is what lets a future order split cleanly across multiple sellers' payouts without restructuring `Order`.
- **Payment** — `id, order_id → Order, provider, provider_payment_id, amount, status (succeeded/refunded/failed), raw_webhook_payload`. Separated from `Order` so refunds/retries/partial-capture don't distort the order record.
- **Entitlement** — grants a user access to a product; this is what the download endpoint actually checks. `id, user_id → User, product_id → Product, seller_id → Seller, order_item_id → OrderItem, granted_at, revoked_at (nullable)`. Decoupled from `Order` status lookups at request time — refund/chargeback logic just sets `revoked_at` in one place.
- **DownloadLog** — supports rate-limiting/abuse review. `id, entitlement_id → Entitlement, ip_address, issued_at, expires_at`.

**How multi-seller slots in without restructuring:** open seller signup/KYC to create new `Seller` rows → add a payout ledger keyed by `seller_id`/`OrderItem` → wire a Razorpay Route (or Stripe Connect) adapter behind the existing `PaymentProvider` interface. No existing table gains a foreign key it didn't already have; no existing query needs a filter it didn't already apply.

---

## 6. Competitive Differentiation

Researched Gumroad, Payhip, Sellfy, Podia, SendOwl, FastSpring, and Shopify+download-apps. Concrete, evidence-backed gaps to exploit:

1. **A published, unconditionally stable take-rate** — promoted to the primary differentiator now that v1 runs on Razorpay rather than a Merchant-of-Record gateway (see point 3). SendOwl users have been hit with $39→$599/mo repricing on a month's notice; Sellfy has a hard $200k/year revenue ceiling forcing plan changes. A written policy — flat rate, no revenue caps, no retroactive changes for existing sellers — directly answers a recurring documented complaint, and costs nothing but discipline to honor.
2. **A real branded, SEO-indexable storefront + a genuine unified purchase library from day one.** Gumroad/Sellfy are both criticized for cookie-cutter, non-brandable storefronts; Payhip's buyer library UX is reportedly weak. Since `Seller` is already a first-class entity in the schema, this is nearly free to build now and sets up multi-seller storefronts cleanly later.
3. **"Sell anywhere, we handle the tax" — a v2+ opportunity, not a v1 claim.** No budget-tier competitor offers low fees *and* full worldwide VAT/GST/sales-tax remittance together (Gumroad handles global tax but takes 10–30%; Payhip is cheap but only covers EU/UK tax). This was the original plan's differentiator when Paddle (a Merchant of Record) was the payment gateway. Razorpay doesn't offer this — it handles Indian GST but not global remittance — so don't market a worldwide-tax promise until/unless you add a MoR gateway as a second adapter for international customers. Revisit once there's real international demand.

---

## 7. Build Roadmap

1. **Setup** — Django + DRF project, React/Vite frontend scaffold, Postgres, Razorpay test-mode account/API keys, register `keepsell.com`. No cloud storage account needed at this stage.
2. **Auth & Admin** — build a fresh `accounts` app from scratch (registration, login, email-OTP verification, Google OAuth via `django-allauth`, password reset, JWT via `djangorestframework-simplejwt`) using only standard, publicly documented packages; stand up Django admin as the seller back-office for Products/Files/Orders.
3. **Catalog (admin-authored)** — `Product`/`File` models; upload flow saves file bytes into Postgres (`BinaryField`) through a custom Storage-API backend; Celery + ClamAV scan runs against the stored bytes → flips `scan_status` before the file is purchasable.
4. **Storefront (public)** — unauthenticated product listing/detail pages, search/filter; no account required to browse.
5. **Checkout & Payments** — `PaymentProvider` interface + Razorpay adapter (Orders API/Checkout + payment-signature verification); webhook handling → `Order`/`Payment`/`Entitlement` creation, idempotent via internal `PaymentSucceeded` event.
6. **Library & Secure Downloads** — authenticated "My Purchases" page; download endpoint streams file bytes straight from Postgres after an entitlement + rate-limit check; `DownloadLog` issuance logging.
7. **Hardening & Launch** — Resend for transactional email (order confirmation, download link, OTP, password reset); error monitoring (Sentry); deploy; DNS/CDN/SSL in front of the public storefront.
8. **v2+ (post-launch, only as needed):** migrate file storage from Postgres to Cloudflare R2/S3 once catalog size or download volume justifies it (see Section 4's migration path); PDF/image watermarking if piracy is observed; video hosting via Cloudflare Stream/Mux if video SKUs are added; license-key management UI for code/template products; seller-facing analytics; add Paddle/Stripe as a second `PaymentProvider` adapter if expanding to international customers who need MoR-style tax handling; multi-seller enablement (Seller signup/KYC, Razorpay Route or Stripe Connect adapter, payout ledger).

---

## Verification Plan

Since this is a from-scratch build, verification happens incrementally per milestone rather than against existing tests:
- **Auth:** register → verify OTP email → log in → Google OAuth → password reset, exercised end-to-end in the browser.
- **Admin upload → scan → publish:** upload a test file as admin, confirm the bytes land in Postgres via the Storage backend, confirm Celery/ClamAV marks it purchasable only after a clean scan, confirm a deliberately "infected" (EICAR test string) file is quarantined and alerts.
- **Checkout:** run a full purchase using Razorpay's test mode (test cards/UPI), confirm signature verification + webhook handling creates `Order`/`Payment`/`Entitlement` rows correctly, and that a failed/declined test payment does **not** create an entitlement.
- **Secure download:** confirm the download endpoint 403/404s for a user without an entitlement, confirm the rate limit kicks in after the configured daily threshold, and confirm there is no route that returns a file's bytes except through the authenticated, entitlement-checked view.
- **Multi-seller readiness check (no UI needed yet):** manually insert a second `Seller` row + a `Product` under it in a dev DB, and confirm existing queries (catalog, checkout, download authorization) require no code changes to handle it correctly — this is the concrete test that the "no rebuild later" requirement was actually met.
