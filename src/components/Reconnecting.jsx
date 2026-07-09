/**
 * Shown instead of bouncing to /login when we have a saved login but simply
 * couldn't reach the server to confirm it (a connection blip, the backend
 * restarting). The saved login is untouched — this just waits it out.
 */
export default function Reconnecting() {
  return (
    <div className="grid min-h-svh place-items-center px-4 pt-14 text-center">
      <div>
        <p className="font-mono text-[11px] uppercase tracking-widest text-ink/40">
          Can't reach the server right now…
        </p>
        <p className="mt-2 text-sm text-ink/55">
          Reconnecting automatically — your login is safe.
        </p>
      </div>
    </div>
  );
}
