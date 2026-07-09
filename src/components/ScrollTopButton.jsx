import { useEffect, useState } from "react";

/** Floating "back to top" button — appears once the page has been scrolled. */
export default function ScrollTopButton() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 600);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!show) return null;
  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      aria-label="Back to top"
      className="toast-in fixed bottom-5 left-5 z-[90] grid h-10 w-10 place-items-center rounded-full font-mono text-sm font-bold text-ink/60 shadow-desk transition-all duration-300 hover:-translate-y-1 hover:text-cobalt"
      style={{ background: "var(--surface-raised)" }}
    >
      ↑
    </button>
  );
}
