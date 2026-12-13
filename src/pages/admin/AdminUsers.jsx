import { useEffect, useState } from "react";
import { adminApi } from "../../lib/api.js";
import { formatMoney } from "../../lib/products.js";
import { useConfirm } from "../../context/ConfirmContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";

function Stat({ label, value }) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-soft">
      <p className="font-mono text-[10px] uppercase tracking-widest text-ink/40">{label}</p>
      <p className="mt-1.5 font-display text-2xl font-bold">{value}</p>
    </div>
  );
}

function roleOf(u) {
  if (u.is_superuser) return "Owner";
  if (u.is_staff) return "Staff";
  return "Buyer";
}

function fmtDate(s) {
  return new Date(s).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export default function AdminUsers() {
  const confirm = useConfirm();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [detailId, setDetailId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = (query = q) =>
    adminApi
      .listUsers(query || undefined)
      .then(setData)
      .catch((e) => setError(e.message));

  useEffect(() => {
    const t = setTimeout(() => load(q), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  useEffect(() => {
    if (detailId == null) {
      setDetail(null);
      return;
    }
    adminApi.getUser(detailId).then(setDetail).catch((e) => setError(e.message));
  }, [detailId]);

  const toggle = async (u) => {
    const deactivating = u.is_active;
    const ok = await confirm({
      title: deactivating ? "Deactivate account?" : "Reactivate account?",
      message: deactivating
        ? `${u.email} will no longer be able to log in. You can reactivate them any time.`
        : `${u.email} will be able to log in again.`,
      confirmLabel: deactivating ? "Deactivate" : "Reactivate",
      danger: deactivating,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await adminApi.toggleUserActive(u.id);
      await load();
      if (detailId === u.id) adminApi.getUser(u.id).then(setDetail);
      toast(deactivating ? `${u.email} deactivated` : `${u.email} reactivated`);
    } catch (e) {
      setError(e.message);
      toast(e.message, { type: "error" });
    } finally {
      setBusy(false);
    }
  };

  const stats = data?.stats;

  return (
    <div>
      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-cobalt">Users</p>
      <h1 className="display-tight mt-3 text-[clamp(2.4rem,6vw,4rem)] uppercase">User management.</h1>

      {error && (
        <p className="mt-4 rounded-xl bg-coral/10 px-4 py-2.5 text-[13px] text-coral">{error}</p>
      )}

      {stats && (
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Total users" value={stats.total} />
          <Stat label="Verified" value={stats.verified} />
          <Stat label="Active" value={stats.active} />
          <Stat label="Staff" value={stats.staff} />
        </div>
      )}

      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search by name or email…"
        className="mt-8 w-full max-w-md rounded-full bg-white px-5 py-3 font-mono text-sm text-ink shadow-soft outline-none placeholder:text-ink/40 focus:ring-2 focus:ring-cobalt/25"
      />

      <div className="mt-5 overflow-x-auto rounded-2xl bg-white shadow-desk">
        {data === null ? (
          <p className="p-6 font-mono text-[11px] uppercase tracking-widest text-ink/40">Loading…</p>
        ) : data.users.length === 0 ? (
          <p className="p-6 text-center text-sm text-ink/50">No users found.</p>
        ) : (
          <table className="w-full min-w-[46rem] text-left text-sm">
            <thead>
              <tr className="border-b border-ink/5 font-mono text-[10px] uppercase tracking-widest text-ink/40">
                <th className="px-5 py-3">User</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Orders</th>
                <th className="px-5 py-3">Spent</th>
                <th className="px-5 py-3">Joined</th>
                <th className="px-5 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/5">
              {data.users.map((u) => (
                <tr key={u.id} className="hover:bg-paper/40">
                  <td className="px-5 py-3">
                    <p className="font-bold">{u.full_name || "—"}</p>
                    <p className="font-mono text-[11px] text-ink/45">{u.email}</p>
                  </td>
                  <td className="px-5 py-3">
                    <span className="font-mono text-[11px] uppercase tracking-widest text-ink/60">
                      {roleOf(u)}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={`rounded-full px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-widest ${
                        u.is_active ? "bg-mint/40 text-ink" : "bg-coral/15 text-coral"
                      }`}
                    >
                      {u.is_active ? "active" : "off"}
                    </span>
                    {!u.is_verified && (
                      <span className="ml-1.5 rounded-full bg-[#ffc24a]/25 px-2 py-1 font-mono text-[9px] font-bold uppercase tracking-widest text-ink/60">
                        unverified
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3">{u.orders_count}</td>
                  <td className="px-5 py-3 font-bold">
                    {formatMoney(u.total_spent, "INR")}
                    {Number(u.total_spent_usd) > 0 && <span className="block">{formatMoney(u.total_spent_usd, "USD")}</span>}
                  </td>
                  <td className="px-5 py-3 text-ink/55">{fmtDate(u.date_joined)}</td>
                  <td className="px-5 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setDetailId(u.id)}
                      className="font-mono text-[10px] uppercase tracking-widest text-cobalt hover:text-ink"
                    >
                      View
                    </button>
                    {!u.is_superuser && (
                      <button
                        type="button"
                        onClick={() => toggle(u)}
                        disabled={busy}
                        className={`ml-3 font-mono text-[10px] uppercase tracking-widest hover:text-ink disabled:opacity-50 ${
                          u.is_active ? "text-coral" : "text-cobalt"
                        }`}
                      >
                        {u.is_active ? "Deactivate" : "Activate"}
                      </button>
                    )}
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
                User details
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
                <p className="text-lg font-bold">{detail.full_name || detail.email}</p>
                <p className="font-mono text-[12px] text-ink/50">{detail.email}</p>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <Stat label="Paid orders" value={detail.orders_count} />
                  <Stat label="Spent (INR)" value={formatMoney(detail.total_spent, "INR")} />
                  <Stat label="Spent (USD)" value={formatMoney(detail.total_spent_usd, "USD")} />
                  <Stat label="Owns" value={`${detail.owned_products} product${detail.owned_products === 1 ? "" : "s"}`} />
                  <Stat label="Role" value={roleOf(detail)} />
                </div>

                <h3 className="mt-5 font-mono text-[10px] font-bold uppercase tracking-widest text-ink/50">
                  Orders
                </h3>
                {detail.orders.length === 0 ? (
                  <p className="mt-2 text-sm text-ink/45">No orders yet.</p>
                ) : (
                  <div className="mt-2 divide-y divide-ink/5 rounded-xl bg-paper/50">
                    {detail.orders.map((o) => (
                      <div key={o.id} className="flex justify-between gap-3 px-4 py-2.5 text-sm">
                        <span className="font-mono text-ink/60">
                          #{o.id} · {o.status}
                        </span>
                        <span className="font-bold">{formatMoney(o.total_amount, o.currency)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
