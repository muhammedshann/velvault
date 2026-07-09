import { useEffect } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import Reconnecting from "../Reconnecting.jsx";

/** Only logged-in staff can see the back-office; everyone else is redirected. */
export default function AdminRoute({ children }) {
  const { loading, offline, isAuthenticated, user, refreshUser } = useAuth();
  const location = useLocation();

  // Couldn't confirm the session because the server was unreachable — keep
  // quietly retrying instead of assuming the person is logged out.
  useEffect(() => {
    if (!offline) return undefined;
    const id = setInterval(refreshUser, 4000);
    return () => clearInterval(id);
  }, [offline, refreshUser]);

  if (loading) {
    return (
      <div className="grid min-h-svh place-items-center">
        <p className="font-mono text-[11px] uppercase tracking-widest text-ink/40">Loading…</p>
      </div>
    );
  }
  if (offline) return <Reconnecting />;
  if (!isAuthenticated) return <Navigate to="/login" state={{ from: location }} replace />;
  if (!user?.is_staff) return <Navigate to="/" replace />;
  return children;
}
