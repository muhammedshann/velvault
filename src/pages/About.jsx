import { Link } from "react-router-dom";

const STEPS = [
  {
    n: "01",
    title: "Browse the catalog",
    body: "Explore images, video, PDFs, audio, and templates. Every product page shows a preview, what's inside, and the price in ₹.",
  },
  {
    n: "02",
    title: "Add to cart",
    body: "Add anything you like. Your cart keeps everything in one currency so checkout stays simple.",
  },
  {
    n: "03",
    title: "Pay securely",
    body: "Check out through Razorpay — card or UPI, over encrypted rails. We never see or store your card details.",
  },
  {
    n: "04",
    title: "Download instantly",
    body: "The moment payment clears, your files land in your library. Re-download them anytime, forever.",
  },
];

const TRUST = [
  { title: "Instant delivery", body: "Files are ready to download the second your payment clears — no waiting." },
  { title: "Virus-scanned", body: "Every uploaded file is automatically scanned before it can ever be sold." },
  { title: "Yours forever", body: "Buy once and re-download from your library any time, including free updates." },
  { title: "Private downloads", body: "Each download link is checked against your account and expires within minutes." },
];

const POLICIES = [
  {
    id: "refunds",
    label: "Refund policy",
    paras: [
      "VELVAULT sells digital files that are delivered instantly, so purchases are generally final once a file has been downloaded and is working as described.",
      "That said, we stand behind every file. If something you bought is broken, corrupted, or materially different from how it was described, tell us within 7 days of purchase and we'll repair the file or refund you in full — no arguments.",
      "To request a refund, contact support with your order number and a short note on what went wrong. Refunds are returned to your original payment method through Razorpay.",
    ],
  },
  {
    id: "licenses",
    label: "License terms",
    paras: [
      "Unless a product includes its own license file (which always takes precedence), every purchase comes with a standard commercial license: you may use the files in your own personal and commercial projects, for yourself or for clients.",
      "You may not resell, redistribute, or share the original files as-is, sell them as your own product, or claim to be their author. In short: use them in your work freely — don't turn around and sell the raw files.",
      "If you're unsure whether your use is covered, contact support before you buy and we'll clarify.",
    ],
  },
  {
    id: "terms",
    label: "Terms of use",
    paras: [
      "By creating an account and buying on VELVAULT, you agree to use the marketplace lawfully, to keep your login details secure, and not to attempt to bypass the download or payment systems.",
      "All prices are shown and charged in Indian Rupees (₹). Payments are processed by Razorpay; a completed payment grants you ownership of the items in that order.",
      "Files are automatically virus-scanned before sale, but you remain responsible for how you use downloaded files. We may update these terms as the marketplace grows — the current version always lives on this page.",
    ],
  },
  {
    id: "privacy",
    label: "Privacy policy",
    paras: [
      "We collect only what we need to run your account and deliver your purchases: your email address, your name and optional profile photo, your purchase and download history, and any messages you send to support.",
      "Payment details are handled entirely by Razorpay — we never see or store your card or UPI information. We don't sell your data to anyone.",
      "Your downloads are private to your account and every download link expires quickly. If you'd like your account and personal data removed, contact support and we'll take care of it.",
    ],
  },
];

function Eyebrow({ children }) {
  return (
    <p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-cobalt">
      {children}
    </p>
  );
}

