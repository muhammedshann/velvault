import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { adminApi } from "../../lib/api.js";
import { useConfirm } from "../../context/ConfirmContext.jsx";

const STATUS_STYLE = {
  published: "bg-mint/40 text-ink",
  draft: "bg-ink/8 text-ink/60",
  archived: "bg-coral/15 text-coral",
};

export default function AdminProducts() {
  const [products, setProducts] = useState(null);
  const [error, setError] = useState("");
  const confirm = useConfirm();

  const load = () =>
    adminApi
      .listProducts()
      .then(setProducts)
      .catch((e) => setError(e.message));

  useEffect(() => {
    load();
  }, []);

  const remove = async (p) => {
    const ok = await confirm({
      title: "Delete product?",
      message: `Delete "${p.title}"? This permanently removes the product, its covers and files. This can't be undone.`,
      confirmLabel: "Delete",
    });
    if (!ok) return;
    try {
      await adminApi.deleteProduct(p.id);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-cobalt">
            Catalog
          </p>
          <h1 className="display-tight mt-3 text-[clamp(2.4rem,6vw,4rem)] uppercase">Products.</h1>
        </div>
        <Link
          to="/admin/products/new"
          className="btn-gradient rounded-full px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-white"
        >
          + New product
        </Link>
      </div>

      {error && <p className="mt-4 text-sm text-coral">{error}</p>}

      {products === null ? (
        <p className="mt-8 font-mono text-[11px] uppercase tracking-widest text-ink/40">Loading…</p>
      ) : products.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="mt-8 overflow-hidden rounded-2xl bg-white shadow-desk">
          {products.map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center gap-4 border-b border-ink/5 px-5 py-4 last:border-b-0"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-lg font-bold">{p.title}</p>
                <p className="font-mono text-[10px] uppercase tracking-widest text-ink/45">
                  {p.product_type} · {p.file_count} file{p.file_count === 1 ? "" : "s"}
                </p>
              </div>
              <span className="font-display text-lg font-bold">
                {p.currency} {p.price}
              </span>
              <span
                className={`rounded-full px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-widest ${
                  STATUS_STYLE[p.status] || "bg-ink/8 text-ink/60"
                }`}
              >
                {p.status}
              </span>
              <div className="flex gap-2">
                <Link
                  to={`/admin/products/${p.id}`}
                  className="glass rounded-full px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-ink/60 transition-colors hover:text-cobalt"
                >
                  Edit
                </Link>
                <button
                  type="button"
                  onClick={() => remove(p)}
                  className="rounded-full px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-ink/40 transition-colors hover:text-coral"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="mx-auto mt-10 max-w-md overflow-hidden rounded-2xl bg-white shadow-desk">
      <div className="flex items-center gap-1.5 border-b border-ink/5 px-3 py-2.5">
        <span className="flex gap-1" aria-hidden="true">
          <i className="h-2 w-2 rounded-full bg-coral" />
          <i className="h-2 w-2 rounded-full bg-[#ffc24a]" />
          <i className="h-2 w-2 rounded-full bg-mint" />
        </span>
        <span className="font-mono text-[10px] text-ink/40">empty.txt</span>
      </div>
      <div className="p-8 text-center">
        <p className="font-display text-2xl font-bold">No products yet.</p>
        <p className="mt-2 text-sm text-ink/60">
          Add your first product to start building your catalog.
        </p>
        <Link
          to="/admin/products/new"
          className="btn-gradient mt-6 inline-block rounded-full px-5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-widest text-white"
        >
          + New product
        </Link>
      </div>
    </div>
  );
}
