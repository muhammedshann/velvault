const SEGMENT = [
  "instant download",
  ".png",
  ".mp4",
  ".pdf",
  ".wav",
  ".zip",
  "pay once — keep forever",
  ".svg",
  ".cube",
  ".notion",
  "no subscriptions",
];

function Run() {
  return (
    <div className="flex shrink-0 items-center">
      {SEGMENT.map((word, i) => (
        <span key={i} className="flex items-center whitespace-nowrap px-4 py-2.5">
          <span className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-ink/55">
            {word}
          </span>
          <span className="ml-8 text-cobalt" aria-hidden="true">
            ✦
          </span>
        </span>
      ))}
    </div>
  );
}

export default function Ticker() {
  return (
    <div className="ticker overflow-hidden border-y border-ink/5 bg-white/60 backdrop-blur-sm" aria-hidden="true">
      <div className="ticker-track">
        <Run />
        <Run />
      </div>
    </div>
  );
}
