/**
 * Tiny dependency-free SVG charts styled to the design (single accent colour,
 * no gradients). Responsive via viewBox; strokes stay crisp when scaled.
 */

const COBALT = "#2424e8";

// Area + line chart for a numeric series like daily revenue.
export function AreaLineChart({ series, valueKey = "revenue", height = 190 }) {
  const W = 640;
  const H = height;
  const padL = 6;
  const padR = 6;
  const padT = 14;
  const padB = 26;
  const n = series.length;
  const vals = series.map((d) => Number(d[valueKey]) || 0);
  const max = Math.max(1, ...vals);
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const x = (i) => padL + (n <= 1 ? innerW / 2 : (i * innerW) / (n - 1));
  const y = (v) => padT + (1 - v / max) * innerH;

  const linePath = series
    .map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(vals[i]).toFixed(1)}`)
    .join(" ");
  const areaPath =
    `${linePath} L${x(n - 1).toFixed(1)},${(H - padB).toFixed(1)} ` +
    `L${x(0).toFixed(1)},${(H - padB).toFixed(1)} Z`;

  // Show ~3 x labels so they don't crowd.
  const labelIdx = new Set([0, Math.floor((n - 1) / 2), n - 1]);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full text-ink"
      role="img"
      aria-label="Revenue chart"
    >
      {/* horizontal gridlines (currentColor so they follow light/dark) */}
      {[0, 0.5, 1].map((t) => {
        const gy = padT + t * innerH;
        return (
          <line
            key={t}
            x1={padL}
            x2={W - padR}
            y1={gy}
            y2={gy}
            stroke="currentColor"
            strokeOpacity="0.08"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        );
      })}
      <path d={areaPath} fill={COBALT} fillOpacity="0.08" />
      <path
        d={linePath}
        fill="none"
        stroke={COBALT}
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      {series.map((d, i) => (
        <circle key={i} cx={x(i)} cy={y(vals[i])} r={i === n - 1 ? 3.5 : 2} fill={COBALT}>
          <title>{`${d.label}: ${vals[i]}`}</title>
        </circle>
      ))}
      {series.map((d, i) =>
        labelIdx.has(i) ? (
          <text
            key={`t${i}`}
            x={x(i)}
            y={H - 8}
            textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}
            fill="currentColor"
            opacity="0.4"
            style={{ fontSize: 11, fontFamily: "ui-monospace, monospace" }}
          >
            {d.label}
          </text>
        ) : null
      )}
    </svg>
  );
}

// Horizontal labelled bars for top products / status breakdown.
export function BarList({ items, color = COBALT, formatValue = (v) => v, emptyText = "No data yet." }) {
  const max = Math.max(1, ...items.map((i) => Number(i.value) || 0));
  if (!items.length) {
    return <p className="py-4 text-center text-sm text-ink/45">{emptyText}</p>;
  }
  return (
    <div className="space-y-3">
      {items.map((it, i) => (
        <div key={i}>
          <div className="mb-1 flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate text-sm">{it.label}</span>
            <span className="shrink-0 font-mono text-[12px] font-bold text-ink/70">
              {formatValue(it.value)}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-ink/8">
            <div
              className="h-full rounded-full transition-[width] duration-700 ease-out"
              style={{
                width: `${Math.max(3, ((Number(it.value) || 0) / max) * 100)}%`,
                background: it.color || color,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
