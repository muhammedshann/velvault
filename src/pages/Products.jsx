import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { CATEGORIES } from "../data/products.js";
import { publicApi } from "../lib/api.js";
import { toDisplayProduct } from "../lib/products.js";
import ProductCard from "../components/ProductCard.jsx";

export default function Products() {
  const [params, setParams] = useSearchParams();
  const scope = useRef(null);
  const query = params.get("q") ?? "";
  const activeCat = params.get("cat") ?? "All";
  const sort = params.get("sort") ?? "rating";

  const [products, setProducts] = useState(null); // null = loading
  const [error, setError] = useState("");

  useEffect(() => {
    publicApi
      .listProducts()
      .then((list) => setProducts(list.map(toDisplayProduct)))
      .catch((e) => {
        setError(e.message);
        setProducts([]);
      });
  }, []);

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value && value !== "All") next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const filtered = useMemo(() => {
    if (!products) return [];
    const q = query.trim().toLowerCase();
    const list = products.filter((p) => {
      const matchesCat = activeCat === "All" || p.category === activeCat;
      const haystack = `${p.name} ${p.category} ${p.format} ${p.blurb} ${p.creator}`.toLowerCase();
      return matchesCat && (!q || haystack.includes(q));
    });
    if (sort === "rating") {
      // Highest-rated first; more reviews breaks a tie, then price as a last resort.
      list.sort(
        (a, b) => (b.rating || 0) - (a.rating || 0) || b.reviewCount - a.reviewCount || a.price - b.price
      );
    } else if (sort === "price-asc") list.sort((a, b) => a.price - b.price);
    else if (sort === "price-desc") list.sort((a, b) => b.price - a.price);
    else if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
    return list; // "new" keeps the backend's newest-first order
  }, [products, query, activeCat, sort]);

  const filterKey = `${query}|${activeCat}|${sort}|${filtered.length}`;

  useGSAP(
    () => {
      const cards = gsap.utils.toArray(".catalog-card");
      if (!cards.length) return;
      gsap.fromTo(
        cards,
        { y: 36, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.55, ease: "power3.out", stagger: 0.07 }
      );
    },
    { scope, dependencies: [filterKey] }
  );

  const total = products ? products.length : 0;

  return (
    <div ref={scope} className="relative min-h-svh pt-14">
      <header className="relative overflow-hidden border-b border-ink/5">
        <div className="relative mx-auto max-w-7xl px-4 pb-6 pt-10 sm:px-6 sm:pb-10 sm:pt-16">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-cobalt">
            Catalog — {total} file{total === 1 ? "" : "s"} online
          </p>
          <h1 className="display-tight mt-3 text-[clamp(2.4rem,9vw,6rem)] uppercase sm:mt-4">
            All files.
          </h1>

          {/* Perks: one swipeable line on phones, wrapping row from sm up */}
          <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:mt-5 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
            {["Instant delivery", "Commercial licenses", "7-day refunds", "Free updates"].map(
              (perk) => (
                <span
                  key={perk}
                  className="glass shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-ink/55"
                >
                  ✓ {perk}
                </span>
              )
            )}
          </div>

          <div className="mt-5 flex flex-col gap-3 sm:mt-8 sm:gap-4 md:flex-row md:items-center">
            <input
              type="search"
              value={query}
              onChange={(e) => setParam("q", e.target.value)}
              placeholder="search by name, format, category…"
              aria-label="Search products"
              className="w-full max-w-md rounded-full bg-white px-5 py-3 font-mono text-sm text-ink shadow-desk outline-none placeholder:text-ink/40 focus:ring-2 focus:ring-cobalt/25"
            />
            {/* Category chips: one swipeable line on phones, wrapping from sm up */}
            <div
              className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
              role="group"
              aria-label="Filter by category"
            >
              {["All", ...CATEGORIES.map((c) => c.key)].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setParam("cat", cat)}
                  aria-pressed={activeCat === cat}
                  className={`shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-widest transition-all duration-300 ${
                    activeCat === cat
                      ? "bg-ink text-white shadow-desk"
                      : "glass text-ink/55 hover:text-cobalt"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <select
              value={sort}
              onChange={(e) => setParam("sort", e.target.value === "rating" ? "" : e.target.value)}
              aria-label="Sort products"
              className="w-full rounded-full bg-white px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-widest text-ink/60 shadow-soft outline-none focus:ring-2 focus:ring-cobalt/25 md:ml-auto md:w-auto"
            >
              <option value="rating">Top rated</option>
              <option value="new">Newest first</option>
              <option value="price-asc">Price · low → high</option>
              <option value="price-desc">Price · high → low</option>
              <option value="name">Name A–Z</option>
            </select>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-12">
        {products === null ? (
          /* Skeleton cards while the catalog loads */
          <div className="grid auto-rows-fr grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" aria-hidden="true">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="animate-pulse overflow-hidden rounded-[20px] bg-white p-4 shadow-soft"
              >
                <div className="aspect-[4/3] rounded-xl bg-ink/8" />
                <div className="mt-4 h-3 w-1/3 rounded-full bg-ink/8" />
                <div className="mt-2.5 h-5 w-2/3 rounded-full bg-ink/8" />
                <div className="mt-5 flex items-center justify-between">
                  <div className="h-7 w-16 rounded-full bg-ink/8" />
                  <div className="h-9 w-28 rounded-full bg-ink/8" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <>
            <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.2em] text-ink/45 sm:mb-6">
              {filtered.length} result{filtered.length === 1 ? "" : "s"}
              {query && ` for “${query}”`}
              {activeCat !== "All" && ` in ${activeCat}`}
            </p>

            {filtered.length === 0 ? (
              <EmptyState
                total={total}
                error={error}
                onClear={() => setParams({}, { replace: true })}
              />
            ) : (
              <div className="grid auto-rows-fr grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                {filtered.map((p) => (
                  <div key={p.id} className="catalog-card h-full">
                    <ProductCard product={p} />
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function EmptyState({ total, error, onClear }) {
  return (
    <div className="mx-auto max-w-md overflow-hidden rounded-2xl bg-white shadow-desk">
      <div className="flex items-center gap-1.5 border-b border-ink/5 px-3 py-2.5">
        <span className="flex gap-1" aria-hidden="true">
          <i className="h-2 w-2 rounded-full bg-coral" />
          <i className="h-2 w-2 rounded-full bg-[#ffc24a]" />
          <i className="h-2 w-2 rounded-full bg-mint" />
        </span>
        <span className="font-mono text-[10px] text-ink/40">
          {total === 0 ? "empty.txt" : "not-found.txt"}
        </span>
      </div>
      <div className="p-8 text-center">
        <p className="font-display text-2xl font-bold">
          {total === 0 ? "No products yet." : "0 results."}
        </p>
        <p className="mt-2 text-sm text-ink/60">
          {error
            ? "Couldn't load products right now — is the backend running?"
            : total === 0
              ? "New files are on the way. Check back soon."
              : "Nothing matches that search. Try a different word or clear the filters."}
        </p>
        {total > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="btn-gradient mt-6 rounded-full px-5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-widest text-white"
          >
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
}
