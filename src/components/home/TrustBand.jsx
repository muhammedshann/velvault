import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { TRUST } from "../../data/products.js";
import { Zap, Shield, Refresh, CheckCircle } from "../Icons.jsx";

const ICONS = { zap: Zap, shield: Shield, refresh: Refresh, check: CheckCircle };

export default function TrustBand() {
  const scope = useRef(null);

  useGSAP(
    () => {
      gsap.fromTo(
        ".trust-card",
        { y: 32, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.6,
          ease: "power3.out",
          stagger: 0.08,
          scrollTrigger: { trigger: scope.current, start: "top 80%" },
        }
      );
    },
    { scope }
  );

  return (
    <section ref={scope} aria-label="Why buy on VELVAULT">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST.map((item) => {
            const Icon = ICONS[item.icon];
            return (
              <div
                key={item.title}
                className="trust-card group flex items-start gap-4 rounded-2xl bg-white p-5 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-float"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-cobalt/8 text-cobalt transition-colors duration-300 group-hover:bg-cobalt group-hover:text-white">
                  <Icon className="h-5 w-5" />
                </span>
                <span>
                  <span className="block font-display text-[15px] font-bold">
                    {item.title}
                  </span>
                  <span className="mt-1 block text-[13px] leading-snug text-ink/55">
                    {item.body}
                  </span>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
