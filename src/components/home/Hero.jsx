import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import gsap from "gsap";
import { Draggable } from "gsap/Draggable";
import { useGSAP } from "@gsap/react";
import { PRODUCTS } from "../../data/products.js";
import { publicApi } from "../../lib/api.js";
import { useStorefrontCurrency } from "../../context/StorefrontCurrencyContext.jsx";
import { formatStorefrontPrice, toDisplayProduct } from "../../lib/products.js";

gsap.registerPlugin(Draggable);

// Where each file "lands" on the desk. Mobile: a small shelf above the
// headline; md+: scattered across the right half, clear of the copy.
const SPOTS = [
  { pos: "top-[9%] left-[4%] w-24 md:top-[16%] md:left-[56%] md:w-44 lg:w-52", rotate: -6 },
  { pos: "hidden md:block md:top-[10%] md:left-[78%] md:w-40 lg:w-48", rotate: 8 },
  { pos: "top-[7%] left-[37%] w-24 md:top-[48%] md:left-[70%] md:w-44 lg:w-56", rotate: 4 },
  { pos: "hidden md:block md:top-[66%] md:left-[52%] md:w-40 lg:w-44", rotate: -8 },
  { pos: "top-[10%] left-[70%] w-24 md:top-[62%] md:left-[80%] md:w-40 lg:w-48", rotate: -3 },
];

// Fallback tiles shown only when there are no real products yet.
const FALLBACK_TILES = PRODUCTS.slice(0, 5).map((p) => ({
  key: p.id,
  name: p.name,
  slug: null,
  format: p.format,
  price: null,
  currency: null,
  color: p.gradient,
  previewUrl: null,
}));

