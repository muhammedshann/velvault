import { useState } from "react";
import { Star } from "./Icons.jsx";

/**
 * A 5-star rating: read-only (pass `value`, a number 0-5, supports halves —
 * e.g. 4.3 renders 4 full stars + a partial 5th) or interactive (pass
 * `onChange` to let the person pick 1-5, used on the "leave a review" form).
 */
export default function StarRating({ value = 0, onChange, size = "h-4 w-4", className = "" }) {
  const [hover, setHover] = useState(0);
  const interactive = typeof onChange === "function";
  const shown = interactive && hover ? hover : value;

  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[#ffb02e] ${className}`}
      role={interactive ? "radiogroup" : "img"}
      aria-label={interactive ? "Choose a star rating" : `${value} out of 5 stars`}
      onMouseLeave={interactive ? () => setHover(0) : undefined}
    >
      {[1, 2, 3, 4, 5].map((n) => {
        // How full is THIS star, 0..1 — lets a read-only rating like 4.3 show
        // a partially-filled 5th star instead of rounding to a whole number.
        const fill = interactive ? (n <= shown ? 1 : 0) : Math.max(0, Math.min(1, shown - (n - 1)));
        const StarButton = interactive ? "button" : "span";
        return (
          <StarButton
            key={n}
            type={interactive ? "button" : undefined}
            onClick={interactive ? () => onChange(n) : undefined}
            onMouseEnter={interactive ? () => setHover(n) : undefined}
            aria-label={interactive ? `${n} star${n === 1 ? "" : "s"}` : undefined}
            aria-checked={interactive ? value === n : undefined}
            role={interactive ? "radio" : undefined}
            className={`relative ${size} ${interactive ? "cursor-pointer" : ""}`}
          >
            <Star className={`${size} absolute inset-0 text-ink/15`} />
            {fill > 0 && (
              <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                <Star className={size} />
              </span>
            )}
          </StarButton>
        );
      })}
    </span>
  );
}
