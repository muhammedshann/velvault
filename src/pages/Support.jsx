import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { supportApi } from "../lib/api.js";

// Shared by the FAQ list AND the chat bot's quick answers.
const FAQS = [
  {
    q: "How do I download my files?",
    a: "Open “My purchases” in your account — every file you've bought is there to download any time.",
    link: "/account",
    linkLabel: "Go to my purchases",
  },
  {
    q: "What payment methods can I use?",
    a: "Cards and UPI through Razorpay's secure checkout, charged in ₹ (Indian Rupees).",
  },
  {
    q: "Are the files safe to download?",
    a: "Yes — every file is automatically virus-scanned before it can ever be sold on the store.",
  },
  {
    q: "Can I get a refund?",
    a: "If a file is broken or not as described, yes — within 7 days of buying. Here's the full policy.",
    link: "/about#refunds",
    linkLabel: "Read the refund policy",
  },
  {
    q: "Can I use these commercially?",
    a: "Yes — purchases come with a standard commercial license for personal and client work.",
    link: "/about#licenses",
    linkLabel: "Read the license terms",
  },
  {
    q: "My download link stopped working",
    a: "Download links expire after a couple of minutes for your security. Just open your library and click Download again.",
    link: "/account",
    linkLabel: "Open my library",
  },
];

