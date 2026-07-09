import { createContext, useCallback, useContext, useRef, useState } from "react";
import ConfirmModal from "../components/ConfirmModal.jsx";

const ConfirmContext = createContext(null);

/**
 * Renders ONE confirmation modal for the whole app. Any component calls
 * `const confirm = useConfirm()` then `await confirm({ title, message, ... })`,
 * which resolves to true (confirmed) or false (cancelled).
 */
export function ConfirmProvider({ children }) {
  const [opts, setOpts] = useState(null);
  const resolver = useRef(null);

  const confirm = useCallback((options = {}) => {
    setOpts(options);
    return new Promise((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const settle = (result) => {
    setOpts(null);
    const resolve = resolver.current;
    resolver.current = null;
    resolve?.(result);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {opts && (
        <ConfirmModal {...opts} onConfirm={() => settle(true)} onCancel={() => settle(false)} />
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm must be used inside ConfirmProvider");
  return ctx;
}
