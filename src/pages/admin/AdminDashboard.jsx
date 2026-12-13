import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { adminApi } from "../../lib/api.js";
import { formatMoney } from "../../lib/products.js";
import { AreaLineChart, BarList } from "../../components/admin/Charts.jsx";

const STATUS_COLOR = {
  paid: "#2ca58d",
  pending: "#ffc24a",
  failed: "#e0512f",
};

function Card({ label, value, danger }) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:shadow-desk">
      <p className="font-mono text-[10px] uppercase tracking-widest text-ink/45">{label}</p>
      <p className={`display-tight mt-2 text-3xl ${danger ? "text-coral" : ""}`}>{value}</p>
    </div>
  );
}

function fmtDate(s) {
  return new Date(s).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function TrendBadge({ pct }) {
  if (pct === null) return null;
  const up = pct >= 0;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-widest ${
        up ? "bg-mint/40 text-ink" : "bg-coral/15 text-coral"
      }`}
      title="Compared with the 7 days before"
    >
      {up ? "↑" : "↓"} {Math.abs(pct)}% vs last week
    </span>
  );
}

export default function AdminDashboard() {
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [metric, setMetric] = useState("revenue"); // what the big chart shows

  const load = () => {
    setRefreshing(true);
    return adminApi
      .dashboard()
      .then(setD)
      .catch((e) => setError(e.message))
      .finally(() => setRefreshing(false));
  };

  // Load now, then keep the numbers live while the tab is open.
  useEffect(() => {
    load();
    const id = setInterval(load, 60000);
    return () => clearInterval(id);
  }, []);

  const revenueTotal = d ? d.revenue_series.reduce((s, x) => s + x.revenue, 0) : 0;
  const ordersTotal = d ? d.revenue_series.reduce((s, x) => s + x.orders, 0) : 0;

  // This week vs the 7 days before (the series is 14 gap-filled days).
  const weekTrend = (key) => {
    if (!d) return { last: 0, pct: null };
    const last = d.revenue_series.slice(7).reduce((s, x) => s + x[key], 0);
    const prev = d.revenue_series.slice(0, 7).reduce((s, x) => s + x[key], 0);
    return { last, pct: prev > 0 ? Math.round(((last - prev) / prev) * 100) : null };
  };
  const revTrend = weekTrend("revenue");
  const ordTrend = weekTrend("orders");

  // Things that want the owner's attention right now.
  const attention = d
    ? [
        d.pending_scans > 0 && {
          label: `${d.pending_scans} file${d.pending_scans === 1 ? "" : "s"} still waiting for a virus scan`,
          to: "/admin/products",
          action: "Review files",
        },
        d.support_open > 0 && {
          label: `${d.support_open} support chat${d.support_open === 1 ? "" : "s"} awaiting your reply`,
          to: "/admin/support",
          action: "Open inbox",
        },
        d.status_breakdown.pending > 0 && {
          label: `${d.status_breakdown.pending} order${d.status_breakdown.pending === 1 ? "" : "s"} still pending payment`,
          to: "/admin/orders",
          action: "View orders",
        },
      ].filter(Boolean)
    : [];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-cobalt">
            Back-office
          </p>
          <h1 className="display-tight mt-3 text-[clamp(2.4rem,6vw,4rem)] uppercase">Dashboard.</h1>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={refreshing}
          className="glass rounded-full px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-ink/55 transition-colors hover:text-cobalt disabled:opacity-60"
        >
          {refreshing ? "Refreshing…" : "↻ Refresh · live"}
        </button>
      </div>

      {error && (
        <p className="mt-4 rounded-xl bg-coral/10 px-4 py-2.5 text-[13px] text-coral">{error}</p>
      )}

      {d === null ? (
        <p className="mt-8 font-mono text-[11px] uppercase tracking-widest text-ink/40">Loading…</p>
      ) : (
        <>
          {/* Headline stats */}
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            <Card label="Revenue (INR)" value={formatMoney(d.revenue, "INR")} />
            <Card label="Revenue (USD)" value={formatMoney(d.revenue_usd, "USD")} />
            <Card label="Paid orders" value={d.orders_paid} />
            <Card label="Customers" value={d.customers} />
            <Card label="Avg. INR order" value={formatMoney(d.avg_order_value, "INR")} />
            <Card label="Published products" value={d.products_published} />
            <Card label="Pending scans" value={d.pending_scans} danger={d.pending_scans > 0} />
            <Card label="Support waiting" value={d.support_open} danger={d.support_open > 0} />
          </div>

          {/* Needs attention */}
          <div className="mt-6 rounded-2xl bg-white p-6 shadow-desk">
            <div className="flex items-center gap-2">
              <h2 className="font-mono text-[11px] font-bold uppercase tracking-widest text-ink/55">
                Needs attention
              </h2>
              {attention.length > 0 && (
                <span className="grid h-5 w-5 place-items-center rounded-full bg-coral font-mono text-[10px] font-bold text-white">
                  {attention.length}
                </span>
              )}
            </div>
            {attention.length === 0 ? (
              <p className="mt-3 flex items-center gap-2 text-sm text-ink/55">
                <span className="grid h-5 w-5 place-items-center rounded-full bg-mint text-[10px] font-bold text-ink">
                  ✓
                </span>
                All clear — nothing waiting on you.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-ink/5">
                {attention.map((a) => (
                  <div key={a.label} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                    <p className="text-sm">{a.label}</p>
                    <Link
                      to={a.to}
                      className="rounded-full bg-coral/10 px-4 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-coral transition-colors hover:bg-coral hover:text-white"
                    >
                      {a.action} →
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Revenue / orders chart with a metric switch */}
          <div className="mt-6 rounded-2xl bg-white p-6 shadow-desk">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 rounded-full bg-paper/70 p-1">
                {[
                  ["revenue", "INR revenue"],
                  ["orders", "Orders"],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setMetric(key)}
                    aria-pressed={metric === key}
                    className={`rounded-full px-4 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest transition-all duration-300 ${
                      metric === key ? "bg-ink text-white shadow-soft" : "text-ink/50 hover:text-cobalt"
                    }`}
                  >
                    {label}
                  </button>
                ))}
                <span className="pl-1 pr-2 font-mono text-[10px] uppercase tracking-widest text-ink/35">
                  last 14 days
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <TrendBadge pct={metric === "revenue" ? revTrend.pct : ordTrend.pct} />
                <span className="font-display text-xl font-bold">
                  {metric === "revenue"
                    ? formatMoney(revenueTotal, "INR")
                    : `${ordersTotal} order${ordersTotal === 1 ? "" : "s"}`}
                </span>
              </div>
            </div>
            <div className="mt-4">
              <AreaLineChart series={d.revenue_series} valueKey={metric} />
            </div>
          </div>

          {/* Top products + order status */}
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl bg-white p-6 shadow-desk">
              <h2 className="font-mono text-[11px] font-bold uppercase tracking-widest text-ink/55">
                Top products by INR revenue
              </h2>
              <div className="mt-5">
                <BarList
                  items={d.top_products.map((p) => ({ label: p.title, value: p.revenue }))}
                  formatValue={(v) => formatMoney(v, "INR")}
                  emptyText="No sales yet."
                />
              </div>
            </div>

            <div className="rounded-2xl bg-white p-6 shadow-desk">
              <h2 className="font-mono text-[11px] font-bold uppercase tracking-widest text-ink/55">
                Orders by status
              </h2>
              <div className="mt-5">
                <BarList
                  items={Object.entries(d.status_breakdown).map(([k, v]) => ({
                    label: k,
                    value: v,
                    color: STATUS_COLOR[k],
                  }))}
                  emptyText="No orders yet."
                />
              </div>
            </div>
          </div>

          {/* Recent orders */}
          <div className="mt-6 rounded-2xl bg-white p-6 shadow-desk">
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-[11px] font-bold uppercase tracking-widest text-ink/55">
                Recent orders
              </h2>
              <Link
                to="/admin/orders"
                className="font-mono text-[10px] uppercase tracking-widest text-cobalt hover:text-ink"
              >
                All orders →
              </Link>
            </div>
            {d.recent_orders.length === 0 ? (
              <p className="mt-4 text-sm text-ink/45">No orders yet.</p>
            ) : (
              <div className="mt-3 divide-y divide-ink/5">
                {d.recent_orders.map((o) => (
                  <div
                    key={o.id}
                    className="flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-sm transition-colors hover:bg-paper/50"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-ink/50">#{o.id}</span>{" "}
                      <span className="truncate">{o.buyer_email}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[11px] uppercase tracking-widest text-ink/40">
                        {fmtDate(o.created_at)}
                      </span>
                      <span
                        className="rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-widest"
                        style={{
                          background: `${STATUS_COLOR[o.status] || "#9aa0b4"}22`,
                          color: STATUS_COLOR[o.status] || "#9aa0b4",
                        }}
                      >
                        {o.status}
                      </span>
                      <span className="w-16 text-right font-bold">
                        {formatMoney(o.total_amount, o.currency)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick actions */}
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/admin/products/new"
              className="btn-gradient rounded-full px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-white"
            >
              + New product
            </Link>
            <Link
              to="/admin/orders"
              className="glass rounded-full px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-ink/60 transition-colors hover:text-cobalt"
            >
              Orders →
            </Link>
            <Link
              to="/admin/support"
              className="glass rounded-full px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-ink/60 transition-colors hover:text-cobalt"
            >
              Support →
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
