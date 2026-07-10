# VELVAULT — Hosting Plan (plain-English)

> How we take the site that currently runs on your computer and put it on the real
> internet, at a real web address, so anyone can visit and buy. Written so you don't
> need to code. It also says clearly **what I (Claude Code) do for you** versus the
> few things **only you can do** (create accounts, click "Deploy", enter payment/keys,
> buy a domain).
>
> Companion to [DEPLOY.md](../DEPLOY.md) (the click-by-click version) and
> [render.yaml](../render.yaml) (the recipe the host reads automatically).
> Last updated: 2026-07-09.

---

## 1. What "hosting" actually means here

The site is really **five small programs that run together**. A host runs them for you:

| # | Part | What it does | Where it will live |
|---|------|--------------|--------------------|
| 1 | **Backend** | The engine — logins, orders, downloads | Render (web service) |
| 2 | **Database** | Stores products, users, orders, files | Render (managed PostgreSQL) |
| 3 | **Redis** | A tiny helper the virus-scanner needs | Render (managed Redis) |
| 4 | **Worker** | Runs the virus scan in the background | Render (background worker) |
| 5 | **Frontend** | The pages people see and click | Render static site (or Vercel) |

The good news: **the code is already fully built and tested** (all 63 backend tests pass,
site works end-to-end locally). Nothing needs to be *written* — this is purely a *moving-in* job.

---

## 2. The honest truth about "fully done by Claude Code"

I can do the **entire technical side** — and I've already started (see Section 4). But three
kinds of steps **legally and practically require you**, because they need your identity,
your money, or a login only you should hold:

- **Creating accounts** (GitHub, Render) — they need your email + password.
- **Anything involving money** — entering a card, buying a domain, switching Razorpay to *live* keys.
- **Clicking the final "Deploy" button** and pasting your private keys into the host's form.

So the realistic split is: **I prepare everything and hand you a short, click-by-click
list; you click ~10 buttons.** If you later give me access to the host's command-line tool
with your login, I can automate even more — but we don't need that to launch.

---

## 3. The one thing that needs a real decision: the virus scanner (ClamAV)

Four of the five parts drop onto Render with one click. The **virus scanner** is the only
tricky piece: Render has no ready-made ClamAV. Until a scanner is reachable, uploaded files
stay **"pending" and hidden from buyers** — which is the *safe* default (never the reverse),
but it means you couldn't publish new products.

Three ways to handle it, cheapest/simplest first:

- **Option A — Launch without the background scanner (recommended to start).** The 10 products
  you already have are already scanned clean. The code already scans small files *instantly at
  upload time* when a scanner is present, and safely leaves them "pending" when it isn't. We
  launch, sell the current catalogue, and add the scanner when you want to upload lots of new files.
- **Option B — Run ClamAV as a small private service on Render** (a separate always-on container,
  ~$7/mo). Fully automatic scanning. I write the config; you click create.
- **Option C — Swap to a scan-on-demand API** (a small code change I can make later) so there's
  no always-on scanner to pay for.

**My recommendation: launch with Option A, revisit later.** You get online now for near-zero cost.

---

## 4. What I've already done (no action needed from you)

- ✅ **Plugged a security hole before it could bite.** Your private keys (Razorpay, Gmail
  password, Google sign-in) live in `backend/.env`, and the old ignore-list didn't hide it —
  pushing to GitHub would have **leaked all your keys publicly**. I rewrote `.gitignore` so
  `.env`, `DEV-EMAILS.txt`, and the giant `venv` folder are never uploaded. (The safe
  `.env.example` *templates* are still included, as they should be.)
- ✅ Confirmed the deploy recipe (`render.yaml`), the backend run-file (`Procfile`), the
  container file (`Dockerfile`), and the health-check (`/api/health/`) are all present and correct.
- ✅ Confirmed the frontend build is clean and the whole app passes its tests.

### Two small things I'll tidy before we push (I'll ask first — they're quick):
- **Name mismatch:** the deploy recipe says `velvault-*`, the local database file says
  `keepsell`. Harmless (internal names), but I'll make them consistent so nothing is confusing later.
- **A `.gitignore` for the `backend/` folder** as a second layer of protection for `.env`.

---

## 5. The step-by-step launch (who does what)

**Legend:** 🤖 = I do it · 👤 = you do it (I guide you click-by-click) · 🤝 = we do it together

