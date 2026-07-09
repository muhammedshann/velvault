import { Link } from "react-router-dom";
import { CATEGORIES } from "../data/products.js";

export default function Footer() {
  return (
    <footer className="border-t border-white/8 bg-[#04050f] text-paper">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Support strip — compact, one line on desktop */}
        <div className="mb-5 flex flex-col gap-2.5 rounded-xl border border-paper/10 bg-white/5 px-4 py-3 sm:mb-6 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5 sm:py-3.5">
          <p className="text-[12px] text-paper/70 sm:text-[13px]">
            <span className="font-bold text-paper">Questions?</span> Payments, downloads, refunds,
            licenses — ask about any of it.
          </p>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Link
              to="/support"
              className="rounded-full bg-cobalt px-4 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-white transition-colors hover:bg-[#1a1acc]"
            >
              Chat with support →
            </Link>
            <Link
              to="/about#how-to-buy"
              className="rounded-full border border-white/15 px-4 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-paper/70 transition-colors hover:border-glint/50 hover:text-white"
            >
              How buying works
            </Link>
          </div>
        </div>

        {/* Phones: brand + contact span both columns, Shop & Platform sit side
            by side (halves the footer height); wider layouts unchanged. */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:gap-6 md:grid-cols-[1.3fr_1fr_1fr_1fr]">
          <div className="col-span-2 md:col-span-1">
            <p className="font-mono text-base font-bold">
              vel<span className="text-glint">vault</span>
            </p>
            <p className="mt-1 max-w-xs text-[12px] leading-snug text-paper/55 sm:mt-1.5 sm:text-[13px]">
              The market for everything downloadable. Pay once, download instantly, keep forever.
            </p>
          </div>

          <nav aria-label="Shop">
            <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-paper/40">Shop</p>
            <ul className="space-y-1 text-[12px] sm:text-[13px]">
              <li>
                <Link to="/products" className="transition-colors hover:text-coral">
                  All products
                </Link>
              </li>
              {CATEGORIES.map((c) => (
                <li key={c.key}>
                  <Link to={`/products?cat=${c.key}`} className="transition-colors hover:text-coral">
                    {c.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Platform">
            <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-paper/40">
              Platform
            </p>
            <ul className="space-y-1 text-[12px] text-paper/80 sm:text-[13px]">
              <li>
                <Link to="/about" className="transition-colors hover:text-coral">
                  About
                </Link>
              </li>
              <li>
                <Link to="/about#licenses" className="transition-colors hover:text-coral">
                  Licenses
                </Link>
              </li>
              <li>
                <Link to="/about#terms" className="transition-colors hover:text-coral">
                  Terms of use
                </Link>
              </li>
              <li>
                <Link to="/about#refunds" className="transition-colors hover:text-coral">
                  Refund policy
                </Link>
              </li>
              <li>
                <Link to="/about#privacy" className="transition-colors hover:text-coral">
                  Privacy
                </Link>
              </li>
            </ul>
          </nav>

          <div className="col-span-2 md:col-span-1">
            <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-paper/40">
              Contact
            </p>
            <a
              href="mailto:support@velvault.com"
              className="font-mono text-[12px] transition-colors hover:text-coral sm:text-[13px]"
            >
              support@velvault.com
            </a>
            <p className="mt-1 text-[12px] text-paper/55 sm:text-[13px]">
              Replies within 24 hours, every day.
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-col items-center gap-1 border-t border-paper/10 pt-3 text-center sm:mt-6 sm:flex-row sm:justify-between sm:gap-2 sm:pt-4 sm:text-left">
          <p className="font-mono text-[10px] uppercase tracking-widest text-paper/35">
            © 2026 VELVAULT — files for everyone
          </p>
          <p className="font-mono text-[10px] uppercase tracking-widest text-paper/35">
            Made of pixels, sold as bytes
          </p>
        </div>
      </div>
    </footer>
  );
}
