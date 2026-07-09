import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useCart } from "../context/CartContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { checkoutApi } from "../lib/api.js";
import { formatMoney } from "../lib/products.js";

const RAZORPAY_SRC = "https://checkout.razorpay.com/v1/checkout.js";

function loadRazorpay() {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const existing = document.querySelector(`script[src="${RAZORPAY_SRC}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", reject);
      return;
    }
    const s = document.createElement("script");
    s.src = RAZORPAY_SRC;
    s.onload = () => resolve();
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

export default function Checkout() {
  const { items, total, clear } = useCart();
  const { user, isAuthenticated, loading, refreshOwnership } = useAuth();
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(null);
  const [cfg, setCfg] = useState(null);

  useEffect(() => {
    checkoutApi
      .config()
      .then(setCfg)
      .catch(() => setCfg({ razorpay_enabled: false }));
  }, []);

  if (loading) {
    return (
      <div className="grid min-h-svh place-items-center pt-14">
        <p className="font-mono text-[11px] uppercase tracking-widest text-ink/40">Loading…</p>
      </div>
    );
  }
  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ notice: "Please log in to check out.", redirectTo: "/checkout" }}
      />
    );
  }

  if (done) return <SuccessView order={done} />;

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 pb-16 pt-24 text-center sm:px-6">
        <p className="font-display text-2xl font-bold">Your cart is empty.</p>
        <Link
          to="/products"
          className="btn-gradient mt-6 inline-block rounded-full px-6 py-3 font-mono text-[11px] font-bold uppercase tracking-widest text-white"
        >
          Browse files
        </Link>
      </div>
    );
  }

  const currency = items[0]?.currency;

  const finish = (order) => {
    clear();
    setDone(order);
    refreshOwnership(); // newly bought items now show as "Owned" everywhere
  };

  const payWithRazorpay = (created) =>
    new Promise((resolve, reject) => {
      loadRazorpay()
        .then(() => {
          const rzp = new window.Razorpay({
            key: created.key_id,
            order_id: created.provider_order_id,
            amount: created.amount,
            currency: created.currency,
            name: "VELVAULT",
            description: `Order #${created.order_id}`,
            prefill: { email: user?.email || "" },
            theme: { color: "#2424e8" },
            handler: async (resp) => {
              try {
                const order = await checkoutApi.confirmOrder(created.order_id, {
                  razorpay_payment_id: resp.razorpay_payment_id,
                  razorpay_order_id: resp.razorpay_order_id,
                  razorpay_signature: resp.razorpay_signature,
                });
                finish(order);
                resolve();
              } catch (e) {
                setError(e.message);
                setProcessing(false);
                reject(e);
              }
            },
            modal: {
              ondismiss: () => {
                setProcessing(false);
                resolve();
              },
            },
          });
          rzp.on("payment.failed", (r) => {
            setError(`Payment failed${r.error?.description ? `: ${r.error.description}` : "."}`);
            setProcessing(false);
          });
          rzp.open();
        })
        .catch(() => {
          setError("Couldn't open the payment window. Check your connection and try again.");
          setProcessing(false);
          reject();
        });
    });

  const pay = async () => {
    setError("");
    setProcessing(true);
    try {
      const created = await checkoutApi.createOrder(items.map((i) => i.id));
      if (created.provider === "razorpay" && !created.is_free) {
        await payWithRazorpay(created); // stays "processing" until paid or dismissed
      } else {
        const order = await checkoutApi.confirmOrder(created.order_id, {}); // mock / free
        finish(order);
        setProcessing(false);
      }
    } catch (e) {
      setError(e.message);
      setProcessing(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 pb-16 pt-24 sm:px-6">
      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-cobalt">
        Checkout
      </p>
      <h1 className="display-tight mt-3 text-[clamp(2.4rem,6vw,4rem)] uppercase">Review &amp; pay.</h1>

      <div className="mt-8 overflow-hidden rounded-2xl bg-white shadow-desk">
        {items.map((p) => (
          <div
            key={p.id}
            className="flex items-center gap-3 border-b border-ink/5 px-5 py-4 last:border-b-0"
          >
            <div
              className="h-12 w-14 shrink-0 rounded-lg shadow-soft"
              style={{ background: p.color || p.gradient }}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{p.name}</p>
              <p className="font-mono text-[10px] uppercase text-ink/50">
                {p.format} · {p.size}
              </p>
            </div>
            <span className="font-mono text-sm font-bold">{formatMoney(p.price, p.currency)}</span>
          </div>
        ))}
        <div className="flex items-center justify-between px-5 py-4 font-mono text-xs uppercase tracking-widest">
          <span className="text-ink/60">Total</span>
          <span className="text-base font-bold">{formatMoney(total, currency)}</span>
        </div>
      </div>

      {error && (
        <p className="mt-4 rounded-xl bg-coral/10 px-4 py-2.5 text-[13px] text-coral">{error}</p>
      )}

      <div className="mt-6 rounded-2xl bg-cobalt/5 p-5">
        <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-cobalt">
          {cfg?.razorpay_enabled ? "Secure checkout · Razorpay (test mode)" : "Test checkout"}
        </p>
        <p className="mt-1 text-sm text-ink/60">
          {cfg?.razorpay_enabled
            ? "You'll pay through Razorpay in TEST mode — use a Razorpay test card. No real money is charged."
            : "Real card / UPI payments switch on once Razorpay keys are added. For now this completes the purchase in test mode — no money changes hands."}
        </p>
      </div>

      <button
        type="button"
        onClick={pay}
        disabled={processing}
        className="btn-gradient mt-6 w-full rounded-full py-4 font-mono text-xs font-bold uppercase tracking-widest text-white disabled:opacity-60"
      >
        {processing ? "Processing…" : `Complete purchase — ${formatMoney(total, currency)}`}
      </button>
      <p className="mt-3 text-center font-mono text-[10px] uppercase tracking-widest text-ink/40">
        Instant access after payment
      </p>
    </div>
  );
}

function SuccessView({ order }) {
  const count = order.items.length;
  return (
    <div className="mx-auto max-w-2xl px-4 pb-16 pt-24 sm:px-6">
      <div className="overflow-hidden rounded-2xl bg-white shadow-desk">
        <div className="flex items-center gap-1.5 border-b border-ink/5 px-3 py-2.5">
          <span className="flex gap-1" aria-hidden="true">
            <i className="h-2 w-2 rounded-full bg-coral" />
            <i className="h-2 w-2 rounded-full bg-[#ffc24a]" />
            <i className="h-2 w-2 rounded-full bg-mint" />
          </span>
          <span className="font-mono text-[10px] text-ink/40">order-{order.id}.txt</span>
        </div>
        <div className="p-8 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-mint/50 text-2xl">
            ✓
          </span>
          <p className="mt-4 font-display text-2xl font-bold">You own it.</p>
          <p className="mt-2 text-sm text-ink/60">
            Order #{order.id} is complete. Your {count} item{count === 1 ? "" : "s"}{" "}
            {count === 1 ? "is" : "are"} now in your library.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/account"
              className="btn-gradient rounded-full px-6 py-3 font-mono text-[11px] font-bold uppercase tracking-widest text-white"
            >
              Go to my purchases →
            </Link>
            <Link
              to="/products"
              className="glass rounded-full px-6 py-3 font-mono text-[11px] font-bold uppercase tracking-widest text-ink/60 transition-colors hover:text-cobalt"
            >
              Keep browsing
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
