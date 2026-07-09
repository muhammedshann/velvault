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

## Where do I find my verification code?

While building, codes are **not** emailed yet — they're saved on your computer. Two easy ways to see them:

- **Easiest:** double-click **`show-codes.bat`**. It lists every code (newest at the bottom). Use the newest one for your email.
- Or look in the **Backend** window for a line like `Your ... code is: 123456`.

Codes expire **10 minutes** after they're sent. If yours expired, click **"Resend code"** on the verify screen and check `show-codes.bat` again.

Real email delivery (so codes arrive in a real inbox) is set up in a later phase.

## Notes

- **"Sign in with Google":** this button is intentionally off until free Google sign-in keys are added — see the note in the status document. Normal email sign-up/login works fully without it.