export default function About() {
  return (
    <div className="relative min-h-svh pt-14">
      <div
        className="pointer-events-none absolute -top-24 right-[8%] h-[24rem] w-[24rem] rounded-full bg-lilac/60 blur-[130px]"
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-5xl px-4 py-16 sm:px-6">
        {/* Hero */}
        <Eyebrow>About VELVAULT</Eyebrow>
        <h1 className="display-tight mt-3 text-[clamp(2.6rem,8vw,5.5rem)] uppercase">
          The market for everything download<span className="text-aurora">able.</span>
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink/65">
          VELVAULT is a digital marketplace for creative files — images, footage, PDFs, audio
          samples, and templates. The idea is simple: pay once, download instantly, and keep what
          you buy forever. No subscriptions, no fine print, no waiting.
        </p>

        {/* Mission */}
        <div className="mt-14 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl bg-white p-7 shadow-desk">
            <h2 className="font-display text-xl font-bold">What we believe</h2>
            <p className="mt-3 text-sm leading-relaxed text-ink/65">
              Good work deserves good tools. We keep the buying experience honest and fast — clear
              previews, one secure checkout, and files that are yours the moment you pay. No tricks
              to keep you subscribed, ever.
            </p>
          </div>
          <div className="rounded-2xl bg-white p-7 shadow-desk">
            <h2 className="font-display text-xl font-bold">How we keep it safe</h2>
            <p className="mt-3 text-sm leading-relaxed text-ink/65">
              Every file on the store is automatically scanned for viruses before it can be sold,
              payments run through Razorpay's encrypted checkout, and each download link is tied to
              your account and expires quickly — so what you buy stays yours alone.
            </p>
          </div>
        </div>

        {/* How to buy */}
        <section id="how-to-buy" className="mt-20 scroll-mt-20">
          <Eyebrow>How to buy</Eyebrow>
          <h2 className="display-tight mt-3 text-[clamp(2rem,5vw,3.4rem)] uppercase">
            Four steps to your files.
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {STEPS.map((s) => (
              <div key={s.n} className="flex gap-4 rounded-2xl bg-white p-6 shadow-soft">
                <span className="font-display text-3xl font-bold text-cobalt/30">{s.n}</span>
                <div>
                  <h3 className="font-display text-lg font-bold">{s.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink/60">{s.body}</p>
                </div>
              </div>
            ))}
          </div>
          <Link
            to="/products"
            className="btn-gradient mt-8 inline-block rounded-full px-7 py-3 font-mono text-xs font-bold uppercase tracking-widest text-white"
          >
            Start browsing →
          </Link>
        </section>

        {/* Why buy */}
        <section className="mt-20">
          <Eyebrow>Why VELVAULT</Eyebrow>
          <h2 className="display-tight mt-3 text-[clamp(2rem,5vw,3.4rem)] uppercase">
            Built to be trusted.
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TRUST.map((t) => (
              <div key={t.title} className="rounded-2xl bg-white p-6 shadow-soft">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-mint/50 text-sm font-bold text-ink">
                  ✓
                </span>
                <h3 className="mt-3 font-display text-base font-bold">{t.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-ink/60">{t.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Policies */}
        <section className="mt-20">
          <Eyebrow>The fine print, in plain words</Eyebrow>
          <h2 className="display-tight mt-3 text-[clamp(2rem,5vw,3.4rem)] uppercase">
            Policies.
          </h2>

          <div className="mt-8 space-y-4">
            {POLICIES.map((p) => (
              <div key={p.id} id={p.id} className="scroll-mt-20 rounded-2xl bg-white p-7 shadow-desk">
                <h3 className="font-display text-xl font-bold">{p.label}</h3>
                <div className="mt-3 space-y-3">
                  {p.paras.map((para, i) => (
                    <p key={i} className="text-sm leading-relaxed text-ink/65">
                      {para}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Contact CTA */}
        <section className="mt-16 overflow-hidden rounded-3xl bg-cobalt px-7 py-12 text-white shadow-float sm:px-12">
          <Eyebrow>
            <span className="text-white/70">Still have a question?</span>
          </Eyebrow>
          <h2 className="display-tight mt-3 text-[clamp(1.8rem,5vw,3rem)] uppercase">
            We're here to help.
          </h2>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/75">
            Reach the team any time — we reply within 24 hours, every day.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/support"
              className="rounded-full bg-white px-6 py-3 font-mono text-[11px] font-bold uppercase tracking-widest text-cobalt shadow-soft transition-all duration-300 hover:-translate-y-0.5"
            >
              Open support →
            </Link>
            <a
              href="mailto:support@velvault.com"
              className="glass rounded-full px-6 py-3 font-mono text-[11px] font-bold uppercase tracking-widest text-white transition-colors hover:text-white"
            >
              support@velvault.com
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
