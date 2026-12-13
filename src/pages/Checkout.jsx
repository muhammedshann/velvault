import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext.jsx";
import { useStorefrontCurrency } from "../context/StorefrontCurrencyContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { API_BASE, checkoutApi } from "../lib/api.js";
import { formatMoney } from "../lib/products.js";
import PayPalCheckoutButton from "../components/PayPalCheckoutButton.jsx";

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
  const { state } = useLocation();
  const navigate = useNavigate();
  const directProduct = state?.directProduct;
  const cart = useCart();
  const items = directProduct ? [directProduct] : cart.items;
  const total = directProduct ? directProduct.price : cart.total;
  const [email, setEmail] = useState("");
  const [emailValid, setEmailValid] = useState(false);
  const displayCurrency = useStorefrontCurrency();
  const { user, isAuthenticated, loading, refreshOwnership } = useAuth();
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const done = state?.completedOrder;
  const [cfg, setCfg] = useState(null);
  const [method, setMethod] = useState(null);
  const paypalOrder = useRef(null);
  const [pendingPayPal, setPendingPayPal] = useState(null);
  const free = items.every((item) => item.price === 0);

  useEffect(() => {
    if (free) return;
    checkoutApi
      .config()
      .then(setCfg)
      .catch(() => {
        setCfg({});
        setError("Couldn't load payment methods. Refresh the page to try again.");
      });
  }, [free]);

  if (loading) {
    return (
      <div className="grid min-h-svh place-items-center pt-14">
        <p className="font-mono text-[11px] uppercase tracking-widest text-ink/40">Loading…</p>
      </div>
    );
  }
  if (done) return <SuccessView order={done} guest={state.guest} />;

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
  const sameCurrency = items.every((item) => item.currency === currency);
  const hasUsdPrices = items.every((item) => item.price === 0 || item.usdPrice > 0);
  const paypalTotal = hasUsdPrices
    ? items.reduce((cents, item) => cents + Math.round((item.usdPrice || 0) * 100), 0) / 100
    : null;
  const options = [
    { id: "razorpay", name: "Razorpay", logo: "/payment/razorpay.svg", currency, total, available: cfg?.razorpay_enabled && sameCurrency,
      note: cfg?.razorpay_test ? "Test mode" : undefined },
    { id: "paypal", name: "PayPal", logo: "/payment/paypal.png", currency: "USD", total: paypalTotal, available: cfg?.paypal_enabled && hasUsdPrices,
      note: !hasUsdPrices ? "USD pricing is unavailable for some items" : cfg?.paypal_test ? "Sandbox mode" : undefined },
  ];
  const selected = options.find((option) => option.id === method && option.available)
    || options.find((option) => option.available && option.currency === displayCurrency)
    || options.find((option) => option.available);
  const checkoutCurrency = !free && selected ? selected.currency : currency;
  const checkoutTotal = !free && selected ? selected.total : total;

  const finish = (order) => {
    if (directProduct) cart.remove(directProduct.id);
    else cart.clear();
    navigate("/checkout", { replace: true, state: { completedOrder: order, guest: !isAuthenticated } });
    if (isAuthenticated) refreshOwnership(); // newly bought items now show as "Owned" everywhere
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
            prefill: { email: user?.email || email.trim() },
            theme: { color: "#2424e8" },
            handler: async (resp) => {
              try {
                const order = await checkoutApi.confirmOrder(created.order_id, {
                  guest_token: created.guest_token,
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
      const created = await checkoutApi.createOrder(
        items.map((i) => i.id), free ? "free" : selected.id, checkoutTotal.toFixed(2), email.trim(),
      );
      if (created.is_free) {
        finish(created.order);
        setProcessing(false);
      } else if (created.provider === "razorpay") {
        await payWithRazorpay(created); // stays "processing" until paid or dismissed
      } else {
        throw new Error("Select an available payment method.");
      }
    } catch (e) {
      setError(e.message);
      setProcessing(false);
    }
  };

  const createPayPalOrder = async () => {
    setError("");
    setProcessing(true);
    paypalOrder.current = await checkoutApi.createOrder(
      items.map((i) => i.id), "paypal", paypalTotal.toFixed(2), email.trim(),
    );
    return paypalOrder.current.provider_order_id;
  };

  const confirmPayPal = async (orderId, providerOrderId) => {
    setError("");
    setProcessing(true);
    try {
      const result = await checkoutApi.confirmOrder(orderId, { paypal_order_id: providerOrderId, guest_token: paypalOrder.current?.guest_token });
      if (result.status === "paid") finish(result);
      else {
        setPendingPayPal({ orderId, providerOrderId });
        setError(result.detail);
      }
    } catch (err) {
      setPendingPayPal(err.status === 400 || err.status === 409 ? null : { orderId, providerOrderId });
      setError(err.message);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 pb-16 pt-24 sm:px-6">
      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-cobalt">
        Checkout
      </p>
      <h1 className="display-tight mt-3 text-[clamp(2.4rem,6vw,4rem)] uppercase">
        {free ? "Collect your downloads." : "Review & pay."}
      </h1>

      {!isAuthenticated && (
        <label className="mt-6 block text-sm font-bold">
          Email for your download link
          <input type="email" required autoComplete="email" maxLength={254} value={email}
            disabled={processing || !!pendingPayPal}
            onChange={(event) => {
              setEmail(event.target.value);
              setEmailValid(event.target.validity.valid);
            }}
            className="mt-2 block w-full rounded-xl border border-ink/20 bg-white px-4 py-3"
          />
          <span className="mt-2 block text-sm font-normal text-ink/60">Check the address before continuing. You can create an account later.</span>
        </label>
      )}
      {!free && (
        <fieldset disabled={processing || !!pendingPayPal} className="mt-8 grid gap-3 sm:grid-cols-2">
          <legend className="mb-3 font-mono text-[11px] font-bold uppercase tracking-widest text-ink/60">
            Payment method
          </legend>
          {options.map((option) => (
            <label key={option.id} className={`flex items-start gap-3 rounded-2xl border bg-white p-4 ${
              option.id === selected?.id ? "border-cobalt" : "border-ink/10"
            } ${option.available ? "cursor-pointer" : "opacity-60"}`}>
              <input
                type="radio"
                name="payment-method"
                value={option.id}
                disabled={!option.available}
                checked={option.id === selected?.id}
                onChange={() => { setMethod(option.id); setError(""); }}
                className="mt-1 shrink-0 accent-cobalt"
              />
              <span className="min-w-0">
                <img src={option.logo} alt={option.name} className="h-6 w-28 max-w-full object-contain object-left" />
                {option.total != null && (
                  <span className="mt-2 block font-mono text-sm font-bold">{formatMoney(option.total, option.currency)} {option.currency}</span>
                )}
                <span className="block text-sm text-ink/60">
                  {option.note || (!option.available ? (cfg ? "Currently unavailable" : "Loading…") : "")}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <div className="mt-6 overflow-hidden rounded-2xl bg-white shadow-desk">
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
            <span className="font-mono text-sm font-bold">
              {p.price === 0 ? "Free" : selected?.id === "paypal"
                ? formatMoney(p.usdPrice, "USD") : formatMoney(p.price, p.currency)}
            </span>
          </div>
        ))}
        <div className="flex items-center justify-between px-5 py-4 font-mono text-xs uppercase tracking-widest">
          <span className="text-ink/60">Total</span>
          <span className="text-base font-bold">{free ? "Free" : formatMoney(checkoutTotal, checkoutCurrency)}</span>
        </div>
      </div>

      <p className="mt-5 text-sm leading-relaxed text-ink/65">
        Review the{" "}
        <Link target="_blank" rel="noopener" className="text-cobalt underline" to="/about#terms">terms and conditions</Link>,{" "}
        <Link target="_blank" rel="noopener" className="text-cobalt underline" to="/about#licenses">file licenses</Link>,{" "}
        <Link target="_blank" rel="noopener" className="text-cobalt underline" to="/about#refunds">refund policy</Link> and{" "}
        <Link target="_blank" rel="noopener" className="text-cobalt underline" to="/about#privacy">privacy policy</Link> before placing your order.
      </p>

      {error && (
        <p className="mt-4 rounded-xl bg-coral/10 px-4 py-2.5 text-[13px] text-coral">{error}</p>
      )}

      {!free && selected?.id === "paypal" && !pendingPayPal && (isAuthenticated || emailValid) ? (
        <div className="mt-6">
          <PayPalCheckoutButton
            clientId={cfg.paypal_client_id}
            createOrder={createPayPalOrder}
            onApprove={(id) => confirmPayPal(paypalOrder.current.order_id, id)}
            onCancel={() => { setProcessing(false); setError("PayPal checkout was cancelled."); }}
            onError={(err) => { setProcessing(false); setError(err?.message || "Couldn't open PayPal checkout."); }}
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={pendingPayPal ? () => confirmPayPal(pendingPayPal.orderId, pendingPayPal.providerOrderId) : pay}
          disabled={processing || (!isAuthenticated && !emailValid) || (!free && !selected)}
          className="btn-gradient mt-6 w-full rounded-full py-4 font-mono text-xs font-bold uppercase tracking-widest text-white disabled:opacity-60"
        >
          {processing ? "Processing…" : pendingPayPal ? "Check payment status" : free ? "Collect free downloads" : `Complete purchase — ${formatMoney(checkoutTotal, checkoutCurrency)}`}
        </button>
      )}
      {!free && (
        <p className="mt-3 text-center font-mono text-[10px] uppercase tracking-widest text-ink/40">
          Instant access after payment
        </p>
      )}
    </div>
  );
}

function SuccessView({ order, guest }) {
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
            {count === 1 ? "is" : "are"} ready to download. Your receipt includes download links valid for seven days.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {order.downloads.map((file) => (
              <a key={file.url} href={API_BASE + file.url} className="btn-gradient rounded-full px-6 py-3 font-bold text-white">
                Download {file.name}
              </a>
            ))}
            <Link
              to={guest ? "/signup" : "/account"}
              className="btn-gradient rounded-full px-6 py-3 font-mono text-[11px] font-bold uppercase tracking-widest text-white"
            >
              {guest ? "Create an account for library access" : "Go to my purchases →"}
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
