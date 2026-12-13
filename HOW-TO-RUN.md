# How to run KeepSell on your computer

The site has a few parts that run at the same time:

1. **Database + Redis + virus scanner** — storage, a background-job helper, and ClamAV (all in Docker).
2. **Backend** — the engine that handles logins, payments, downloads.
3. **Worker** — runs background jobs like the virus scan on uploaded files.
4. **Website** — the pages you see and click.

`start-dev.bat` opens all of these for you. The virus scanner (ClamAV) may take a few minutes to be ready the first time — until it is, newly uploaded files stay "pending" a little longer.

If the backend isn't running, the website shows **"Couldn't reach the server"** when you try to sign up or log in. That just means the engine is switched off — not a broken feature.

## The easy way (recommended)

1. Make sure the **Docker Desktop** app is open (wait until it says "running").
2. Double-click **`start-dev.bat`**.
   - It starts the Docker services, then opens three windows: **Backend**, **Worker**, and **Website**.
   - Keep all three windows open while you use the site.
3. Open your browser to **http://localhost:5173**
4. Your admin panel: **http://localhost:5173/admin/dashboard**

## To stop

- Close the **Backend**, **Worker** and **Website** windows.
- Double-click **`stop-dev.bat`** to stop the Docker services (your data is kept safe).

## Run manually on macOS or Linux

1. Start PostgreSQL 16. With Docker, run `docker compose up -d --wait db` from the project root. With a local PostgreSQL installation, create a database and a login role that owns it.
2. Create `backend/.env` using `backend/.env.example`. Set `DATABASE_URL` to your PostgreSQL connection string and `SECRET_KEY` to a generated secret. The template database URL matches the Docker database. Set `SCAN_FILES_ON_UPLOAD=False` when running without ClamAV. Uploaded files will stay pending in that setup.
3. From `backend`, run `python3.12 -m venv venv`, `venv/bin/python -m pip install -r requirements.txt`, and `venv/bin/python manage.py migrate`. Run `venv/bin/python manage.py runserver 127.0.0.1:8000` to start Django.
4. In another terminal at the project root, run `npm ci` and `npm run dev`. The frontend uses `http://127.0.0.1:8000` by default. To change it, set `VITE_API_URL` in `.env.local` and restart Vite.
5. Open `http://localhost:5173` and confirm `http://127.0.0.1:8000/api/health/` reports a connected database. To run the backend tests, run `venv/bin/python manage.py test` from `backend` with a local database role that has permission to create a temporary test database.

## Test the payment choices

- For a paid test product, set a positive INR price and a positive USD price. Checkout displays both totals and requires the selected gateway's credentials. A paid item without a USD price prevents PayPal checkout for that cart. Free products are added to the library when the customer selects **Collect free downloads**.
- For Razorpay, enter `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` from your test-mode account in `backend/.env`.
- For PayPal, set `PAYPAL_MODE=sandbox` and enter `PAYPAL_CLIENT_ID` and `PAYPAL_CLIENT_SECRET` from the same sandbox REST app in `backend/.env`. Restart Django after editing these settings. Test PayPal with a sandbox buyer account.
- To test completion webhooks, register the public HTTPS backend URL `/api/webhooks/paypal/` for `PAYMENT.CAPTURE.COMPLETED` and set `PAYPAL_WEBHOOK_ID` to the ID PayPal provides. The ordinary browser capture flow works on localhost using sandbox credentials.

## Where do I find my verification code?

While building, codes are **not** emailed yet — they're saved on your computer. Two easy ways to see them:

- **Easiest:** double-click **`show-codes.bat`**. It lists every code (newest at the bottom). Use the newest one for your email.
- Or look in the **Backend** window for a line like `Your ... code is: 123456`.

Codes expire **10 minutes** after they're sent. If yours expired, click **"Resend code"** on the verify screen and check `show-codes.bat` again.

Real email delivery (so codes arrive in a real inbox) is set up in a later phase.

## Notes

- **"Sign in with Google":** this button is intentionally off until free Google sign-in keys are added — see the note in the status document. Normal email sign-up/login works fully without it.
