import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { authApi } from "../../lib/api.js";

const GIS_SRC = "https://accounts.google.com/gsi/client";

// Load Google's Identity Services script once, then resolve.
function loadGoogleScript() {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) return resolve();
    const existing = document.querySelector(`script[src="${GIS_SRC}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", reject);
      return;
    }
    const s = document.createElement("script");
    s.src = GIS_SRC;
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

export default function GoogleSignInButton({ redirectTo = "/products" }) {
  const { loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const btnRef = useRef(null);
  const [clientId, setClientId] = useState(null); // null = still checking
  const [error, setError] = useState("");

  // 1) Ask the backend whether Google sign-in is configured.
  useEffect(() => {
    let cancelled = false;
    authApi
      .config()
      .then((cfg) => !cancelled && setClientId(cfg.google_client_id || ""))
      .catch(() => !cancelled && setClientId(""));
    return () => {
      cancelled = true;
    };
  }, []);

  // 2) If it is, load Google's button and wire up the sign-in.
  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;
    loadGoogleScript()
      .then(() => {
        if (cancelled || !window.google?.accounts?.id) return;
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: async (response) => {
            setError("");
            try {
              await loginWithGoogle(response.credential);
            navigate(redirectTo);
            } catch (e) {
              setError(e.message || "Google sign-in failed. Please try again.");
            }
          },
        });
        if (btnRef.current) {
          window.google.accounts.id.renderButton(btnRef.current, {
            theme: "outline",
            size: "large",
            shape: "pill",
            text: "continue_with",
            width: 320,
          });
        }
      })
      .catch(() => setError("Couldn't load Google sign-in."));
    return () => {
      cancelled = true;
    };
  }, [clientId, loginWithGoogle, navigate, redirectTo]);

  return (
    <div className="mt-6">
      <div className="mb-4 flex items-center gap-3">
        <span className="h-px flex-1 bg-ink/10" />
        <span className="font-mono text-[10px] uppercase tracking-widest text-ink/35">or</span>
        <span className="h-px flex-1 bg-ink/10" />
      </div>

      {clientId ? (
        <>
          <div ref={btnRef} className="flex justify-center" />
          {error && <p className="mt-2 text-center text-[13px] text-coral">{error}</p>}
        </>
      ) : (
        <>
          <button
            type="button"
            disabled
            title="Google sign-in isn't set up yet."
            className="glass flex w-full cursor-not-allowed items-center justify-center gap-2.5 rounded-full py-3 font-mono text-xs font-bold uppercase tracking-widest text-ink/45"
          >
            <span
              className="grid h-4 w-4 place-items-center rounded-full bg-ink/10 text-[10px] font-bold"
              aria-hidden="true"
            >
              G
            </span>
            Continue with Google
          </button>
          <p className="mt-2 text-center font-mono text-[9px] uppercase tracking-widest text-ink/35">
            {clientId === null ? "Checking…" : "Available once set up"}
          </p>
        </>
      )}
    </div>
  );
}
