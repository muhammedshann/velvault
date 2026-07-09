# Putting KeepSell Online — Plain-English Guide

Right now the site runs on your computer. This guide explains how to move it onto
the internet so anyone can visit it at a real web address. You do **not** need to
write any code — you'll be filling in forms on a hosting website and copying values.

Take it slowly. Nothing here is urgent, and none of it touches your live data.

---

## The pieces that need to run online

Think of KeepSell as five parts. A host runs them for you:

1. **The backend** — the engine (orders, accounts, downloads). Runs with `gunicorn`.
2. **The database** — where products, users, and orders are stored (PostgreSQL).
3. **A memory helper (Redis)** — a small helper the virus scanner uses.
4. **The virus scanner** — a background worker + ClamAV that checks uploaded files.
   Until a file is scanned clean, it stays hidden from buyers, so this needs to run.
5. **The frontend** — the actual pages people see (the React site).

---

## Easiest recommended setup

- **Backend + database + Redis + worker:** [Render.com](https://render.com) — it can run
  all four in one place and has managed PostgreSQL and Redis. (Railway.app works too.)
- **Frontend:** [Vercel.com](https://vercel.com) or [Netlify.com](https://netlify.com) —
  free and made for React sites like this one.
- **Web address (domain):** buy a name (e.g. from Namecheap or Cloudflare) — optional at
  first; the hosts give you a free `something.onrender.com` / `something.vercel.app` to start.

Everything in the code is already prepared for this: a `Procfile` and `Dockerfile` in
`backend/`, a production-ready settings file, and `gunicorn` + `whitenoise` installed.

---

## Step 1 — Put the backend online (Render)

1. Push this project to a **GitHub** account (a free code-storage website). If you're not
   sure how, ask me and I'll walk you through it.
2. On Render, create a **PostgreSQL** database → copy its connection string.
3. On Render, create a **Redis** instance → copy its connection string.
4. On Render, create a **Web Service** pointing at your GitHub project, root folder
   `backend`. Render reads the `Procfile` automatically.
5. In the Web Service **Environment** settings, add these values (see the list below).
6. Add a second service — a **Background Worker** — same project, start command
   `celery -A config worker --loglevel=info`. This is the virus scanner.
   *(ClamAV itself is the one fiddly bit — ask me and I'll set up the scanner container
   or an alternative when you reach this step.)*

### Backend settings to fill in on the host

| Setting | What to put |
|---|---|
| `SECRET_KEY` | a long random string (I can generate one) |
| `DEBUG` | `False` |
| `ALLOWED_HOSTS` | your backend address, e.g. `keepsell-api.onrender.com` |
| `DATABASE_URL` | the PostgreSQL string from step 2 |
| `CELERY_BROKER_URL` / `CELERY_RESULT_BACKEND` | the Redis string from step 3 |
| `CORS_ALLOWED_ORIGINS` | your frontend address, e.g. `https://keepsell.vercel.app` |
| `CSRF_TRUSTED_ORIGINS` | same as above |
| `EMAIL_HOST_USER` / `EMAIL_HOST_PASSWORD` | your Gmail address + app password (already in use locally) |
| `GOOGLE_CLIENT_ID` | your Google sign-in ID (already in use locally) |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | your Razorpay keys (switch to **live** keys only when you're ready to take real money) |
| `RAZORPAY_WEBHOOK_SECRET` | set this up in the Razorpay dashboard for reliable payment confirmation |
| `SENTRY_DSN` | optional — from a free sentry.io project, for crash alerts |

---

## Step 2 — Put the frontend online (Vercel)

1. On Vercel, import the same GitHub project.
2. Set the build to use the project root (Vite is auto-detected).
3. Add one setting so the pages know where the backend lives:
   `VITE_API_URL = https://your-backend-address.onrender.com`
   (the value `VITE_API_BASE` also works — the site accepts either name.)
4. Deploy. Vercel gives you a live address.

Then come back to the backend's `CORS_ALLOWED_ORIGINS` / `CSRF_TRUSTED_ORIGINS` and make
sure your real frontend address is listed.

---

## Step 3 — Go-live checklist

- [ ] `DEBUG` is `False` on the backend (already enforced — security locks on automatically).
- [ ] Real Gmail sending works (test a signup — you should get the code by email).
- [ ] A test purchase works end to end (buy → appears in “My purchases” → download works).
- [ ] Switch Razorpay from **test** keys to **live** keys (only when you're ready for real money).
- [ ] Turn on Sentry (paste `SENTRY_DSN`) so you get an email if anything breaks.
- [ ] The virus-scan worker is running (upload a file → it turns “clean” in admin).

---

## Error monitoring (Sentry) — 5-minute setup, do this anytime

1. Make a free account at [sentry.io](https://sentry.io) and create a **Django** project.
2. It shows you a **DSN** — a long web address. Copy it.
3. Paste it as `SENTRY_DSN` in the backend settings (or in `backend/.env` for local testing).
4. That's it — if the site ever crashes, Sentry emails you the details. Leave it blank to keep it off.

---

**When you're ready to actually do this, tell me which step you're on and I'll walk you
through it click by click — including the tricky virus-scanner part.**
