import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { useStorefrontCurrency } from "../context/StorefrontCurrencyContext.jsx";
import { formatStorefrontPrice } from "../lib/products.js";
import StarRating from "./StarRating.jsx";

/**
 * A product as a compact little OS window on paper: chrome strip, solid-color
 * "preview" print, mono metadata. The preview + title link to the detail page.
 */
export default function ProductCard({ product }) {
  const { add, has, open } = useCart();
  const { hasPurchased } = useAuth();
  const displayCurrency = useStorefrontCurrency();
  const toast = useToast();
  const owned = hasPurchased(product.id);
  const inCart = has(product.id);
  const preview = product.color || product.gradient;
  const filename = `${product.slug || product.id}${(product.format || "").toLowerCase()}`;
  const detailPath = `/products/${product.slug}`;

  const handleAdd = () => {
    if (inCart) {
      open();
      return;
    }
    add(product);
    toast(`Added “${product.name}” to your cart`);
  };

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-desk transition-all duration-300 hover:-translate-y-1 hover:shadow-float">
      <div className="flex items-center gap-1.5 px-3 pb-0.5 pt-2">
        <span className="flex gap-1" aria-hidden="true">
          <i className="h-1.5 w-1.5 rounded-full bg-coral/80" />
          <i className="h-1.5 w-1.5 rounded-full bg-[#ffc24a]/80" />
          <i className="h-1.5 w-1.5 rounded-full bg-mint" />
        </span>
        <span className="truncate font-mono text-[9px] text-ink/40">{filename}</span>
      </div>

      {/* Matted preview — solid single color, links to detail */}
      <div className="px-2">
        <Link
          to={detailPath}
          className="noise sheen relative block aspect-[3/2] overflow-hidden rounded-lg shadow-[inset_0_0_0_1px_rgba(13,14,28,0.06),inset_0_1px_6px_rgba(13,14,28,0.12)] sm:aspect-[4/3]"
          style={{ background: preview }}
          aria-label={product.name}
        >
          <div
            className="absolute inset-0 transition-transform duration-500 ease-out group-hover:scale-[1.06]"
            style={{ background: preview }}
          />
          {product.previewUrl && (
            <img
              src={product.previewUrl}
              alt={product.name}
              loading="lazy"
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
          )}
          <span className="absolute left-2 top-2 z-10 rounded-full bg-white/85 px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-ink shadow-soft backdrop-blur-sm">
            {product.count}
          </span>
          <span className="absolute bottom-2 right-2 z-10 rounded-md bg-ink/85 px-2 py-0.5 font-mono text-xs font-bold text-white shadow-soft backdrop-blur-sm">
            {product.format}
          </span>
        </Link>
      </div>

      <div className="flex flex-1 flex-col gap-1 p-2.5 sm:gap-1.5 sm:p-3">
        <Link to={detailPath} className="flex flex-col gap-0.5 sm:gap-1">
          <p className="truncate font-mono text-[9px] uppercase tracking-widest text-cobalt">
            {product.category}
          </p>
          <h3 className="line-clamp-1 font-display text-sm font-bold leading-tight transition-colors group-hover:text-cobalt sm:text-base">
            {product.name}
          </h3>
        </Link>
        <p className="flex items-center gap-1.5">
          <StarRating value={product.rating || 0} size="h-3 w-3" />
          <span className="font-mono text-[9px] uppercase tracking-widest text-ink/45">
            {product.reviewCount > 0 ? `${product.rating.toFixed(1)} (${product.reviewCount})` : "No reviews"}
          </span>
        </p>

        {/* Price + button on ONE row (keeps the card short on phones too) */}
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-ink/6 pt-2 sm:pt-2.5">
          <span className="font-display text-base font-bold sm:text-lg">
            {formatStorefrontPrice(product, displayCurrency)}
          </span>
          {owned ? (
            <Link
              to="/account"
              className="shrink-0 rounded-full bg-mint px-2.5 py-1.5 font-mono text-[9px] font-bold uppercase tracking-widest text-ink shadow-soft sm:px-3 sm:text-[10px]"
            >
              ✓ Owned
            </Link>
          ) : (
            <button
              type="button"
              onClick={handleAdd}
              className={`shrink-0 rounded-full px-2.5 py-1.5 font-mono text-[9px] font-bold uppercase tracking-widest transition-all duration-300 sm:px-3 sm:text-[10px] ${
                inCart ? "bg-mint text-ink shadow-soft" : "btn-gradient text-white"
              }`}
            >
              {inCart ? "✓ In cart" : "Add to cart"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
