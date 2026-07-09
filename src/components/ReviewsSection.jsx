import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { useConfirm } from "../context/ConfirmContext.jsx";
import { reviewsApi } from "../lib/api.js";
import StarRating from "./StarRating.jsx";

function fmtDate(s) {
  return new Date(s).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

/** Star ratings + written reviews for one product. Only a verified buyer
 * (checked server-side via `can_review`) can leave one; everyone can read. */
export default function ReviewsSection({ slug }) {
  const { isAuthenticated } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [data, setData] = useState(null); // null = loading
  const [error, setError] = useState("");
  const [draftRating, setDraftRating] = useState(0);
  const [draftBody, setDraftBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [editing, setEditing] = useState(false);

  const load = () =>
    reviewsApi
      .list(slug)
      .then((d) => {
        setData(d);
        if (d.my_review) {
          setDraftRating(d.my_review.rating);
          setDraftBody(d.my_review.body || "");
        }
      })
      .catch((e) => setError(e.message));

  useEffect(() => {
    setData(null);
    setError("");
    setEditing(false);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const submit = async (e) => {
    e.preventDefault();
    if (!draftRating) {
      setError("Pick a star rating first.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      await reviewsApi.submit(slug, { rating: draftRating, body: draftBody });
      await load();
      setEditing(false);
      toast("Thanks for your review!");
    } catch (e) {
      setError(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: "Remove your review?",
      message: "This deletes your rating and comment from this product.",
      confirmLabel: "Remove",
    });
    if (!ok) return;
    try {
      await reviewsApi.remove(slug);
      setDraftRating(0);
      setDraftBody("");
      await load();
      toast("Review removed");
    } catch (e) {
      setError(e.message);
    }
  };

  if (data === null) {
    return (
      <p className="mt-4 font-mono text-[11px] uppercase tracking-widest text-ink/40">
        Loading reviews…
      </p>
    );
  }

  const showForm = data.can_review || editing;
  const otherReviews = data.reviews.filter((r) => !data.my_review || r.id !== data.my_review.id);

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center gap-3">
        <StarRating value={data.average_rating || 0} size="h-5 w-5" />
        {data.review_count > 0 ? (
          <>
            <span className="font-display text-lg font-bold">{data.average_rating.toFixed(1)}</span>
            <span className="font-mono text-[11px] uppercase tracking-widest text-ink/45">
              {data.review_count} review{data.review_count === 1 ? "" : "s"}
            </span>
          </>
        ) : (
          <span className="text-sm text-ink/50">No reviews yet — be the first to leave one.</span>
        )}
      </div>

      {error && <p className="mt-3 text-[13px] text-coral">{error}</p>}

      {/* Leave / edit a review — only offered to a verified buyer */}
      {showForm && (
        <form onSubmit={submit} className="mt-5 rounded-2xl bg-white p-5 shadow-soft">
          <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-ink/50">
            {data.my_review ? "Edit your review" : "Leave a review"}
          </p>
          <div className="mt-2.5">
            <StarRating value={draftRating} onChange={setDraftRating} size="h-6 w-6" />
          </div>
          <textarea
            value={draftBody}
            onChange={(e) => setDraftBody(e.target.value)}
            placeholder="What did you think? (optional)"
            rows={3}
            className="mt-3 w-full rounded-xl bg-paper/60 px-4 py-2.5 text-sm text-ink outline-none focus:ring-2 focus:ring-cobalt/25"
          />
          <div className="mt-3 flex items-center gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="btn-gradient rounded-full px-5 py-2 font-mono text-[11px] font-bold uppercase tracking-widest text-white disabled:opacity-50"
            >
              {submitting ? "Saving…" : data.my_review ? "Update review" : "Submit review"}
            </button>
            {data.my_review && (
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="font-mono text-[10px] uppercase tracking-widest text-ink/45 hover:text-ink"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      )}

      {/* The buyer's own review, shown when they're not mid-edit */}
      {data.my_review && !editing && (
        <div className="mt-5 rounded-2xl bg-cobalt/5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-cobalt">
              Your review
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="font-mono text-[10px] uppercase tracking-widest text-cobalt hover:text-ink"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={remove}
                className="font-mono text-[10px] uppercase tracking-widest text-coral hover:text-ink"
              >
                Remove
              </button>
            </div>
          </div>
          <StarRating value={data.my_review.rating} size="h-4 w-4" className="mt-2" />
          {data.my_review.body && <p className="mt-2 text-sm text-ink/70">{data.my_review.body}</p>}
        </div>
      )}

      {/* A hint for anyone who can't review yet */}
      {!data.can_review && !data.my_review && (
        <p className="mt-4 text-[13px] text-ink/45">
          {isAuthenticated ? (
            "Only people who've purchased this product can leave a review."
          ) : (
            <>
              <Link to="/login" className="font-bold text-cobalt hover:underline">
                Log in
              </Link>{" "}
              after purchasing to leave a review.
            </>
          )}
        </p>
      )}

      {/* Everyone else's reviews */}
      {otherReviews.length > 0 && (
        <div className="mt-6 divide-y divide-ink/5 overflow-hidden rounded-2xl bg-white shadow-soft">
          {otherReviews.map((r) => (
            <div key={r.id} className="px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold">{r.reviewer_name}</p>
                <span className="font-mono text-[10px] uppercase tracking-widest text-ink/35">
                  {fmtDate(r.created_at)}
                </span>
              </div>
              <StarRating value={r.rating} size="h-3.5 w-3.5" className="mt-1.5" />
              {r.body && <p className="mt-2 text-sm leading-relaxed text-ink/65">{r.body}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
