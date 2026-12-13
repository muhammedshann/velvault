// Talks to the VELVAULT backend and remembers the logged-in "pass" (tokens).
// The backend address is set on the live site via an environment value. We accept
// either name — VITE_API_URL or VITE_API_BASE — so a small naming slip in the host
// settings can never leave the deployed site quietly pointing back at localhost.
// Any trailing slash is trimmed so paths like `/api/...` never double up ("//").
const RAW_API_BASE =
  import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000";
// Normalise: trim any trailing slash, and if the host was given without a
// scheme (e.g. the deploy blueprint hands over just "velvault-api.onrender.com"),
// assume https so the live site always talks to a real, secure backend.
function normaliseApiBase(raw) {
  let base = raw.trim().replace(/\/+$/, "");
  if (base && !/^https?:\/\//i.test(base)) base = `https://${base}`;
  return base;
}
const API_BASE = normaliseApiBase(RAW_API_BASE);

const ACCESS_KEY = "keepsell_access";
const REFRESH_KEY = "keepsell_refresh";

export const tokenStore = {
  get access() {
    return localStorage.getItem(ACCESS_KEY);
  },
  get refresh() {
    return localStorage.getItem(REFRESH_KEY);
  },
  set({ access, refresh }) {
    if (access) localStorage.setItem(ACCESS_KEY, access);
    if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
  },
  clear() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

async function rawFetch(path, { method = "GET", body, token } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    // fetch throws (e.g. "Failed to fetch") only when it can't reach the server.
    const err = new Error(
      "Couldn't reach the server. Make sure the backend is running (double-click start-dev)."
    );
    err.isNetwork = true;
    throw err;
  }
  let data = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { detail: text };
    }
  }
  return { res, data };
}

// Turn the backend's error shape into a single friendly message.
function extractError(data, fallback) {
  if (!data) return fallback;
  if (typeof data.detail === "string") return data.detail;
  const firstKey = Object.keys(data)[0];
  if (firstKey) {
    const value = data[firstKey];
    if (Array.isArray(value)) return value[0];
    if (typeof value === "string") return value;
  }
  return fallback;
}

async function doRefresh() {
  const refresh = tokenStore.refresh;
  if (!refresh) return null;
  // A network failure here (backend unreachable/restarting) is NOT proof the
  // saved pass is invalid — let it propagate (err.isNetwork = true) instead of
  // swallowing it, so callers can tell "couldn't check" apart from "rejected"
  // and avoid logging the person out over a transient hiccup.
  const { res, data } = await rawFetch("/api/auth/token/refresh/", {
    method: "POST",
    body: { refresh },
  });
  if (res.ok && data?.access) {
    tokenStore.set({ access: data.access, refresh: data.refresh });
    return data.access;
  }
  // The backend actually rejected the refresh token (expired/invalid) — the
  // session really is over.
  tokenStore.clear();
  return null;
}

// Single-flight lock: it's normal for several things to need a fresh pass at
// once (two components fetching on the same page load, React re-running an
// effect twice in dev, a data fetch and a file upload happening together).
// Without this, each one would fire its OWN "renew my pass" request at the
// same time — wasteful, and the kind of race that causes flaky logouts.
// Instead, the first caller starts the renewal and everyone else just waits
// for that same one to finish.
let refreshInFlight = null;

