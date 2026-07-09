import { useEffect, useRef, useState } from "react";
import { adminApi } from "../../lib/api.js";
import { useToast } from "../../context/ToastContext.jsx";

export default function AdminSupport() {
  const toast = useToast();
  const [threads, setThreads] = useState(null);
  const [needsReply, setNeedsReply] = useState(0);
  const [activeId, setActiveId] = useState(null);
  const [thread, setThread] = useState(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const feedRef = useRef(null);

  const loadThreads = () =>
    adminApi
      .listSupport()
      .then((d) => {
        setThreads(d.threads);
        setNeedsReply(d.needs_reply);
      })
      .catch((e) => setError(e.message));

  // Poll the inbox list so new messages surface.
  useEffect(() => {
    loadThreads();
    const id = setInterval(loadThreads, 6000);
    return () => clearInterval(id);
  }, []);

  // Poll the open conversation.
  useEffect(() => {
    if (activeId == null) return undefined;
    let active = true;
    const load = () =>
      adminApi
        .getSupportThread(activeId)
        .then((t) => active && setThread(t))
        .catch(() => {});
    load();
    const id = setInterval(load, 4000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [activeId]);

  useEffect(() => {
    if (feedRef.current) feedRef.current.scrollTop = feedRef.current.scrollHeight;
  }, [thread]);

  const reply = async () => {
    const body = draft.trim();
    if (!body || sending) return;
    setError("");
    setSending(true);
    try {
      const t = await adminApi.replySupport(activeId, body);
      setThread(t);
      setDraft("");
      loadThreads();
      toast("Reply sent");
    } catch (e) {
      setError(e.message);
    } finally {
      setSending(false);
    }
  };

  const activeMeta = threads?.find((t) => t.id === activeId);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.25em] text-cobalt">
            Support
          </p>
          <h1 className="display-tight mt-3 text-[clamp(2.4rem,6vw,4rem)] uppercase">Inbox.</h1>
        </div>
        {needsReply > 0 && (
          <span className="rounded-full bg-coral/15 px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-widest text-coral">
            {needsReply} awaiting reply
          </span>
        )}
      </div>

      {error && (
        <p className="mt-4 rounded-xl bg-coral/10 px-4 py-2.5 text-[13px] text-coral">{error}</p>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[20rem_1fr]">
        {/* Thread list */}
        <div className="space-y-2">
          {threads === null ? (
            <p className="font-mono text-[11px] uppercase tracking-widest text-ink/40">Loading…</p>
          ) : threads.length === 0 ? (
            <p className="rounded-2xl bg-white p-6 text-center text-sm text-ink/50 shadow-soft">
              No support conversations yet.
            </p>
          ) : (
            threads.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveId(t.id)}
                className={`w-full rounded-2xl p-4 text-left shadow-soft transition-colors ${
                  activeId === t.id ? "bg-cobalt text-white" : "bg-white hover:bg-paper/60"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-bold">
                    {t.user_name || t.user_email}
                  </span>
                  {t.needs_reply && (
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        activeId === t.id ? "bg-white" : "bg-coral"
                      }`}
                      title="Awaiting your reply"
                    />
                  )}
                </div>
                <p
                  className={`mt-1 truncate text-[12px] ${
                    activeId === t.id ? "text-white/70" : "text-ink/50"
                  }`}
                >
                  {t.last_message || "No messages yet"}
                </p>
              </button>
            ))
          )}
        </div>

        {/* Conversation */}
        <div className="flex h-[34rem] flex-col overflow-hidden rounded-2xl bg-white shadow-desk">
          {activeId == null ? (
            <div className="grid flex-1 place-items-center p-8 text-center">
              <p className="text-sm text-ink/45">Select a conversation to read and reply.</p>
            </div>
          ) : (
            <>
              <div className="border-b border-ink/5 px-5 py-3.5">
                <p className="text-sm font-bold">{activeMeta?.user_name || activeMeta?.user_email}</p>
                <p className="font-mono text-[10px] uppercase tracking-widest text-ink/40">
                  {activeMeta?.user_email}
                </p>
              </div>

              <div ref={feedRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
                {thread?.messages?.map((m) => {
                  const staff = m.is_from_staff;
                  return (
                    <div key={m.id} className={`flex ${staff ? "justify-end" : "justify-start"}`}>
                      <div className="max-w-[80%]">
                        <p className="mb-1 font-mono text-[8px] uppercase tracking-widest text-ink/35">
                          {staff ? "You" : "Customer"}
                        </p>
                        <div
                          className={`rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                            staff ? "bg-cobalt text-white" : "bg-paper text-ink/80"
                          }`}
                        >
                          {m.body}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  reply();
                }}
                className="flex items-center gap-2 border-t border-ink/5 p-3"
              >
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Write a reply…"
                  className="min-w-0 flex-1 rounded-full bg-paper/60 px-4 py-2.5 text-sm text-ink outline-none focus:ring-2 focus:ring-cobalt/25"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="btn-gradient shrink-0 rounded-full px-5 py-2.5 font-mono text-[10px] font-bold uppercase tracking-widest text-white disabled:opacity-50"
                >
                  {sending ? "…" : "Reply"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
