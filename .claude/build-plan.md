# KeepSell — Step-by-Step Build Plan

> This is the detailed, plain-language recipe for building the project, broken into phases.
> The big-picture plan and all the "why" decisions live in [plan.md](./plan.md) — that's the source of truth. This file is just the ordered to-do list we work through.
> Live progress (what's done vs not) is tracked in [plan-status.md](./plan-status.md).

## How we work through this

- Before starting each phase, I'll give you a short plain-language overview and wait for your "yes."
- I'll report after each individual step, not just at the end of a phase.
- Nothing gets marked "done" until I've actually run a test/check and confirmed it works.
- After progress, I update [plan-status.md](./plan-status.md).
- Anything visual follows [design.md](./design.md).

---

## What already exists

The website's front (what visitors see) is already built as a design demo: a Home page and a Products page, with sample/fake products. It looks finished but isn't yet connected to a real system — there are no real accounts, no real products, and no real payments behind it. The whole point of the phases below is to build that real system and connect it up.

---

## Phase 0 — Groundwork (the toolbox and foundation)

**Goal:** Get the "engine room" of the project set up so there's something real to build on.

**What I'll do:**
1. Start up the database (PostgreSQL) using Docker, so we don't have to install it by hand.
2. Create the backend project — the behind-the-scenes engine that will handle accounts, products, payments, and downloads. (Built with Django, a well-known, stable tool.)
3. Connect the backend to the database.
4. Make sure the existing website (frontend) and the new backend can talk to each other.

**How we'll know it works (the test):** Both the website and the backend start up without errors, the backend successfully connects to the database, and I can load a simple test page from the backend in the browser.

---

## Phase 1 — Accounts & your control panel

**Goal:** Let people create accounts and log in, and give you a private control panel to run the store.

**What I'll do:**
1. Rebuild the empty database so accounts log in by **email** (no real data exists yet, so nothing is lost).
2. Build sign-up, log-in, and log-out.
3. Add email verification (a short code to confirm the email is real).
4. Add "forgot password" / password reset.
5. Add "Sign in with Google" — built and **ready to switch on** once the owner provides free Google sign-in keys.
6. Set up your admin control panel — your private back-office to manage users (and later products/orders). (This comes built-in, so no extra design work.)

**Two dependencies (don't block building):**
- Real email sending is wired up in Phase 6. Until then, verification/reset codes appear in the developer log on this computer (not a real inbox) — enough to fully test the flow.
- "Sign in with Google" needs free sign-in keys from a Google account (owner task). Built ready; inert until the keys are added.

**Out of scope for this phase (comes right after):** the visual login/sign-up pages on the public website (styled to match design.md). This phase is the working accounts system + the admin panel.

**How we'll know it works (the test):** register a new account → see the verification code in the log → verify → log in and get a valid pass → view "my account" info → request a password reset → see the reset code in the log → set a new password → log in with it → open the admin control panel in the browser. The Google mechanism is present and correctly configured (switches on when keys are added).

---

## Phase 2 — Adding products & files (with a safety scan)

**Goal:** Let you (as the owner) add products and upload the actual files people will buy, with a virus check before anything goes live.

**What I'll do:**
1. Create the "product" and "file" records so products can hold one or more downloadable files.
2. Build the upload flow in your control panel.
3. Add an automatic virus/malware scan that runs on each uploaded file; a file only becomes buyable after it passes.
4. Start up the background helper (Redis) via Docker to run these scans quietly in the background.

**How we'll know it works (the test):** I upload a normal test file and confirm it gets scanned and marked safe/buyable. I also upload a deliberately "fake-infected" test file and confirm it gets blocked and flagged.

---

## Phase 3 — The public shop (real products)

**Goal:** Replace the fake sample products with real ones from the system, so the shop shows actual items.

**What I'll do:**
1. Connect the existing Home and Products pages to the real product data from the backend.
2. Build a product detail page (following the design rules in design.md).
3. Keep browsing open to everyone — no login needed just to look around.

**How we'll know it works (the test):** A product I add in the control panel shows up correctly on the public website, and I can browse and open its detail page without logging in.

---

## Phase 4 — Checkout & payments

**Goal:** Let a logged-in customer actually buy something.

**What I'll do:**
1. Add the payment system using Razorpay in **test mode** (fake money, for safe testing — no real charges yet).
2. Build it behind a "swappable" layer so we can add or change payment providers later without rebuilding.
3. When a payment succeeds, automatically record the order and give the buyer access to their files.

**How we'll know it works (the test):** A test purchase with a test card creates the order and grants access. A failed/declined test payment grants no access. Payments are confirmed as genuine before access is given.

---

## Phase 5 — Your library & secure downloads

**Goal:** Let buyers download what they paid for — and stop anyone else from grabbing files.

**What I'll do:**
1. Build a "My Purchases" page where a buyer sees everything they own.
2. Build a secure download that checks, every single time, that the person actually bought the file before it's handed over.
3. Add sensible download limits to prevent abuse.

**How we'll know it works (the test):** A buyer can download their own file; someone who didn't buy it is blocked; and after the daily limit is hit, further downloads are stopped. There's no "back door" link that hands out a file without the ownership check.

---

## Phase 6 — Polish, emails & getting ready to launch

**Goal:** Add the finishing touches that make it feel professional and ready for real customers.

**What I'll do:**
1. Send automatic emails: order confirmations, download links, verification codes, password resets.
2. Add error monitoring so we're alerted if something breaks.
3. Prepare it to go live (put it on the internet with a secure address).

**How we'll know it works (the test):** A full run-through from a fresh account → browse → buy → download → receive emails, all working on the live setup.

---

## Later (only when needed — see plan.md Section 7, item 8)

These are deliberately left for after launch: moving file storage to cloud storage as the catalog grows, watermarking, video hosting, license-key management, seller analytics, adding a second payment provider for international tax handling, and opening the store to other sellers. The whole system is being built so these are add-ons, not rebuilds.
