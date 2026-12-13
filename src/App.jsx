import { useEffect } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { CartProvider } from "./context/CartContext.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { ConfirmProvider } from "./context/ConfirmContext.jsx";
import { ThemeProvider } from "./context/ThemeContext.jsx";
import { ToastProvider } from "./context/ToastContext.jsx";
import { StorefrontCurrencyProvider } from "./context/StorefrontCurrencyContext.jsx";
import ScrollTopButton from "./components/ScrollTopButton.jsx";
import Navbar from "./components/Navbar.jsx";
import CartDrawer from "./components/CartDrawer.jsx";
import Footer from "./components/Footer.jsx";
import Home from "./pages/Home.jsx";
import Products from "./pages/Products.jsx";
import ProductDetail from "./pages/ProductDetail.jsx";
import About from "./pages/About.jsx";
import Support from "./pages/Support.jsx";
import Login from "./pages/Login.jsx";
import Signup from "./pages/Signup.jsx";
import VerifyEmail from "./pages/VerifyEmail.jsx";
import ForgotPassword from "./pages/ForgotPassword.jsx";
import ResetPassword from "./pages/ResetPassword.jsx";
import Account from "./pages/Account.jsx";
import Checkout from "./pages/Checkout.jsx";
import AdminRoute from "./components/admin/AdminRoute.jsx";
import AdminLayout from "./components/admin/AdminLayout.jsx";
import AdminDashboard from "./pages/admin/AdminDashboard.jsx";
import AdminProducts from "./pages/admin/AdminProducts.jsx";
import AdminProductForm from "./pages/admin/AdminProductForm.jsx";
import AdminSupport from "./pages/admin/AdminSupport.jsx";
import AdminOrders from "./pages/admin/AdminOrders.jsx";
import AdminUsers from "./pages/admin/AdminUsers.jsx";

gsap.registerPlugin(ScrollTrigger);

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function useSmoothScroll() {
  useEffect(() => {
    // ?nosmooth escape hatch keeps screenshots/automation deterministic
    if (prefersReducedMotion() || new URLSearchParams(window.location.search).has("nosmooth")) {
      return undefined;
    }
    const lenis = new Lenis({ lerp: 0.12 });
    lenis.on("scroll", ScrollTrigger.update);
    const raf = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(raf);
      lenis.destroy();
    };
  }, []);
}

function ScrollReset() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    // Jump to an #anchor when present (e.g. /about#refunds); otherwise top.
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        ScrollTrigger.refresh();
        return;
      }
    }
    window.scrollTo(0, 0);
    ScrollTrigger.refresh();
  }, [pathname, hash]);
  return null;
}

/** The public store chrome: navbar, cart, footer.
 *  Sticky-footer layout — the column fills at least the full viewport and
 *  `main` grows to take the slack, so the footer always sits at the bottom
 *  even on short pages (no empty gap showing the body background below it). */
function PublicLayout() {
  return (
    <StorefrontCurrencyProvider>
      <div className="flex min-h-svh flex-col">
        <Navbar />
        <CartDrawer />
        <main className="flex-1">
          <Outlet />
        </main>
        <Footer />
        <ScrollTopButton />
      </div>
    </StorefrontCurrencyProvider>
  );
}

export default function App() {
  useSmoothScroll();
  return (
    <ThemeProvider>
      <AuthProvider>
        <CartProvider>
          <ConfirmProvider>
          <ToastProvider>
          <ScrollReset />
          <Routes>
          {/* Public store */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/products" element={<Products />} />
            <Route path="/products/:slug" element={<ProductDetail />} />
            <Route path="/about" element={<About />} />
            <Route path="/support" element={<Support />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/verify" element={<VerifyEmail />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/account" element={<Account />} />
            <Route path="/checkout" element={<Checkout />} />
          </Route>

          {/* Staff-only back-office */}
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AdminLayout />
              </AdminRoute>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="products" element={<AdminProducts />} />
            <Route path="products/new" element={<AdminProductForm />} />
            <Route path="products/:id" element={<AdminProductForm />} />
            <Route path="orders" element={<AdminOrders />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="support" element={<AdminSupport />} />
            </Route>
          </Routes>
          </ToastProvider>
          </ConfirmProvider>
        </CartProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