function FileWindow({ tile, spot }) {
  const displayCurrency = useStorefrontCurrency();
  return (
    <div
      className={`file-window pointer-events-auto absolute cursor-grab active:cursor-grabbing ${spot.pos}`}
      style={{ rotate: `${spot.rotate}deg` }}
      data-name={tile.name}
      data-slug={tile.slug || ""}
    >
      <div className="file-inner overflow-hidden rounded-2xl border border-white/60 bg-white/90 shadow-desk backdrop-blur-md">
        <div className="flex items-center gap-1.5 border-b border-ink/8 bg-paper/70 px-2.5 py-2">
          <span className="flex gap-1" aria-hidden="true">
            <i className="h-2 w-2 rounded-full bg-coral/90" />
            <i className="h-2 w-2 rounded-full bg-[#ffc24a]/90" />
            <i className="h-2 w-2 rounded-full bg-mint/90" />
          </span>
          <span className="truncate font-mono text-[9px] text-ink/45">
            {(tile.slug || "file") + (tile.format || "").toLowerCase()}
          </span>
        </div>
        <div className="noise sheen relative aspect-[5/4]" style={{ background: tile.color }}>
          {tile.previewUrl && (
            <img
              src={tile.previewUrl}
              alt={tile.name}
              className="absolute inset-0 h-full w-full object-cover"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
          )}
          <span className="absolute bottom-2 left-2 z-10 rounded-md bg-ink/85 px-2 py-0.5 font-mono text-xs font-bold text-white shadow-soft backdrop-blur-sm">
            {tile.format}
          </span>
          {tile.price != null && (
            /* font-display, not font-mono — Space Mono has no ₹ glyph */
            <span className="absolute right-2 top-2 z-10 rounded-full bg-white/85 px-2 py-0.5 font-display text-[11px] font-bold shadow-soft backdrop-blur-sm">
              {formatStorefrontPrice(tile, displayCurrency)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Hero() {
  const scope = useRef(null);
  const deskRef = useRef(null);
  const navigate = useNavigate();
  // null = still loading; set exactly ONCE to real products (or the fallback).
  const [tiles, setTiles] = useState(null);
  const [productCount, setProductCount] = useState(null);

  useEffect(() => {
    publicApi
      .listProducts()
      .then((list) => {
        setProductCount(list.length);
        const real = list.slice(0, 5).map((p) => {
          const d = toDisplayProduct(p);
          return {
            key: d.id,
            name: d.name,
            slug: d.slug,
            format: d.format,
            price: d.price,
            usdPrice: d.usdPrice,
            currency: d.currency,
            color: d.color,
            previewUrl: d.previewUrl,
          };
        });
        setTiles(real.length ? real : FALLBACK_TILES);
      })
      .catch(() => setTiles(FALLBACK_TILES));
  }, []);

  // Headline + copy intro — runs ONCE on mount, independent of the tiles load,
  // so swapping in the real product tiles never replays or reverts it.
  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      gsap
        .timeline({ defaults: { ease: "power4.out" } })
        .fromTo(".hero-line > span", { yPercent: 115 }, { yPercent: 0, duration: 1, stagger: 0.12 })
        .fromTo(".hero-eyebrow", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.5 }, 0.15)
        .fromTo(
          ".hero-sub, .hero-cta, .hero-chips, .hero-stats",
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.6, stagger: 0.1 },
          0.5
        )
        .fromTo(".hero-hint", { opacity: 0 }, { opacity: 1, duration: 0.5 }, 1);
    },
    { scope }
  );

  // The files drop onto the desk — runs ONCE, when the tiles have loaded.
  useGSAP(
    () => {
      const cards = gsap.utils.toArray(".file-window");
      if (!cards.length) return; // tiles still loading

      const makeDraggable = () => {
        Draggable.create(cards, {
          bounds: deskRef.current,
          inertia: false,
          onClick: function () {
            const slug = this.target?.dataset?.slug;
            navigate(slug ? `/products/${slug}` : "/products");
          },
        });
      };

      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) {
        makeDraggable();
        return;
      }

      gsap.fromTo(
        cards,
        {
          y: () => -window.innerHeight * 1.1,
          rotation: (i) => SPOTS[i].rotate + gsap.utils.random(-40, 40),
        },
        { y: 0, rotation: 0, duration: 1.05, ease: "bounce.out", stagger: 0.09, onComplete: makeDraggable }
      );

      // Idle bob so the desk never feels frozen
      cards.forEach((card, i) => {
        gsap.to(card.querySelector(".file-inner"), {
          y: "+=9",
          rotation: i % 2 ? 1.4 : -1.4,
          duration: 2.4 + i * 0.25,
          yoyo: true,
          repeat: -1,
          ease: "sine.inOut",
          delay: 1.6,
        });
      });
    },
    { scope, dependencies: [tiles] }
  );

  return (
    <section
      ref={scope}
      className="relative flex min-h-svh flex-col overflow-hidden pt-14"
      aria-label="VELVAULT — the market for everything downloadable"
    >
      {/* Aurora mesh + engineering-paper grid behind the desk */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="absolute -top-40 right-[-8%] h-[38rem] w-[38rem] rounded-full bg-lilac/60 blur-[130px]" />
        <div className="absolute right-[30%] top-[-15%] h-[24rem] w-[24rem] rounded-full bg-cobalt/12 blur-[120px]" />
        <div className="absolute bottom-[-25%] left-[-10%] h-[30rem] w-[30rem] rounded-full bg-[#b06cff]/12 blur-[130px]" />
        <div className="absolute bottom-[5%] right-[18%] h-[18rem] w-[18rem] rounded-full bg-coral/10 blur-[110px]" />
      </div>
      {/* Desk area: files sit above the copy and can be dragged anywhere.
          The layer itself ignores pointers so text stays clickable. */}
      <div ref={deskRef} className="pointer-events-none absolute inset-0 z-30" aria-hidden="true">
        {(tiles || []).map((t, i) => (
          <FileWindow key={t.key} tile={t} spot={SPOTS[i]} />
        ))}
      </div>

      {/* Phones: start below the tile shelf (no overlap with the badge) and use
          tighter spacing; sm+ restores the centered, roomy desktop layout. */}
      <div className="pointer-events-none relative z-20 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-start px-4 pb-8 pt-40 sm:justify-center sm:px-6 sm:py-16">
        <p className="hero-eyebrow glass pointer-events-auto inline-flex w-fit items-center gap-2.5 rounded-full py-1.5 pl-3 pr-4">
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
          </span>
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-ink/70">
            {productCount === null
              ? "Store online"
              : `${productCount} file${productCount === 1 ? "" : "s"} online now`}
          </span>
          <span className="h-3 w-px bg-ink/15" aria-hidden="true" />
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-cobalt">
            Instant delivery
          </span>
        </p>

        <h1 className="display-tight mt-4 text-[clamp(2.6rem,11vw,8.5rem)] uppercase sm:mt-5">
          <span className="hero-line block overflow-hidden">
            <span className="block">Everything</span>
          </span>
          <span className="hero-line block overflow-hidden">
            <span className="block">
              download<span className="text-aurora">able.</span>
            </span>
          </span>
        </h1>

        <p className="hero-sub pointer-events-auto mt-4 max-w-md text-[15px] leading-relaxed text-ink/65 sm:mt-6 sm:text-lg">
          Images, footage, PDFs, samples and templates from independent creators. Pay once,
          download your files.
        </p>

        <form
          className="hero-cta pointer-events-auto mt-5 flex w-full max-w-xl items-center gap-2 rounded-full bg-white p-1.5 shadow-desk sm:mt-8 sm:p-2"
          onSubmit={(e) => {
            e.preventDefault();
            const q = e.currentTarget.elements.q.value.trim();
            navigate(q ? `/products?q=${encodeURIComponent(q)}` : "/products");
          }}
        >
          <span className="pl-3 text-ink/35" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4 w-4">
              <circle cx="11" cy="11" r="8" />
              <path d="M21 21l-4.3-4.3" />
            </svg>
          </span>
          <input
            name="q"
            type="search"
            placeholder="Try “gradient”, “drone footage”, “contract”…"
            aria-label="Search the catalog"
            className="min-w-0 flex-1 bg-transparent font-mono text-sm text-ink outline-none placeholder:text-ink/40"
          />
          <button
            type="submit"
            className="btn-gradient shrink-0 rounded-full px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-widest text-white sm:px-6 sm:py-3"
          >
            Search
          </button>
        </form>

        <div className="hero-chips pointer-events-auto mt-4 flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink/40">
            Browse:
          </span>
          {["Images", "Video", "Documents", "Audio", "Templates"].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => navigate(`/products?cat=${cat}`)}
              className="glass rounded-full px-3.5 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-ink/55 transition-all duration-300 hover:text-cobalt"
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="hero-stats pointer-events-auto mt-6 flex flex-wrap items-center gap-1.5 sm:mt-10 sm:gap-2.5">
          {[
            // no ₹ here — these chips render in Space Mono, which lacks the glyph
            "Virus-scanned files",
            "Secure UPI checkout",
            "Guest checkout",
          ].map((fact) => (
            <span
              key={fact}
              className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 font-mono text-[9px] font-bold uppercase tracking-widest text-ink/60 shadow-soft sm:gap-2 sm:px-4 sm:py-2 sm:text-[10px]"
            >
              <span className="grid h-4 w-4 place-items-center rounded-full bg-mint text-[9px] text-ink">
                ✓
              </span>
              {fact}
            </span>
          ))}
        </div>
      </div>

      <div className="hero-hint pointer-events-none relative z-20 mx-auto mb-6 hidden w-full max-w-7xl items-center justify-between px-4 sm:flex sm:px-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-ink/35">
          ( psst — the files are draggable )
        </p>
        <p className="hint-bob font-mono text-[11px] uppercase tracking-[0.25em] text-ink/35">
          scroll ↓
        </p>
      </div>
    </section>
  );
}
