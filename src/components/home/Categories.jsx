import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { CATEGORIES } from "../../data/products.js";
import { publicApi } from "../../lib/api.js";
import { toDisplayProduct } from "../../lib/products.js";
import { ImageIcon, Play, FileText, Music, Layout } from "../Icons.jsx";

const ICONS = { image: ImageIcon, play: Play, file: FileText, music: Music, layout: Layout };

// Resting-state colour behind each shelf's hover image, by category.
const CAT_COLOR = {
  Images: "#5b7cfa",
  Video: "#1899a8",
  Documents: "#b3a074",
  Audio: "#4a2f7f",
  Templates: "#ff5a3c",
};

export default function Categories() {
  const scope = useRef(null);
  // category key -> a representative cover image URL from a real product
  const [catImage, setCatImage] = useState({});
  // category key -> how many real products live on that shelf
  const [catCount, setCatCount] = useState(null);

  useEffect(() => {
    publicApi
      .listProducts()
      .then((list) => {
        const images = {};
        const counts = {};
        for (const raw of list) {
          const d = toDisplayProduct(raw);
          counts[d.category] = (counts[d.category] || 0) + 1;
          if (d.previewUrl && !images[d.category]) images[d.category] = d.previewUrl;
        }
        setCatImage(images);
        setCatCount(counts);
      })
      .catch(() => {
        setCatImage({});
        setCatCount({});
      });
  }, []);

  useGSAP(
    () => {
      gsap.fromTo(
        ".cat-row",
        { y: 44, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.7,
          ease: "power3.out",
          stagger: 0.08,
          scrollTrigger: { trigger: scope.current, start: "top 70%" },
        }
      );
    },
    { scope }
  );

  return (
    <section ref={scope} className="text-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-cobalt px-6 py-16 shadow-float sm:px-12 sm:py-20">
          <div
            className="pointer-events-none absolute -top-32 right-[10%] h-[26rem] w-[26rem] rounded-full bg-[#b06cff]/40 blur-[130px]"
            aria-hidden="true"
          />
          <div className="dot-grid-light pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
          <div className="relative">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-white/60">
          What's on the shelves
        </p>
        <h2 className="display-tight mt-4 max-w-3xl text-[clamp(2.4rem,6vw,4.5rem)] uppercase">
          Five shelves. One checkout.
        </h2>

        <div className="mt-12 border-t border-white/15">
          {CATEGORIES.map((cat) => {
            const img = catImage[cat.key];
            const n = catCount?.[cat.key] || 0;
            return (
              <Link
                key={cat.key}
                to={`/products?cat=${cat.key}`}
                className="cat-row group flex items-center gap-4 rounded-xl border-b border-white/15 px-3 py-6 transition-all duration-300 hover:bg-white hover:text-cobalt hover:shadow-float sm:gap-8"
              >
                <span
                  className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-white/15 bg-white/10 text-white transition-colors duration-300 group-hover:border-cobalt/20 group-hover:bg-cobalt/10 group-hover:text-cobalt"
                  aria-hidden="true"
                >
                  {(() => {
                    const Icon = ICONS[cat.icon];
                    return <Icon className="h-5 w-5" />;
                  })()}
                </span>
                <span className="hidden font-mono text-[11px] uppercase tracking-widest text-white/50 group-hover:text-cobalt/60 sm:block">
                  {catCount === null ? "…" : `${n} file${n === 1 ? "" : "s"}`}
                </span>
                <span className="display-tight flex-1 text-[clamp(1.8rem,4.5vw,3.4rem)] uppercase">
                  {cat.label}
                </span>
                <span className="hidden max-w-52 text-sm leading-snug text-white/60 group-hover:text-cobalt/70 md:block">
                  {cat.blurb}
                </span>
                <span
                  className="cat-swatch relative hidden h-14 w-24 shrink-0 overflow-hidden rounded-lg shadow-soft sm:block"
                  style={{ background: CAT_COLOR[cat.key] || "#5b7cfa" }}
                  aria-hidden="true"
                >
                  {img && (
                    <img
                      src={img}
                      alt=""
                      loading="lazy"
                      className="absolute inset-0 h-full w-full scale-105 object-cover opacity-0 transition-all duration-300 group-hover:scale-100 group-hover:opacity-100"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  )}
                </span>
                <span className="font-mono text-2xl transition-transform duration-300 group-hover:translate-x-2">
                  →
                </span>
              </Link>
            );
          })}
          </div>
        </div>
      </div>
      </div>
    </section>
  );
}
