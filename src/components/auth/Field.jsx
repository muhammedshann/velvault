/** A labelled pill-shaped input — the standard form field from design.md §8. */
export function Field({ label, id, ...props }) {
  return (
    <label htmlFor={id} className="block">
      <span className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-widest text-ink/50">
        {label}
      </span>
      <input
        id={id}
        className="w-full rounded-full bg-white px-5 py-3 font-mono text-sm text-ink shadow-soft outline-none placeholder:text-ink/35 focus:ring-2 focus:ring-cobalt/25"
        {...props}
      />
    </label>
  );
}

/** Primary form button — the gradient CTA from design.md §7. */
export function SubmitButton({ children, pending, ...props }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="btn-gradient w-full rounded-full py-3 font-mono text-xs font-bold uppercase tracking-widest text-white disabled:opacity-60"
      {...props}
    >
      {pending ? "Please wait…" : children}
    </button>
  );
}

/** Inline status line: coral for errors, cobalt for success. */
export function Notice({ error, success }) {
  if (!error && !success) return null;
  return (
    <p
      role={error ? "alert" : "status"}
      className={`rounded-xl px-4 py-2.5 text-[13px] leading-snug ${
        error ? "bg-coral/10 text-coral" : "bg-mint/25 text-ink/70"
      }`}
    >
      {error || success}
    </p>
  );
}
