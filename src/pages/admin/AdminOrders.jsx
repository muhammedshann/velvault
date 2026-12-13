import { useEffect, useState } from "react";
import { adminApi } from "../../lib/api.js";
import { formatMoney } from "../../lib/products.js";

const STATUS_STYLE = {
  paid: "bg-mint/40 text-ink",
  pending: "bg-[#ffc24a]/25 text-ink/70",
  failed: "bg-coral/15 text-coral",
  cancelled: "bg-ink/10 text-ink/50",
};
const FILTERS = ["all", "paid", "pending", "failed"];

function Stat({ label, value }) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-soft">
      <p className="font-mono text-[10px] uppercase tracking-widest text-ink/40">{label}</p>
      <p className="mt-1.5 font-display text-2xl font-bold">{value}</p>
    </div>
  );
}

function fmtDate(s) {
  return new Date(s).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminOrders() {
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState("");
  const [detailId, setDetailId] = useState(null);
  const [detail, setDetail] = useState(null);

  const load = (status = filter) =>
    adminApi
      .listOrders(status === "all" ? undefined : status)
      .then(setData)
      .catch((e) => setError(e.message));

  useEffect(() => {
    load(filter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  useEffect(() => {
    if (detailId == null) {
      setDetail(null);
      return;
    }
    adminApi.getOrder(detailId).then(setDetail).catch((e) => setError(e.message));
  }, [detailId]);

  const stats = data?.stats;

  return (
    <div>
      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-cobalt">
        Orders
      </p>
      <h1 className="display-tight mt-3 text-[clamp(2.4rem,6vw,4rem)] uppercase">Order management.</h1>

      {error && (
        <p className="mt-4 rounded-xl bg-coral/10 px-4 py-2.5 text-[13px] text-coral">{error}</p>
      )}

      {stats && (
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <Stat label="Revenue (INR)" value={formatMoney(stats.revenue, "INR")} />
          <Stat label="Revenue (USD)" value={formatMoney(stats.revenue_usd, "USD")} />
          <Stat label="Total orders" value={stats.total} />
          <Stat label="Paid" value={stats.paid} />
          <Stat label="Pending" value={stats.pending} />
          <Stat label="Failed" value={stats.failed} />
        </div>
      )}

      <div className="mt-8 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`rounded-full px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-widest transition-colors ${
              filter === f ? "bg-ink text-white shadow-soft" : "glass text-ink/55 hover:text-cobalt"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="mt-5 overflow-x-auto rounded-2xl bg-white shadow-desk">
        {data === null ? (
          <p className="p-6 font-mono text-[11px] uppercase tracking-widest text-ink/40">Loading…</p>
        ) : data.orders.length === 0 ? (
          <p className="p-6 text-center text-sm text-ink/50">No orders for this filter.</p>
        ) : (
          <table className="w-full min-w-[46rem] text-left text-sm">
            <thead>
              <tr className="border-b border-ink/5 font-mono text-[10px] uppercase tracking-widest text-ink/40">
                <th className="px-5 py-3">Order</th>
                <th className="px-5 py-3">Buyer</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Items</th>
                <th className="px-5 py-3">Total</th>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/5">
              {data.orders.map((o) => (
                <tr key={o.id} className="hover:bg-paper/40">
                  <td className="px-5 py-3 font-mono">#{o.id}</td>
                  <td className="px-5 py-3">
                    <p className="font-bold">{o.buyer_name || "—"}</p>
                    <p className="font-mono text-[11px] text-ink/45">{o.buyer_email}</p>
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={`rounded-full px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-widest ${
                        STATUS_STYLE[o.status] || "bg-ink/8"
                      }`}
                    >
                      {o.status}
                    </span>
                  </td>
                  <td className="px-5 py-3">{o.item_count}</td>
                  <td className="px-5 py-3 font-bold">{formatMoney(o.total_amount, o.currency)}</td>
                  <td className="px-5 py-3 text-ink/55">{fmtDate(o.created_at)}</td>
                  <td className="px-5 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setDetailId(o.id)}
                      className="font-mono text-[10px] uppercase tracking-widest text-cobalt hover:text-ink"
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {detailId != null && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/70 p-4 backdrop-blur-sm"
          onClick={() => setDetailId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-float"
          >
            <div className="flex items-center justify-between border-b border-ink/5 px-5 py-3.5">
              <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-ink/60">
                Order #{detailId}
              </span>
              <button
                type="button"
                onClick={() => setDetailId(null)}
                className="font-mono text-lg text-ink/40 hover:text-ink"
              >
                ✕
              </button>
            </div>
            {detail === null ? (
              <p className="p-6 font-mono text-[11px] uppercase tracking-widest text-ink/40">
                Loading…
              </p>
            ) : (
              <div className="max-h-[70vh] overflow-y-auto p-5">
                <p className="text-sm">
                  <span className="font-bold">{detail.buyer_name || detail.buyer_email}</span>{" "}
                  <span className="text-ink/45">({detail.buyer_email})</span>
                </p>
                <p className="mt-1 font-mono text-[11px] uppercase tracking-widest text-ink/45">
                  {detail.status} · {detail.provider || "—"} · {fmtDate(detail.created_at)}
                </p>

                <h3 className="mt-5 font-mono text-[10px] font-bold uppercase tracking-widest text-ink/50">
                  Items
                </h3>
                <div className="mt-2 divide-y divide-ink/5 rounded-xl bg-paper/50">
                  {detail.items.map((it) => (
                    <div key={it.id} className="flex justify-between gap-3 px-4 py-2.5 text-sm">
                      <span className="truncate">{it.title}</span>
                      <span className="font-bold">{formatMoney(it.unit_price, detail.currency)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between gap-3 px-4 py-2.5 text-sm font-bold">
                    <span>Total</span>
                    <span>{formatMoney(detail.total_amount, detail.currency)}</span>
                  </div>
                </div>

                {detail.payments.length > 0 && (
                  <>
                    <h3 className="mt-5 font-mono text-[10px] font-bold uppercase tracking-widest text-ink/50">
                      Payments
                    </h3>
                    <div className="mt-2 space-y-1">
                      {detail.payments.map((p) => (
                        <p key={p.id} className="font-mono text-[12px] text-ink/60">
                          {p.status} · {formatMoney(p.amount, detail.currency)} · {fmtDate(p.created_at)}
                        </p>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