export default function Support() {
  const { isAuthenticated } = useAuth();
  const [openFaq, setOpenFaq] = useState(null);

  // Bot conversation (local, instant). Seeded with a welcome message.
  const [bot, setBot] = useState([
    {
      kind: "bot",
      text: "Hi! I'm the VELVAULT assistant. Pick a question below for an instant answer — or type a message to chat with our team.",
    },
  ]);
  // Live conversation with the support team (from the backend).
  const [live, setLive] = useState([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const feedRef = useRef(null);

  // Load + poll the live thread while logged in.
  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let active = true;
    const load = () =>
      supportApi
        .getThread()
        .then((t) => active && setLive(t.messages))
        .catch(() => {});
    load();
    const id = setInterval(load, 5000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [isAuthenticated]);

  // Keep the feed scrolled to the newest message.
  useEffect(() => {
    if (feedRef.current) feedRef.current.scrollTop = feedRef.current.scrollHeight;
  }, [bot, live, sending]);

  const askBot = (faq) => {
    setBot((f) => [
      ...f,
      { kind: "user", text: faq.q },
      { kind: "bot", text: faq.a, link: faq.link, linkLabel: faq.linkLabel },
    ]);
  };

  const send = async () => {
    const body = draft.trim();
    if (!body || sending) return;
    setError("");
    setSending(true);
    try {
      const thread = await supportApi.sendMessage(body);
      setLive(thread.messages);
      setDraft("");
    } catch (e) {
      setError(e.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="relative min-h-svh pt-14">
      <div
        className="pointer-events-none absolute -top-24 left-[6%] h-[22rem] w-[22rem] rounded-full bg-lilac/60 blur-[130px]"
        aria-hidden="true"
      />
      <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-cobalt">
          Support
        </p>
        <h1 className="display-tight mt-3 text-[clamp(2.4rem,7vw,4.5rem)] uppercase">
          How can we help?
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-ink/65">
          Browse the common questions, or start a chat — our assistant answers instantly and our
          team replies within 24 hours, every day.
        </p>

        <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_1.05fr]">
          {/* FAQ + contact */}
          <div className="space-y-6">
            <div>
              <h2 className="font-mono text-[11px] font-bold uppercase tracking-widest text-ink/50">
                Frequently asked
              </h2>
              <div className="mt-3 space-y-2">
                {FAQS.map((f, i) => (
                  <div key={i} className="overflow-hidden rounded-2xl bg-white shadow-soft">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(openFaq === i ? null : i)}
                      aria-expanded={openFaq === i}
                      className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
                    >
                      <span className="text-sm font-bold">{f.q}</span>
                      <span className="font-mono text-lg text-cobalt">
                        {openFaq === i ? "–" : "+"}
                      </span>
                    </button>
                    {openFaq === i && (
                      <div className="px-5 pb-4">
                        <p className="text-sm leading-relaxed text-ink/65">{f.a}</p>
                        {f.link && (
                          <Link
                            to={f.link}
                            className="mt-2 inline-block font-mono text-[11px] font-bold uppercase tracking-widest text-cobalt hover:underline"
                          >
                            {f.linkLabel} →
                          </Link>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-white p-6 shadow-desk">
              <h2 className="font-mono text-[11px] font-bold uppercase tracking-widest text-ink/50">
                Contact details
              </h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-ink/50">Email</dt>
                  <dd>
                    <a href="mailto:support@velvault.com" className="font-mono font-bold text-cobalt">
                      support@velvault.com
                    </a>
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-ink/50">Response time</dt>
                  <dd className="font-bold">Within 24 hours</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-ink/50">Hours</dt>
                  <dd className="font-bold">Every day</dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Chat */}
          <div className="flex h-[32rem] flex-col overflow-hidden rounded-2xl bg-white shadow-desk lg:sticky lg:top-20">
            <div className="flex items-center gap-2 border-b border-ink/5 px-5 py-3.5">
              <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-mint opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-mint" />
              </span>
              <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-ink/60">
                Support chat
              </span>
            </div>

            <div ref={feedRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {bot.map((m, i) => (
                <Bubble key={`b${i}`} m={m} />
              ))}
              {live.length > 0 && (
                <p className="py-1 text-center font-mono text-[9px] uppercase tracking-widest text-ink/30">
                  — live chat with our team —
                </p>
              )}
              {live.map((m) => (
                <Bubble
                  key={`l${m.id}`}
                  m={{ kind: m.is_from_staff ? "staff" : "user", text: m.body }}
                />
              ))}
              {sending && (
                <p className="text-center font-mono text-[9px] uppercase tracking-widest text-ink/30">
                  sending…
                </p>
              )}
            </div>

            {/* Quick FAQ chips */}
            <div className="flex flex-wrap gap-1.5 border-t border-ink/5 px-4 py-2.5">
              {FAQS.slice(0, 4).map((f, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => askBot(f)}
                  className="glass rounded-full px-3 py-1 font-mono text-[9px] font-bold uppercase tracking-widest text-ink/55 transition-colors hover:text-cobalt"
                >
                  {f.q}
                </button>
              ))}
            </div>

            {/* Input */}
            {error && <p className="px-4 pt-2 text-[12px] text-coral">{error}</p>}
            {isAuthenticated ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  send();
                }}
                className="flex items-center gap-2 border-t border-ink/5 p-3"
              >
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Type a message to our team…"
                  className="min-w-0 flex-1 rounded-full bg-paper/60 px-4 py-2.5 text-sm text-ink outline-none focus:ring-2 focus:ring-cobalt/25"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="btn-gradient shrink-0 rounded-full px-5 py-2.5 font-mono text-[10px] font-bold uppercase tracking-widest text-white disabled:opacity-50"
                >
                  Send
                </button>
              </form>
            ) : (
              <div className="border-t border-ink/5 p-3 text-center">
                <p className="text-[13px] text-ink/55">
                  Log in to chat with our team.{" "}
                  <Link to="/login" className="font-bold text-cobalt hover:underline">
                    Log in →
                  </Link>
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Bubble({ m }) {
  const mine = m.kind === "user";
  const label = m.kind === "staff" ? "Support team" : m.kind === "bot" ? "Assistant" : null;
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div className="max-w-[80%]">
        {label && (
          <p className="mb-1 font-mono text-[8px] uppercase tracking-widest text-ink/35">{label}</p>
        )}
        <div
          className={`rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
            mine ? "bg-cobalt text-white" : "bg-paper text-ink/80"
          }`}
        >
          {m.text}
          {m.link && (
            <Link
              to={m.link}
              className={`mt-1.5 block font-mono text-[10px] font-bold uppercase tracking-widest ${
                mine ? "text-white/90" : "text-cobalt"
              } hover:underline`}
            >
              {m.linkLabel} →
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