function refreshAccess() {
  if (!refreshInFlight) {
    refreshInFlight = doRefresh().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

// Reads a JWT's expiry (ms since epoch) without needing a library — the
// middle section of the token is a base64 blob holding plain JSON.
function decodeJwtExpiry(token) {
  try {
    const payload = token.split(".")[1];
    const json = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return typeof json.exp === "number" ? json.exp * 1000 : null;
  } catch {
    return null;
  }
}

// Keeps the access pass renewed IN THE BACKGROUND, well before it actually
// expires, so ordinary use of the site almost never has to react to an
// expired pass mid-request in the first place — that reactive path (in
// apiFetch/apiUpload below) still exists as a safety net, but proactively
// refreshing means it's rarely needed.
let refreshTimer = null;

function scheduleProactiveRefresh() {
  clearTimeout(refreshTimer);
  const access = tokenStore.access;
  if (!access || !tokenStore.refresh) return;
  const expiresAt = decodeJwtExpiry(access);
  // Renew a minute before expiry (or right away if that moment has passed —
  // e.g. the tab was asleep/backgrounded and its timers were throttled).
  const delay = expiresAt == null ? 0 : Math.max(0, expiresAt - Date.now() - 60_000);
  refreshTimer = setTimeout(async () => {
    try {
      const newAccess = await refreshAccess();
      if (newAccess) scheduleProactiveRefresh(); // keep the cycle going
    } catch {
      // Couldn't reach the backend right now — that's not a real rejection,
      // so don't give up on the session; just try again shortly.
      refreshTimer = setTimeout(scheduleProactiveRefresh, 30_000);
    }
  }, delay);
}

function stopProactiveRefresh() {
  clearTimeout(refreshTimer);
  refreshTimer = null;
}

// A backgrounded browser tab throttles/pauses timers, so the scheduled
// refresh above can be "late." Catch up the moment the tab is looked at
// again, before any user action gets a chance to hit an expired pass.
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    const access = tokenStore.access;
    if (!access || !tokenStore.refresh) return;
    const expiresAt = decodeJwtExpiry(access);
    if (expiresAt != null && expiresAt - Date.now() <= 0) {
      refreshAccess()
        .then((t) => t && scheduleProactiveRefresh())
        .catch(() => {});
    }
  });
}

