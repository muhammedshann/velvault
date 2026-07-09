import { useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { formatMoney } from "../lib/products.js";

export default function CartDrawer() {
  const { items, remove, isOpen, close, total } = useCart();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const handleCheckout = () => {
    close();
    if (isAuthenticated) {
      navigate("/checkout");
    } else {
      navigate("/login", {
        state: { notice: "Please log in to complete your purchase.", redirectTo: "/checkout" },
      });
    }
  };

  return (
    <>
      <div
        onClick={close}
        aria-hidden="true"
        className={`fixed inset-0 z-[60] bg-ink/40 transition-opacity duration-300 ${
          isOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <aside
        role="dialog"
        aria-label="Your cart"
        className={`fixed right-0 top-0 z-[70] flex h-full w-[380px] max-w-[92vw] flex-col bg-white text-ink shadow-[-24px_0_64px_rgba(0,0,0,0.6)] transition-transform duration-400 ease-[cubic-bezier(0.32,0.72,0,1)] ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-ink/10 px-5 py-4">
          <p className="font-mono text-xs font-bold uppercase tracking-widest">
            Your cart <span className="text-cobalt">[{items.length}]</span>
          </p>
          <button
            type="button"
            onClick={close}
            aria-label="Close cart"
            className="font-mono text-lg leading-none transition-colors hover:text-coral"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="mt-16 text-center">
              <p className="font-display text-2xl font-bold">Nothing here yet.</p>
              <p className="mt-2 font-mono text-[11px] uppercase tracking-widest text-ink/50">
                Add a file — it downloads the second you pay.
              </p>
            </div>
          ) : (
            <ul className="space-y-4">
              {items.map((p) => (
                <li key={p.id} className="flex items-center gap-3 border-b border-ink/10 pb-4">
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
                  <button
                    type="button"
                    onClick={() => remove(p.id)}
                    aria-label={`Remove ${p.name}`}
                    className="font-mono text-ink/40 transition-colors hover:text-coral"
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="border-t border-ink/10 px-5 py-4">
          <div className="mb-3 flex items-center justify-between font-mono text-xs uppercase tracking-widest">
            <span className="text-ink/60">Total</span>
            <span className="text-base font-bold">{formatMoney(total, items[0]?.currency)}</span>
          </div>
          <button
            type="button"
            disabled={items.length === 0}
            onClick={handleCheckout}
            className="w-full rounded-full bg-cobalt px-5 py-3 font-mono text-xs font-bold uppercase tracking-widest text-white shadow-soft transition-all duration-300 enabled:hover:-translate-y-0.5 enabled:hover:bg-ink enabled:hover:shadow-float disabled:opacity-40"
          >
            Checkout →
          </button>
          <p className="mt-3 text-center font-mono text-[10px] uppercase tracking-widest text-ink/40">
            Instant delivery after payment
          </p>
        </div>
      </aside>
    </>
  );
}
