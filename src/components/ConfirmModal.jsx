import { useEffect, useRef } from "react";

/**
 * A single reusable confirmation dialog. Not used directly — trigger it through
 * `useConfirm()` (see context/ConfirmContext.jsx), which renders one instance
 * app-wide and returns a promise that resolves true/false.
 * Cancel on Escape or click-outside; the safe (Cancel) button is focused first.
 */
export default function ConfirmModal({
  title = "Are you sure?",
  message = "",
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  danger = true,
  onConfirm,
  onCancel,
}) {
  const cancelRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    cancelRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onCancel]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onCancel}
      className="fixed inset-0 z-[110] flex items-center justify-center bg-ink/70 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-float"
      >
        <div className="flex items-center gap-1.5 border-b border-ink/5 px-4 py-3">
          <span className="flex gap-1" aria-hidden="true">
            <i className="h-2 w-2 rounded-full bg-coral" />
            <i className="h-2 w-2 rounded-full bg-[#ffc24a]" />
            <i className="h-2 w-2 rounded-full bg-mint" />
          </span>
          <span className="font-mono text-[10px] text-ink/40">confirm.txt</span>
        </div>
        <div className="p-6">
          <h2 className="font-display text-xl font-bold">{title}</h2>
          {message && <p className="mt-2 text-sm leading-relaxed text-ink/65">{message}</p>}
          <div className="mt-6 flex justify-end gap-3">
            <button
              ref={cancelRef}
              type="button"
              onClick={onCancel}
              className="glass rounded-full px-5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-widest text-ink/60 transition-colors hover:text-ink"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className={`rounded-full px-5 py-2.5 font-mono text-[11px] font-bold uppercase tracking-widest text-white shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:shadow-float ${
                danger ? "bg-coral" : "bg-cobalt"
              }`}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
