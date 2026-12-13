import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  authApi,
  checkoutApi,
  scheduleProactiveRefresh,
  stopProactiveRefresh,
  tokenStore,
} from "../lib/api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // True only when we have a saved login but couldn't confirm it because the
  // backend was briefly unreachable (not because it was rejected). Route
  // guards use this to wait/retry quietly instead of bouncing to /login over
  // what's really just a connection blip.
  const [offline, setOffline] = useState(false);
  const [ownedIds, setOwnedIds] = useState([]);

  // Which products this user has already bought (so we never offer to sell them again).
  const refreshOwnership = useCallback(async () => {
    if (!tokenStore.access && !tokenStore.refresh) {
      setOwnedIds([]);
      return;
    }
    try {
      const data = await checkoutApi.owned();
      setOwnedIds(data.product_ids || []);
    } catch {
      // leave the current list as-is on a transient error
    }
  }, []);

  // On first load, if we already have a saved pass, fetch who we are.
  // A brief connection hiccup (the backend restarting, a dropped request)
  // must NEVER be treated as "you're logged out" — that's the difference
  // between "the server said no" and "we simply couldn't ask right now".
  // So a network failure here is retried a few times with a short pause
  // before we give up and just mark the check as unresolved (`offline`),
  // rather than immediately booting the person to the login screen.
  const loadUser = useCallback(async () => {
    if (!tokenStore.access && !tokenStore.refresh) {
      setUser(null);
      setOffline(false);
      setLoading(false);
      return;
    }
    const RETRY_DELAYS_MS = [800, 1600, 3200]; // ~5.6s of retrying, total
    for (let attempt = 0; ; attempt++) {
      try {
        const me = await authApi.me();
        setUser(me);
        setOffline(false);
        setLoading(false);
        return;
      } catch (err) {
        if (err?.isNetwork) {
          if (attempt < RETRY_DELAYS_MS.length) {
            await new Promise((r) => setTimeout(r, RETRY_DELAYS_MS[attempt]));
            continue; // try again — the saved pass is left untouched throughout
          }
          // Genuinely couldn't reach the server after several tries. Don't
          // guess either way — keep the saved pass, don't claim "logged in"
          // (we have no proof), and let the UI show "reconnecting" instead
          // of a login form.
          setUser(null);
          setOffline(true);
          setLoading(false);
          return;
        }
        // The server actually rejected the pass — the session really is over.
        setUser(null);
        setOffline(false);
        tokenStore.clear();
        setLoading(false);
        return;
      }
    }
  }, []);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  // Keep the owned-products list in sync with who's logged in.
  useEffect(() => {
    if (user) refreshOwnership();
    else setOwnedIds([]);
  }, [user, refreshOwnership]);

  // While someone is logged in, quietly renew their pass in the background
  // before it expires, so normal use of the site never has to react to an
  // expired pass mid-request. Stops the moment they log out.
  useEffect(() => {
    if (user) {
      scheduleProactiveRefresh();
      return stopProactiveRefresh;
    }
    stopProactiveRefresh();
    return undefined;
  }, [user]);

  const startSession = useCallback((data) => {
    tokenStore.set({ access: data.access, refresh: data.refresh });
    setUser(data.user);
    return data.user;
  }, []);

  const login = useCallback(async (email, password) => {
    return startSession(await authApi.login({ email, password }));
  }, [startSession]);

  const verifyEmail = useCallback(async (payload) => {
    const data = await authApi.verifyEmail(payload);
    if (data.access && data.refresh) startSession(data);
    return data;
  }, [startSession]);

  const loginWithGoogle = useCallback(async (credential) => {
    return startSession(await authApi.google(credential));
  }, [startSession]);

  const logout = useCallback(async () => {
    try {
      if (tokenStore.refresh) await authApi.logout(tokenStore.refresh);
    } catch {
      // even if the server call fails, clear locally
    }
    tokenStore.clear();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      offline,
      isAuthenticated: !!user,
      login,
      verifyEmail,
      loginWithGoogle,
      logout,
      refreshUser: loadUser,
      ownedIds,
      hasPurchased: (id) => ownedIds.includes(id),
      refreshOwnership,
    }),
    [user, loading, offline, login, verifyEmail, loginWithGoogle, logout, loadUser, ownedIds, refreshOwnership]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
