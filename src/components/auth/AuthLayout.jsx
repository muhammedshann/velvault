import { Link } from "react-router-dom";

/**
 * The shared frame for every auth screen: a centered white "desk" card on the
 * paper background, with soft color glows behind it — matching design.md §20.4.
 */
export default function AuthLayout({ eyebrow, title, subtitle, children, footer }) {
  return (
    <div className="relative flex min-h-svh items-center justify-center px-4 pb-16 pt-20 sm:px-6">
      <div
        className="pointer-events-none absolute -top-24 right-[8%] h-[22rem] w-[22rem] rounded-full bg-lilac/60 blur-[120px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute bottom-[-8%] left-[6%] h-[18rem] w-[18rem] rounded-full bg-cobalt/10 blur-[110px]"
        aria-hidden="true"
      />

      <div className="relative w-full max-w-md">
        <Link
          to="/"
          className="mb-6 inline-block font-mono text-sm font-bold tracking-tight text-ink"
        >
          vel<span className="text-cobalt">vault</span>
        </Link>

        <div className="rounded-2xl bg-white p-7 shadow-desk sm:p-9">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-cobalt">
            {eyebrow}
          </p>
          <h1 className="display-tight mt-3 text-[clamp(2rem,5vw,2.8rem)] uppercase">{title}</h1>
          {subtitle && <p className="mt-3 text-sm leading-relaxed text-ink/55">{subtitle}</p>}
          <div className="mt-7">{children}</div>
        </div>

        {footer && (
          <p className="mt-6 text-center font-mono text-[11px] uppercase tracking-widest text-ink/45">
            {footer}
          </p>
        )}
      </div>
    </div>
  );
}
