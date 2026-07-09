import { createContext, useCallback, useContext, useRef, useState } from "react";

const ToastContext = createContext(null);
let nextId = 1;

/**
 * One toast stack for the whole app (store + admin). Any component calls
 * `const toast = useToast()` then `toast("Added to cart")` or
 * `toast("Something broke", { type: "error" })`. Auto-dismisses; click to close.
 */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef({});

  const dismiss = useCallback((id) => {
    setToasts((t) => t.filter((x) => x.id !== id));
    clearTimeout(timers.current[id]);
    delete timers.current[id];
  }, []);

  const push = useCallback(
    (message, { type = "success", duration = 3200 } = {}) => {
      const id = nextId++;
      setToasts((t) => [...t.slice(-3), { id, message, type }]); // max 4 on screen
      timers.current[id] = setTimeout(() => dismiss(id), duration);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 left-4 right-4 z-[120] flex flex-col items-stretch gap-2 sm:bottom-5 sm:left-auto sm:right-5 sm:w-full sm:max-w-xs sm:items-end"
      >
        {toasts.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => dismiss(t.id)}
            className="toast-in pointer-events-auto flex w-full items-center gap-2.5 rounded-2xl bg-white px-4 py-3 text-left shadow-float"
          >
            <span
              className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold ${
                t.type === "error" ? "bg-coral/15 text-coral" : "bg-mint text-ink"
              }`}
            >
              {t.type === "error" ? "!" : "✓"}
            </span>
            <span className="text-[13px] font-bold leading-snug">{t.message}</span>
          </button>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
