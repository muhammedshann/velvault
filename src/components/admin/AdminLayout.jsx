import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import ThemeToggle from "../ThemeToggle.jsx";

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const onLogout = async () => {
    await logout();
    navigate("/");
  };

  const linkClass = ({ isActive }) =>
    `rounded-full px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-widest transition-colors ${
      isActive ? "bg-ink text-white shadow-soft" : "text-ink/55 hover:text-cobalt"
    }`;

  return (
    <div className="min-h-svh">
      <header className="sticky top-0 z-40 border-b border-ink/5 bg-white/80 shadow-[0_1px_24px_rgba(13,14,28,0.05)] backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 sm:px-6">
          <Link to="/admin/dashboard" className="font-mono text-sm font-bold tracking-tight text-ink">
            vel<span className="text-cobalt">vault</span>
          </Link>
          <span className="rounded-full bg-cobalt/10 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-widest text-cobalt">
            Admin
          </span>

          <nav className="ml-4 hidden items-center gap-1.5 sm:flex">
            <NavLink to="/admin/dashboard" className={linkClass}>
              Dashboard
            </NavLink>
            <NavLink to="/admin/products" className={linkClass}>
              Products
            </NavLink>
            <NavLink to="/admin/orders" className={linkClass}>
              Orders
            </NavLink>
            <NavLink to="/admin/users" className={linkClass}>
              Users
            </NavLink>
            <NavLink to="/admin/support" className={linkClass}>
              Support
            </NavLink>
          </nav>

          <div className="ml-auto flex items-center gap-3">
            <ThemeToggle />
            <Link
              to="/"
              className="hidden font-mono text-[10px] uppercase tracking-widest text-ink/45 hover:text-cobalt md:block"
            >
              View store ↗
            </Link>
            <span className="hidden font-mono text-[10px] text-ink/40 lg:block">{user?.email}</span>
            <button
              type="button"
              onClick={onLogout}
              className="rounded-full bg-ink px-4 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-white transition-colors hover:bg-cobalt"
            >
              Log out
            </button>
          </div>
        </div>

        {/* Mobile nav row */}
        <nav className="flex flex-wrap items-center gap-1.5 border-t border-ink/5 px-4 py-2 sm:hidden">
          <NavLink to="/admin/dashboard" className={linkClass}>
            Dashboard
          </NavLink>
          <NavLink to="/admin/products" className={linkClass}>
            Products
          </NavLink>
          <NavLink to="/admin/orders" className={linkClass}>
            Orders
          </NavLink>
          <NavLink to="/admin/users" className={linkClass}>
            Users
          </NavLink>
          <NavLink to="/admin/support" className={linkClass}>
            Support
          </NavLink>
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
