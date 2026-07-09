import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { publicApi } from "../../lib/api.js";
import { toDisplayProduct } from "../../lib/products.js";
import ProductCard from "../ProductCard.jsx";

/** Home section: the highest-rated products, up to 8, four per row. */
export default function TopRated() {
  const scope = useRef(null);
  const [products, setProducts] = useState([]);

  useEffect(() => {
    publicApi
      .listProducts()
      .then((list) => {
        const ranked = list
          .map(toDisplayProduct)
          // Highest average first; more reviews breaks a tie, then newest.
          .sort((a, b) => (b.rating || 0) - (a.rating || 0) || b.reviewCount - a.reviewCount)
          .slice(0, 8);
        setProducts(ranked);
      })
      .catch(() => setProducts([]));
  }, []);

  useGSAP(
    () => {
      const cards = gsap.utils.toArray(".top-rated-card");
      if (!cards.length) return;
      gsap.fromTo(
        cards,
        { y: 50, opacity: 0 },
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
    { scope, dependencies: [products.length] }
  );

  if (products.length === 0) return null;

  return (
    <section ref={scope} className="border-y border-ink/5 bg-white/50">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-cobalt">
              Buyer favorites
            </p>
            <h2 className="display-tight mt-4 text-[clamp(2.4rem,6vw,4.5rem)] uppercase">
              Top rated.
            </h2>
          </div>
          <Link
            to="/products"
            className="font-mono text-xs font-bold uppercase tracking-widest underline decoration-cobalt decoration-2 underline-offset-8 transition-colors hover:text-cobalt"
          >
            See all products →
          </Link>
        </div>

        <div className="mt-10 grid auto-rows-fr grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {products.map((p) => (
            <div key={p.id} className="top-rated-card h-full">
              <ProductCard product={p} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
