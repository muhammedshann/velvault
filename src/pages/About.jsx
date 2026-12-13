import { Link } from "react-router-dom";

const STEPS = [
  { n: "01", title: "Choose a download", body: "Check the preview, file formats, price and any usage notes on the product page." },
  { n: "02", title: "Choose Buy now or use your cart", body: "Buy a single product directly or collect several in your cart. Guests enter the email address where they want their receipt." },
  { n: "03", title: "Review the total", body: "Choose an available payment method and check its currency before paying. Free downloads skip the payment step." },
  { n: "04", title: "Save your files", body: "Download from the confirmation screen or the links in your receipt. Those links expire after seven days." },
];

const POLICIES = [
  {
    id: "refunds", label: "Cancellations, refunds and delivery problems",
    paras: [
      "These are digital downloads. Delivery starts when payment is confirmed. You can leave checkout before authorizing payment. Once a working file has been delivered as described, change-of-mind refunds are generally unavailable, subject to your rights under applicable law.",
      "If a file is broken, missing or materially different from its description, contact us within seven days of purchase. We will repair the problem or refund the affected purchase in full. If you were charged twice or paid without receiving access, contact us so we can check the transaction. Please avoid paying a second time while a payment is pending.",
      "Email support@velvault.com from your checkout address or use signed-in support. Include your order number, the product and what went wrong. Keep passwords, verification codes and card details private. Approved refunds go back through the original payment method. Your provider controls when the credit appears.",
      "The seven-day store policy is additional to any cancellation rights, refund rights or remedies you have under applicable law. Those rights may extend beyond seven days.",
    ],
  },
  {
    id: "licenses", label: "File licenses and source credits",
    paras: [
      "Check the product description, source credits and any license supplied with the file. Buying or collecting a download gives you access to that copy. Copyright stays with its owner unless it is expressly transferred.",
      "For original VELVAULT files that carry no separate license, you may use them in personal and commercial projects, including finished work for clients. Separate permission is required to sell or distribute those original files on their own, share the source files with others or repackage them as a competing download.",
      "Third-party works follow their own terms. Keep required notices and credits with the file. Public-domain status can vary by country. These store terms preserve permissions you already have under an open license or applicable copyright law.",
      "For Project Gutenberg ebooks, consult the license inside the edition, particularly before redistribution or charging a fee. For NASA-sourced wallpapers, check the image-specific credits, any third-party rights and NASA’s media guidelines before promotional or commercial use. A source credit does not imply endorsement.",
      "For a licensing question or a rights complaint, email support@velvault.com with the product link, the work concerned and the permission you need or the rights you represent.",
    ],
    sources: [["Project Gutenberg license", "https://www.gutenberg.org/policy/license"], ["NASA media guidelines", "https://www.nasa.gov/nasa-brand-center/images-and-media/"]],
  },
  {
    id: "terms", label: "Terms and conditions",
    paras: [
      "These terms apply to free and paid orders placed with VELVAULT, including guest checkout. Review the product description, file format, usage terms and checkout total before placing your order. Provide an email address you control and use a payment method you are authorized to use.",
      "Purchases are one-time digital orders. The storefront uses your approximate country or browser settings to display INR or USD. Some display prices are estimates. Checkout shows the actual total and currency for each available method, including Razorpay in INR and PayPal in USD. Your bank or payment provider may apply its own exchange rate or fees.",
      "Once payment is confirmed, download from the confirmation page or use the seven-day links sent to your receipt email. Free orders follow the same delivery process without a charge. Anyone with a valid receipt link can use it, so keep it private. Save a backup of your downloads.",
      "For library access, sign in with the verified email address used for the order. If you bought as a guest, you can create an account with that address and verify it. If a file is unavailable or you lose access to your receipt, contact support with your order details.",
      "Use the store lawfully. Keep login and verification details private, respect file licenses and use only downloads you are authorized to access. The terms and product permissions offered with an earlier purchase continue to apply to that purchase. Mandatory consumer rights remain available.",
    ],
  },
  {
    id: "privacy", label: "Privacy policy",
    paras: [
      "VELVAULT uses your checkout email, order contents, amount, currency, payment status and transaction references to deliver downloads, send receipts, resolve disputes and link purchases to an account after email verification. You can buy as a guest. For an account, we process your name, email, password hash, verification records and any profile photo you add. If you choose Google sign-in, we use the verified account details Google returns.",
      "Razorpay or PayPal processes the payment details you enter with that provider. We receive transaction confirmations and may retain payment or webhook records containing payer details. Our hosting, storage and email providers process information needed to operate the store and deliver receipts and verification messages.",
      "We record download times, requested files and IP addresses to check access and enforce download limits. The storefront can use a hosting-provided country estimate or your browser’s time zone and language to choose a display currency. Your browser stores sign-in tokens and theme preferences. Google Fonts receives a browser request to display the site’s typefaces.",
      "If you contact support, we use your messages and order details to respond. If you post a review, the rating, text, dates and your account name are public. If your name is blank, the part of your email address before the @ sign appears instead.",
      "We keep records as needed to provide library access, resolve payment or support issues, protect the service and meet recordkeeping obligations. To request access, correction or deletion, or to raise a privacy complaint, email support@velvault.com. We may ask you to verify control of the email address. Some transaction records may need to be retained even after an account is closed.",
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
          Digital files from VELVAULT.
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink/65">
          Browse wallpapers, ebooks and other digital files. You can download a single product as a
          guest or use a verified account to keep your purchases together in a library.
        </p>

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

        {/* Policies */}
        <section className="mt-20">
          <Eyebrow>Updated 13 December 2026</Eyebrow>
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
                  {p.sources?.map(([label, url]) => (
                    <a key={url} href={url} className="mr-4 inline-block text-sm text-cobalt underline">{label}</a>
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
            Email us about an order, your data or a file license. Guests can contact us by email.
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
