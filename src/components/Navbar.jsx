import { useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { useCart } from "../context/CartContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { API_BASE } from "../lib/api.js";
import { Cart, User } from "./Icons.jsx";
import ThemeToggle from "./ThemeToggle.jsx";

function initialsOf(user) {
  const name = (user?.full_name || "").trim();
  if (name) {
    const parts = name.split(/\s+/);
    return (parts[0][0] + (parts[1]?.[0] || "")).toUpperCase();
  }
  return (user?.email?.[0] || "?").toUpperCase();
}

function Avatar({ user }) {
  const src = user?.avatar_url ? `${API_BASE}${user.avatar_url}` : null;
  return (
    <span className="grid h-8 w-8 place-items-center overflow-hidden rounded-full bg-cobalt font-mono text-[11px] font-bold text-white shadow-soft ring-2 ring-white transition-transform duration-300 hover:scale-105">
      {src ? (
        <img src={src} alt="" className="h-full w-full object-cover" />
      ) : (
        initialsOf(user)
      )}
    </span>
  );
}

export default function Navbar() {
  const { items, open } = useCart();
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const barRef = useRef(null);
  const pctRef = useRef(null);
  const rootRef = useRef(null);
  const [query, setQuery] = useState("");

  useGSAP(
    () => {
      // Page-wide "download meter": scroll progress rendered as a loading bar
      const st = ScrollTrigger.create({
        start: 0,
        end: "max",
        onUpdate: (self) => {
          const pct = Math.round(self.progress * 100);
          if (barRef.current) barRef.current.style.width = `${pct}%`;
          if (pctRef.current) pctRef.current.textContent = `${String(pct).padStart(3, "0")}%`;
        },
      });
      return () => st.kill();
    },
    { dependencies: [pathname], scope: rootRef }
  );

  const submitSearch = (e) => {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/products?q=${encodeURIComponent(q)}` : "/products");
    setQuery("");
  };

  const linkClass = ({ isActive }) =>
    `font-mono text-[11px] tracking-widest uppercase px-1 py-0.5 transition-colors ${
      isActive ? "text-cobalt underline underline-offset-4" : "text-ink/55 hover:text-ink"
    }`;

  return (
    <header ref={rootRef} className="fixed inset-x-0 top-0 z-50">
      <div className="border-b border-ink/5 bg-white/70 shadow-[0_1px_24px_rgba(13,14,28,0.05)] backdrop-blur-xl">
        <nav className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-3 sm:gap-4 sm:px-6">
          <Link to="/" className="font-mono text-sm font-bold tracking-tight text-ink">
            vel<span className="text-cobalt">vault</span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden items-center gap-4 sm:flex">
            <NavLink to="/" end className={linkClass}>
              Home
            </NavLink>
            <NavLink to="/products" className={linkClass}>
              Products
            </NavLink>
          </div>

          {/* Mobile nav — Home + Products (was Products only) */}
          <div className="flex items-center gap-3 sm:hidden">
            <NavLink to="/" end className={linkClass}>
              Home
            </NavLink>
            <NavLink to="/products" className={linkClass}>
              Products
            </NavLink>
          </div>

          <form onSubmit={submitSearch} className="ml-auto hidden md:block">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="search files…"
              aria-label="Search products"
              className="w-44 rounded-full bg-white px-3.5 py-1.5 font-mono text-[11px] text-ink shadow-soft outline-none transition-all placeholder:text-ink/35 focus:w-56 focus:ring-2 focus:ring-cobalt/25"
            />
          </form>

          {/* Scroll meter is a desktop nicety — it just crowds a phone header */}
          <span ref={pctRef} className="hidden font-mono text-[11px] text-ink/30 md:block" aria-hidden="true">
            000%
          </span>

          <ThemeToggle className="ml-auto md:ml-0" />

          {!isAuthenticated && (
            <NavLink
              to="/login"
              className="hidden rounded-full px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-widest text-ink/60 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:text-cobalt sm:block"
              style={{ background: "var(--surface-raised)" }}
            >
              Log in
            </NavLink>
          )}

          <button
            type="button"
            onClick={open}
            aria-label={`Cart, ${items.length} item${items.length === 1 ? "" : "s"}`}
            className="relative grid h-9 w-9 place-items-center rounded-full text-ink/70 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:text-cobalt"
            style={{ background: "var(--surface-raised)" }}
          >
            <Cart className="h-[18px] w-[18px]" />
            {items.length > 0 && (
              <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-coral px-1 font-mono text-[10px] font-bold text-white shadow-soft">
                {items.length}
              </span>
            )}
          </button>

          {isAuthenticated ? (
            <NavLink to="/account" aria-label="Your account" title="Your account">
              <Avatar user={user} />
            </NavLink>
          ) : (
            <NavLink
              to="/login"
              aria-label="Log in"
              className="text-ink/55 transition-colors hover:text-ink sm:hidden"
            >
              <User className="h-5 w-5" />
            </NavLink>
          )}
        </nav>
        <div className="h-[2px] w-full bg-ink/5">
          <div
            ref={barRef}
            className="h-full w-0 bg-cobalt transition-[width] duration-150 ease-out"
          />
        </div>
      </div>
    </header>
  );
}
