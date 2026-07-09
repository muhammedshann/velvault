import { useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

const ITEMS = [
  {
    q: "What do I get after paying?",
    a: "Your files are ready the second payment clears — they land in “My purchases” in your account, with a receipt in your inbox. Re-download them anytime, forever.",
  },
  {
    q: "Can I use the files commercially?",
    a: "Yes. Purchases come with a standard commercial license for personal and client work. The full terms are on the About page — in plain words, use the files in your projects, just don't resell them as-is.",
  },
  {
    q: "What if a file is broken or not as described?",
    a: "Tell us within 7 days and you get your money back. Corrupt archives, missing files or misleading previews are always refunded, no argument.",
  },
  {
    q: "How do I pay, and is it safe?",
    a: "Cards and UPI through Razorpay's encrypted checkout, charged in ₹. We never see your card details — and every file on the store is virus-scanned before it can be sold.",
  },
];

export default function FAQ() {
  const scope = useRef(null);
  const [openIndex, setOpenIndex] = useState(0);

  useGSAP(
    () => {
      gsap.fromTo(
        ".faq-item",
        { y: 30, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.6,
          ease: "power3.out",
          stagger: 0.07,
          scrollTrigger: { trigger: scope.current, start: "top 75%" },
        }
      );
    },
    { scope }
  );

  return (
    <section ref={scope}>
      <div className="mx-auto max-w-4xl px-4 py-20 sm:px-6 sm:py-28">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-cobalt">
          Fine print, printed large
        </p>
        <h2 className="display-tight mt-4 text-[clamp(2.4rem,6vw,4rem)] uppercase">
          Questions, answered.
        </h2>

        <div className="mt-10 space-y-3">
          {ITEMS.map((item, i) => {
            const isOpen = openIndex === i;
            return (
              <div
                key={item.q}
                data-open={isOpen}
                className={`faq-item rounded-2xl bg-white px-5 shadow-soft transition-all duration-300 ${
                  isOpen ? "shadow-desk" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? -1 : i)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center gap-4 py-5 text-left"
                >
                  <span className="font-mono text-xs font-bold text-cobalt">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="flex-1 font-display text-lg font-bold sm:text-xl">
                    {item.q}
                  </span>
                  <span
                    className={`font-mono text-xl text-ink/50 transition-transform duration-300 ${
                      isOpen ? "rotate-45 text-coral" : ""
                    }`}
                    aria-hidden="true"
                  >
                    +
                  </span>
                </button>
                <div className="faq-answer">
                  <div>
                    <p className="max-w-2xl pb-6 pl-9 text-sm leading-relaxed text-ink/60">
                      {item.a}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
