import { useEffect } from "react";

/**
 * Full-screen enlarged image viewer with in-place navigation.
 * Pass `images` (array of URLs) + `index` + `onIndexChange` to flip through a
 * gallery from inside the preview (arrows, ← / → keys, looping). A single `src`
 * still works for one image. Closes on click-outside or Escape.
 */
export default function Lightbox({ images, index = 0, src, alt, onIndexChange, onClose }) {
  const list = images && images.length ? images : src ? [src] : [];
  const count = list.length;
  const base = list[index] || list[0] || null;
  const current = base ? `${base}${base.includes("?") ? "&" : "?"}size=full` : null;
  const canPage = count > 1 && typeof onIndexChange === "function";

  const go = (dir) => {
    if (!canPage) return;
    onIndexChange((index + dir + count) % count);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
    // index/count in deps so the key handler always sees the current image
  }, [onClose, index, count]); // eslint-disable-line react-hooks/exhaustive-deps

  const arrow =
    "absolute top-1/2 -translate-y-1/2 grid h-10 w-10 place-items-center rounded-full bg-white/10 font-mono text-xl text-white transition-colors hover:bg-white/25 sm:h-12 sm:w-12 sm:text-2xl";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={alt || "Image preview"}
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/90 p-4 backdrop-blur-sm"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close preview"
        className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/10 font-mono text-lg text-white transition-colors hover:bg-white/20"
      >
        ✕
      </button>

      {canPage && (
        <button
          type="button"
          aria-label="Previous image"
          onClick={(e) => {
            e.stopPropagation();
            go(-1);
          }}
          className={`${arrow} left-2 sm:left-4`}
        >
          ‹
        </button>
      )}

      {current && (
        <img
          src={current}
          alt={alt}
          onClick={(e) => e.stopPropagation()}
          className="max-h-[90vh] max-w-[92vw] rounded-xl object-contain shadow-float"
        />
      )}

      {canPage && (
        <button
          type="button"
          aria-label="Next image"
          onClick={(e) => {
            e.stopPropagation();
            go(1);
          }}
          className={`${arrow} right-2 sm:right-4`}
        >
          ›
        </button>
      )}

      <p className="pointer-events-none absolute inset-x-0 bottom-5 text-center font-mono text-[10px] uppercase tracking-widest text-white/50">
        {count > 1 ? `${index + 1} / ${count} · ← → to switch · ` : ""}Click outside or Esc to close
      </p>
    </div>
  );
}