export async function apiFetch(path, { method = "GET", body, auth = false } = {}) {
  let token = auth ? tokenStore.access : undefined;
  let { res, data } = await rawFetch(path, { method, body, token });

  // If the pass expired, try to renew it once and retry.
  if (auth && res.status === 401) {
    token = await refreshAccess();
    if (token) ({ res, data } = await rawFetch(path, { method, body, token }));
  }

  if (!res.ok) {
    const err = new Error(extractError(data, `Request failed (${res.status})`));
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

// Multipart upload (for files) with the same auth + token-refresh behaviour.
export async function apiUpload(path, formData, method = "POST") {
  const send = async (token) => {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    try {
      return await fetch(`${API_BASE}${path}`, { method, headers, body: formData });
    } catch {
      const err = new Error(
        "Couldn't reach the server. Make sure the backend is running (double-click start-dev)."
      );
      err.isNetwork = true;
      throw err;
    }
  };

  let res = await send(tokenStore.access);
  if (res.status === 401) {
    const token = await refreshAccess();
    if (token) res = await send(token);
  }

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { detail: text };
    }
  }
  if (!res.ok) {
    const err = new Error(extractError(data, `Upload failed (${res.status})`));
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const authApi = {
  register: (payload) => apiFetch("/api/auth/register/", { method: "POST", body: payload }),
  verifyEmail: (payload) => apiFetch("/api/auth/verify-email/", { method: "POST", body: payload }),
  resendVerification: (email) =>
    apiFetch("/api/auth/resend-verification/", { method: "POST", body: { email } }),
  login: (payload) => apiFetch("/api/auth/login/", { method: "POST", body: payload }),
  google: (credential) => apiFetch("/api/auth/google/", { method: "POST", body: { credential } }),
  config: () => apiFetch("/api/auth/config/"),
  logout: (refresh) => apiFetch("/api/auth/logout/", { method: "POST", body: { refresh }, auth: true }),
  me: () => apiFetch("/api/auth/me/", { auth: true }),
  updateProfile: ({ full_name, avatar }) => {
    const fd = new FormData();
    if (full_name != null) fd.append("full_name", full_name);
    if (avatar) fd.append("avatar", avatar);
    return apiUpload("/api/auth/me/", fd, "PATCH");
  },
  requestReset: (email) => apiFetch("/api/auth/password/reset/", { method: "POST", body: { email } }),
  confirmReset: (payload) =>
    apiFetch("/api/auth/password/reset/confirm/", { method: "POST", body: payload }),
};

// Staff-only back-office API.
export const adminApi = {
  stats: () => apiFetch("/api/admin/stats/", { auth: true }),
  dashboard: () => apiFetch("/api/admin/dashboard/", { auth: true }),
  listProducts: () => apiFetch("/api/admin/products/", { auth: true }),
  getProduct: (id) => apiFetch(`/api/admin/products/${id}/`, { auth: true }),
  createProduct: (data) => apiFetch("/api/admin/products/", { method: "POST", body: data, auth: true }),
  updateProduct: (id, data) =>
    apiFetch(`/api/admin/products/${id}/`, { method: "PATCH", body: data, auth: true }),
  deleteProduct: (id) => apiFetch(`/api/admin/products/${id}/`, { method: "DELETE", auth: true }),
  uploadFile: (productId, file) => {
    const fd = new FormData();
    fd.append("file", file);
    return apiUpload(`/api/admin/products/${productId}/files/`, fd);
  },
  deleteFile: (fileId) => apiFetch(`/api/admin/files/${fileId}/`, { method: "DELETE", auth: true }),
  rescanFile: (fileId) => apiFetch(`/api/admin/files/${fileId}/rescan/`, { method: "POST", auth: true }),
  uploadCovers: (productId, files) => {
    const fd = new FormData();
    for (const f of files) fd.append("covers", f);
    return apiUpload(`/api/admin/products/${productId}/covers/`, fd);
  },
  deleteCover: (coverId) =>
    apiFetch(`/api/admin/covers/${coverId}/`, { method: "DELETE", auth: true }),
  setPrimaryCover: (coverId) =>
    apiFetch(`/api/admin/covers/${coverId}/primary/`, { method: "POST", auth: true }),
  // Support inbox
  listSupport: () => apiFetch("/api/admin/support/threads/", { auth: true }),
  getSupportThread: (id) => apiFetch(`/api/admin/support/threads/${id}/`, { auth: true }),
  replySupport: (id, body) =>
    apiFetch(`/api/admin/support/threads/${id}/reply/`, { method: "POST", body: { body }, auth: true }),
  // Order management
  listOrders: (status) =>
    apiFetch(`/api/admin/orders/${status ? `?status=${status}` : ""}`, { auth: true }),
  getOrder: (id) => apiFetch(`/api/admin/orders/${id}/`, { auth: true }),
  // User management
  listUsers: (q) =>
    apiFetch(`/api/admin/users/${q ? `?q=${encodeURIComponent(q)}` : ""}`, { auth: true }),
  getUser: (id) => apiFetch(`/api/admin/users/${id}/`, { auth: true }),
  toggleUserActive: (id) =>
    apiFetch(`/api/admin/users/${id}/toggle-active/`, { method: "POST", auth: true }),
};

// Public storefront (no login).
export const publicApi = {
  listProducts: () => apiFetch("/api/products/"),
  getProduct: (slug) => apiFetch(`/api/products/${slug}/`),
};

// Product reviews — anyone can read; only a verified buyer can submit/edit/remove their own.
export const reviewsApi = {
  // auth:true so a logged-in buyer's token is sent — the backend needs it to
  // tell us whether THIS person may review (can_review) and their own review.
  // The endpoint is still public (AllowAny), so anonymous visitors work too.
  list: (slug) => apiFetch(`/api/products/${slug}/reviews/`, { auth: true }),
  submit: (slug, { rating, body }) =>
    apiFetch(`/api/products/${slug}/reviews/mine/`, {
      method: "POST",
      body: { rating, body },
      auth: true,
    }),
  remove: (slug) =>
    apiFetch(`/api/products/${slug}/reviews/mine/`, { method: "DELETE", auth: true }),
};

// Checkout + the buyer's library (login required, except config).
export const checkoutApi = {
  config: () => apiFetch("/api/payments/config/"),
  createOrder: (items, provider, expectedTotal, email) => apiFetch("/api/checkout/", {
    method: "POST", body: { items, provider, expected_total: expectedTotal, email }, auth: true,
  }),
  confirmOrder: (orderId, payload = {}) =>
    apiFetch(`/api/checkout/${orderId}/confirm/`, { method: "POST", body: payload, auth: true }),
  library: () => apiFetch("/api/library/", { auth: true }),
  removeFromLibrary: (entitlementId) =>
    apiFetch(`/api/library/${entitlementId}/`, { method: "DELETE", auth: true }),
  owned: () => apiFetch("/api/my/owned/", { auth: true }),
};

// Secure downloads (owner-only, short-lived link).
export const downloadApi = {
  getLink: (fileId) => apiFetch(`/api/download/${fileId}/token/`, { method: "POST", auth: true }),
};

// Support chat — the buyer's own conversation with support.
export const supportApi = {
  getThread: () => apiFetch("/api/support/thread/", { auth: true }),
  sendMessage: (body) =>
    apiFetch("/api/support/messages/", { method: "POST", body: { body }, auth: true }),
};

export { API_BASE, scheduleProactiveRefresh, stopProactiveRefresh };
