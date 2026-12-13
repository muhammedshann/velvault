import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useCart } from "../context/CartContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import Lightbox from "../components/Lightbox.jsx";
import ProductCard from "../components/ProductCard.jsx";
import ReviewsSection from "../components/ReviewsSection.jsx";
import StarRating from "../components/StarRating.jsx";
import { publicApi } from "../lib/api.js";
import { useStorefrontCurrency } from "../context/StorefrontCurrencyContext.jsx";
import { formatStorefrontPrice, formatSize, toDisplayProduct } from "../lib/products.js";

export default function ProductDetail() {
  const { slug } = useParams();
  const { add, has, open } = useCart();
  const displayCurrency = useStorefrontCurrency();
  const { hasPurchased } = useAuth();
  const toast = useToast();
  const [product, setProduct] = useState(null); // null = loading
  const [related, setRelated] = useState([]);
  const [notFound, setNotFound] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [activeCover, setActiveCover] = useState(0);
  const [filesOpen, setFilesOpen] = useState(false);

  useEffect(() => {
    setProduct(null);
    setNotFound(false);
    setActiveCover(0);
    publicApi
      .getProduct(slug)
      .then((p) => setProduct(toDisplayProduct(p)))
      .catch(() => setNotFound(true));
  }, [slug]);

  // Related products: prefer other files in the SAME category as this one
  // (highest-rated first), topping up with the rest of the store if that
  // category doesn't have enough on its own.
  useEffect(() => {
    if (!product) return;
    publicApi
      .listProducts()
      .then((list) => {
        const others = list.filter((p) => p.slug !== slug).map(toDisplayProduct);
        const byRating = (a, b) => (b.rating || 0) - (a.rating || 0) || b.reviewCount - a.reviewCount;
        const sameCategory = others.filter((p) => p.category === product.category).sort(byRating);
        const rest = others.filter((p) => p.category !== product.category).sort(byRating);
        setRelated([...sameCategory, ...rest].slice(0, 3));
      })
      .catch(() => setRelated([]));
  }, [slug, product]);

  // Auto-advance the covers in a loop (both the inline preview and, while it's
  // open, the enlarged view, which mirrors the same index). Resets on any change
  // so a manual switch isn't yanked forward immediately.
  useEffect(() => {
    const n = product?.covers?.length || (product?.previewUrl ? 1 : 0);
    if (n <= 1) return undefined;
    const t = setTimeout(() => setActiveCover((i) => (i + 1) % n), 4000);
    return () => clearTimeout(t);
  }, [product, activeCover]);

  if (notFound) return <NotFound />;

  if (!product) {
    return (
      <div className="grid min-h-svh place-items-center pt-14">
        <p className="font-mono text-[11px] uppercase tracking-widest text-ink/40">Loading…</p>
      </div>
    );
  }

  const owned = hasPurchased(product.id);
  const inCart = has(product.id);
  const handleAdd = () => {
    if (inCart) {
      open();
      return;
    }
    add(product);
    toast(`Added “${product.name}” to your cart`);
  };

  // All cover images (or the single preview) — buyers can flip through them.
  const gallery = product.covers?.length
    ? product.covers
    : product.previewUrl
      ? [product.previewUrl]
      : [];
  const mainCover = gallery[activeCover] || gallery[0] || null;

  return (
    <div className="relative min-h-svh pt-14">
      <div
        className="pointer-events-none absolute -top-24 right-[8%] h-[22rem] w-[22rem] rounded-full bg-lilac/60 blur-[120px]"
        aria-hidden="true"
      />
      <div className="relative mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <Link
          to="/products"
          className="font-mono text-[10px] uppercase tracking-widest text-ink/45 hover:text-cobalt"
        >
          ← All files
        </Link>

        <div className="mt-6 grid gap-10 lg:grid-cols-2">
          {/* Preview — solid-color "OS window" */}
          <div className="overflow-hidden rounded-[20px] bg-white shadow-desk">
            <div className="flex items-center gap-2 px-4 pb-1 pt-3">
              <span className="flex gap-1.5" aria-hidden="true">
                <i className="h-2.5 w-2.5 rounded-full bg-coral/80" />
                <i className="h-2.5 w-2.5 rounded-full bg-[#ffc24a]/80" />
                <i className="h-2.5 w-2.5 rounded-full bg-mint" />
              </span>
              <span className="truncate font-mono text-[10px] text-ink/40">
                {product.slug}
                {(product.format || "").toLowerCase()}
              </span>
            </div>
            <div className="px-2.5 pb-2.5">
              <div
                onClick={mainCover ? () => setZoomed(true) : undefined}
                role={mainCover ? "button" : undefined}
                tabIndex={mainCover ? 0 : undefined}
                onKeyDown={
                  mainCover
                    ? (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setZoomed(true);
                        }
                      }
                    : undefined
                }
                aria-label={mainCover ? `Enlarge preview of ${product.name}` : undefined}
                className={`noise sheen relative aspect-[4/3] overflow-hidden rounded-xl shadow-[inset_0_0_0_1px_rgba(13,14,28,0.06),inset_0_1px_6px_rgba(13,14,28,0.12)] ${
                  mainCover ? "cursor-zoom-in" : ""
                }`}
                style={{ background: product.color }}
              >
                {mainCover && (
                  <img
                    src={mainCover}
                    alt={product.name}
                    className="absolute inset-0 h-full w-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                )}
                <span className="absolute left-3 top-3 z-10 rounded-full bg-white/85 px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-ink shadow-soft backdrop-blur-sm">
                  {product.count}
                </span>
                {mainCover && (
                  <span className="absolute right-3 top-3 z-10 rounded-full bg-ink/75 px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-widest text-white shadow-soft backdrop-blur-sm">
                    ⤢ Click to enlarge
                  </span>
                )}
                <span className="absolute bottom-3 right-3 z-10 rotate-[-4deg] rounded-lg bg-ink/85 px-2.5 py-1 font-mono text-lg font-bold text-white shadow-soft backdrop-blur-sm">
                  {product.format}
                </span>
              </div>

              {/* Thumbnail strip — flip through every cover image */}
              {gallery.length > 1 && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {gallery.map((src, i) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setActiveCover(i)}
                      aria-label={`View cover ${i + 1}`}
                      className={`h-14 w-16 overflow-hidden rounded-lg shadow-soft transition-all ${
                        i === activeCover
                          ? "ring-2 ring-cobalt ring-offset-1"
                          : "opacity-70 hover:opacity-100"
                      }`}
                    >
                      <img src={src} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Info */}
          <div className="flex flex-col">
            <div className="flex flex-wrap items-center gap-3">
              <p className="font-mono text-[11px] uppercase tracking-widest text-cobalt">
                {product.category} · by {product.creator}
              </p>
              <a href="#reviews" className="flex items-center gap-1.5 hover:opacity-80">
                <StarRating value={product.rating || 0} size="h-3.5 w-3.5" />
                <span className="font-mono text-[11px] font-bold text-ink/60">
                  {product.reviewCount > 0
                    ? `${product.rating.toFixed(1)} (${product.reviewCount})`
                    : "No reviews yet"}
                </span>
              </a>
            </div>
            <h1 className="display-tight mt-3 text-[clamp(2rem,5vw,3.4rem)] uppercase">
              {product.name}
            </h1>

            <div className="mt-5 flex items-baseline gap-3">
              <span className="display-tight text-4xl sm:text-5xl">
                {formatStorefrontPrice(product, displayCurrency)}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-widest text-ink/45">
                {product.size} · digital download
              </span>
            </div>

            {product.blurb && (
              <p className="mt-6 text-base leading-relaxed text-ink/65">{product.blurb}</p>
            )}

            <Link to="/about#licenses" className="mt-3 self-start text-sm text-cobalt underline">
              File licenses and usage terms
            </Link>

            {owned ? (
              <>
                <Link
                  to="/account"
                  className="mt-8 inline-block w-full rounded-full bg-mint py-4 text-center font-mono text-xs font-bold uppercase tracking-widest text-ink shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:shadow-float sm:w-auto sm:px-10"
                >
                  ✓ You own this — download in your library
                </Link>
                <p className="mt-3 font-mono text-[10px] uppercase tracking-widest text-ink/40">
                  Already purchased · available in your library
                </p>
              </>
            ) : (
              <>
                <Link to="/checkout" state={{ directProduct: product }}
                  className="btn-gradient mt-8 rounded-full py-4 text-center font-mono text-xs font-bold uppercase tracking-widest text-white">
                  {product.price === 0 ? "Get free download" : "Buy now"}
                </Link>
                <button
                  type="button"
                  onClick={handleAdd}
                  className={`mt-2 w-full rounded-full py-4 font-mono text-xs font-bold uppercase tracking-widest transition-all duration-300 sm:w-auto sm:px-10 ${
                    inCart ? "bg-mint text-ink shadow-soft" : "bg-white text-cobalt"
                  }`}
                >
                  {inCart ? "✓ In cart — view cart" : "Add to cart"}
                </button>
                <p className="mt-3 font-mono text-[10px] uppercase tracking-widest text-ink/40">
                  {product.price === 0 ? "Free digital download" : "Instant download after payment"}
                </p>
              </>
            )}

            {/* What's inside — a summary that opens the full list in a modal, so
                a product with lots of files doesn't stretch the whole page. */}
            <div className="mt-10">
              <h2 className="font-mono text-[11px] font-bold uppercase tracking-widest text-ink/50">
                What's inside
              </h2>
              {product.files.length === 0 ? (
                <p className="mt-3 text-sm text-ink/50">File list coming soon.</p>
              ) : (
                <button
                  type="button"
                  onClick={() => setFilesOpen(true)}
                  className="mt-4 flex w-full items-center justify-between gap-3 rounded-2xl bg-white px-5 py-4 text-left shadow-soft transition-colors hover:bg-paper/50"
                >
                  <span>
                    <span className="block text-sm font-bold">
                      {product.files.length} file{product.files.length === 1 ? "" : "s"} ·{" "}
                      {product.size}
                    </span>
                    <span className="mt-0.5 block font-mono text-[10px] uppercase tracking-widest text-ink/40">
                      Click to see the full list
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-[11px] font-bold uppercase tracking-widest text-cobalt">
                    View files →
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Reviews */}
        <div id="reviews" className="mt-16 scroll-mt-20">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-cobalt">
            Ratings &amp; reviews
          </p>
          <h2 className="display-tight mt-2 text-[clamp(1.8rem,5vw,2.8rem)] uppercase">
            What buyers say.
          </h2>
          <ReviewsSection slug={product.slug} />
        </div>

        {/* Related products — same category, highest-rated first */}
        {related.length > 0 && (
          <div className="mt-16">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-cobalt">
              Keep browsing
            </p>
            <h2 className="display-tight mt-2 text-[clamp(1.8rem,5vw,2.8rem)] uppercase">
              Related products.
            </h2>
            <div className="mt-6 grid auto-rows-fr grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3">
              {related.map((p) => (
                <div key={p.id} className="h-full">
                  <ProductCard product={p} />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {zoomed && mainCover && (
        <Lightbox
          images={gallery}
          index={activeCover}
          alt={product.name}
          onIndexChange={setActiveCover}
          onClose={() => setZoomed(false)}
        />
      )}

      {/* Full file list in a modal */}
      {filesOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Files in ${product.name}`}
          onClick={() => setFilesOpen(false)}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/70 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-float"
          >
            <div className="flex items-center justify-between gap-3 border-b border-ink/5 px-5 py-3.5">
              <span className="min-w-0 truncate font-mono text-[11px] font-bold uppercase tracking-widest text-ink/60">
                Files — {product.count}
              </span>
              <button
                type="button"
                onClick={() => setFilesOpen(false)}
                aria-label="Close"
                className="shrink-0 font-mono text-lg text-ink/40 hover:text-ink"
              >
                ✕
              </button>
            </div>
            <div className="max-h-[70vh] divide-y divide-ink/5 overflow-y-auto">
              {product.files.map((f) => (
                <div key={f.id} className="flex items-center gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-mono text-sm text-ink">{f.filename}</p>
                    <p className="font-mono text-[10px] uppercase tracking-widest text-ink/40">
                      {f.mimetype} · {formatSize(f.size_bytes)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function NotFound() {
  return (
    <div className="grid min-h-svh place-items-center px-4 pt-14">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-desk">
        <div className="flex items-center gap-1.5 border-b border-ink/5 px-3 py-2.5">
          <span className="flex gap-1" aria-hidden="true">
            <i className="h-2 w-2 rounded-full bg-coral" />
            <i className="h-2 w-2 rounded-full bg-[#ffc24a]" />
            <i className="h-2 w-2 rounded-full bg-mint" />
          </span>
          <span className="font-mono text-[10px] text-ink/40">404.txt</span>
        </div>
        <div className="p-8 text-center">
          <p className="font-display text-2xl font-bold">Product not found.</p>
          <p className="mt-2 text-sm text-ink/60">
            It may have been unpublished or removed.
          </p>
          <Link
            to="/products"
            className="btn-gradient mt-6 inline-block rounded-full px-5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-widest text-white"
          >
            Browse all files
          </Link>
        </div>
      </div>
    </div>
  );
}