### Step 1 — Put the code on GitHub (the host reads it from there)
- 🤖 I get the project into a clean, safe state to publish (secrets excluded, first commit ready).
- 👤 Create a free **GitHub** account (if you don't have one) and a new empty repository.
- 🤝 I give you the exact 3 commands to upload it (or I run them once you paste the repo address).

### Step 2 — Deploy the backend + database + Redis + worker (Render, one shot)
- 👤 Create a free **Render** account, click **New → Blueprint**, pick your GitHub repo.
- 🤖 Render reads `render.yaml` and creates all four parts automatically and wires their
  addresses together — no copy-pasting URLs.
- 👤 Render will prompt you for the private keys (the "sync: false" ones). I hand you the
  exact values to paste: a fresh `SECRET_KEY` (I generate it), your Google ID, your Gmail
  address + app password, your Razorpay **test** keys. Paste and go.

### Step 3 — Deploy the frontend (the visible website)
- 🤖 It's already in the same recipe as a static site — it deploys with the rest. (If you'd
  rather use **Vercel** for the frontend, I'll give you that 3-click path instead; either works.)
- 🤖/🤝 One setting tells the pages where the backend lives — it's auto-filled by the recipe.

### Step 4 — First-run checks (I drive these against the live site)
- 🤖 Hit the live health-check, confirm the database connected, load the storefront.
- 🤝 Do one real test signup (you'll get the code by email) and one test purchase end-to-end.

### Step 5 — Your live catalogue
- The live site starts with an **empty database** (your local products stay safe on your
  computer). Two choices: 🤖 I write a one-time script to copy your 10 products up, **or**
  👤 you re-add them through the admin panel (nice way to learn it). Your call.

### Step 6 — (Optional, anytime) Custom domain + go-live-for-real
- 👤 Buy a name (e.g. `velvault.com`) from Namecheap/Cloudflare (~$10/yr). 🤖 I give you the
  two DNS settings to paste and update the site's config.
- 👤 When you're ready to take **real** money: switch Razorpay from test keys to **live** keys.

---

## 6. What it costs

- **To launch and test: effectively $0** — Render's free tier and a free `*.onrender.com`
  address cover everything above (Option A scanner). Free web services "sleep" when idle and
  take ~30s to wake — fine for testing, not for real customers.
- **For real customers: ~$7–21/month** — upgrade the backend and database off free tier so
  the site never sleeps and data is safe. Add ~$7/mo more if/when you want the always-on virus
  scanner (Option B).
- **Domain:** ~$10–15/year, optional.
- Razorpay takes a per-sale percentage only when you actually sell — no monthly fee.

---

## 7. Go-live checklist (from DEPLOY.md, kept here for one glance)

- [ ] Secrets are **not** on GitHub (already handled by the new ignore-list).
- [ ] `DEBUG` is off in production (the code forces the security locks on automatically).
- [ ] Real email works (a test signup delivers a code to a real inbox).
- [ ] A test purchase works start-to-finish (buy → "My purchases" → download).
- [ ] Sentry crash-alerts on (paste one `SENTRY_DSN`) — optional but nice.
- [ ] Decide scanner: launch without (Option A) or add ClamAV (Option B).
- [ ] Only when ready for real money: Razorpay **live** keys.

---

## 8. Decisions made (2026-07-09) & what's now done

**Your choices:** GitHub ✅ (you have it) · **Backend → Render, Frontend → Vercel** ·
Scanner → **add later** · Catalogue → **I copy your 10 products up**.

**Prep I've completed (all committed, nothing pushed yet):**
- ✅ Turned the project into a git repository, first commit on `main` — **164 files, verified
  no secrets / no `venv` / no `node_modules` included**.
- ✅ Rewrote `render.yaml` to your setup: **backend + database only**; Redis/worker left as a
  commented "add later" block; background tasks run in-process so **no Redis needed to launch**.
- ✅ Added `vercel.json` (Vite build + deep-link routing) for the website.
- ✅ Hardened ignore rules + line-endings; confirmed the website still **builds clean**.

## 9. Your next clicks (I guide each one)

1. **Push to GitHub.** Make a new **empty** repo on GitHub (no README). Tell me its address
   (e.g. `https://github.com/you/velvault.git`) and I'll run the 2 commands to upload it — or
   paste them yourself; I'll hand them over.
2. **Render → New → Blueprint → pick the repo.** It reads `render.yaml` and creates the
   backend + database. Render will prompt for the private keys — I'll give you each value
   (a fresh `SECRET_KEY` is generated automatically; you paste Google ID, Gmail address + app
   password, Razorpay **test** keys). Leave `FRONTEND_HOST` blank for now.
3. **Vercel → New Project → same repo.** Add one setting `VITE_API_URL` = your Render backend
   address (I'll give it to you). Deploy → you get a `something.vercel.app` address.
4. **Link them:** back on Render, set `FRONTEND_HOST` to your Vercel address → it redeploys.
5. **I verify** the live site (health, storefront, a test signup + purchase) and then **copy
   your 10 products up** into the live database.
6. **(Optional, later)** custom domain, and Razorpay **live** keys when you want real money.
