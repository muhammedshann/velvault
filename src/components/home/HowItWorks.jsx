import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger);

const STEPS = [
  {
    n: "01",
    title: "Search",
    body: "Type what you need. Filter by format, category and price — every file shows exactly what's inside before you pay.",
  },
  {
    n: "02",
    title: "Pay",
    body: "Checkout in seconds with cards, UPI or wallets. No account required, no subscription hiding in the fine print.",
  },
  {
    n: "03",
    title: "Download",
    body: "Download on the confirmation page or use the links in your receipt within seven days. Verify the checkout email on an account for library access.",
  },
];

export default function HowItWorks() {
  const scope = useRef(null);
  const counterRef = useRef(null);
  const barRef = useRef(null);

  useGSAP(
    () => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const steps = gsap.utils.toArray(".hiw-step");

      if (reduced) return;

      const mm = gsap.matchMedia();

      // Desktop: pin the section and scrub a "download" from 0 → 100%
      mm.add("(min-width: 768px)", () => {
        gsap.set(steps, { opacity: 0.25 });
        const counter = { v: 0 };

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: scope.current,
            start: "top top",
            end: "+=2200",
            pin: true,
            scrub: 0.8,
          },
        });

        tl.to(barRef.current, { width: "100%", duration: 3, ease: "none" }, 0)
          .to(
            counter,
            {
              v: 100,
              duration: 3,
              ease: "none",
              onUpdate: () => {
                if (counterRef.current)
                  counterRef.current.textContent = String(Math.round(counter.v)).padStart(3, "0");
              },
            },
            0
          );

        steps.forEach((step, i) => {
          tl.to(step, { opacity: 1, x: 0, duration: 0.45 }, i * 0.95);
          if (i < steps.length - 1) tl.to(step, { opacity: 0.25, duration: 0.35 }, i * 0.95 + 0.85);
        });

        tl.fromTo(
          ".hiw-badge",
          { scale: 0, rotate: -14 },
          { scale: 1, rotate: -5, duration: 0.4, ease: "back.out(2.2)" },
          2.75
        );
      });

      // Mobile: no pin, just honest staggered reveals
      mm.add("(max-width: 767px)", () => {
        gsap.set(".hiw-badge", { scale: 1, rotate: -5 });
        gsap.fromTo(
          steps,
          { y: 36, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.6,
            ease: "power3.out",
            stagger: 0.15,
            scrollTrigger: { trigger: scope.current, start: "top 65%" },
          }
        );
        gsap.to(barRef.current, {
          width: "100%",
          ease: "none",
          scrollTrigger: {
            trigger: scope.current,
            start: "top 60%",
            end: "bottom 80%",
            scrub: true,
            onUpdate: (self) => {
              if (counterRef.current)
                counterRef.current.textContent = String(Math.round(self.progress * 100)).padStart(3, "0");
            },
          },
        });
      });
    },
    { scope }
  );

  return (
    <section ref={scope}>
      <div className="mx-auto flex min-h-svh max-w-7xl flex-col justify-center px-4 py-20 sm:px-6">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-cobalt">
          How it works — three steps, about forty seconds
        </p>

        <div className="mt-8 grid items-center gap-12 md:grid-cols-2">
          <div>
            <h2 className="display-tight text-[clamp(2.4rem,5.5vw,4.2rem)] uppercase">
              From search to yours.
            </h2>

            <div className="mt-10 flex items-baseline gap-3">
              <span
                ref={counterRef}
                className="display-tight text-[clamp(5rem,12vw,9rem)] tabular-nums"
                aria-hidden="true"
              >
                000
              </span>
              <span className="font-mono text-3xl font-bold text-cobalt">%</span>
            </div>

            <div className="mt-4 h-4 w-full overflow-hidden rounded-full bg-white shadow-[inset_0_2px_6px_rgba(13,14,28,0.1),0_0_0_1px_rgba(13,14,28,0.05)]">
              <div
                ref={barRef}
                className="h-full w-0 rounded-full bg-cobalt shadow-[0_0_16px_rgba(36,36,232,0.45)]"
              />
            </div>

            <div className="mt-8">
              <span className="hiw-badge inline-block rounded-xl bg-coral px-4 py-2 font-mono text-xs font-bold uppercase tracking-widest text-white shadow-desk">
                ✓ One-time purchase
              </span>
            </div>
          </div>

          <ol className="relative space-y-6">
            <span
              className="absolute bottom-8 left-[26px] top-8 w-px border-l border-dashed border-ink/12"
              aria-hidden="true"
            />
            {STEPS.map((step) => (
              <li key={step.n} className="hiw-step relative flex gap-5 rounded-2xl bg-white p-5 shadow-soft">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-cobalt font-mono text-sm font-bold text-white shadow-soft">
                  {step.n}
                </span>
                <div>
                  <h3 className="font-display text-xl font-bold uppercase">
                    {step.title}
                  </h3>
                  <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-ink/60">
                    {step.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
