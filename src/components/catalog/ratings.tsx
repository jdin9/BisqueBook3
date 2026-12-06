import Link from "next/link";
import type { Ratings } from "@/lib/catalog-pages";
import { Avatar } from "@/components/avatar";
import { ConfirmButton } from "@/components/confirm-button";
import { deleteRating, saveRating } from "@/app/ratings/actions";
import { StarInput } from "@/components/catalog/star-input";

export function Stars({ value, className = "" }: { value: number; className?: string }) {
  const full = Math.round(value);
  return (
    <span className={`text-gold ${className}`} aria-label={`${value.toFixed(1)} out of 5 stars`} role="img">
      {"★".repeat(full)}<span className="text-line">{"★".repeat(5 - full)}</span>
    </span>
  );
}

/** "★★★★☆ 4.2 · 12 ratings" */
export function RatingSummary({ ratings }: { ratings: Pick<Ratings, "average" | "count"> }) {
  if (!ratings.count) return <a href="#ratings" className="text-sm text-muted hover:text-foreground">No ratings yet</a>;
  return (
    <a href="#ratings" className="inline-flex items-center gap-2 text-sm hover:underline">
      <Stars value={ratings.average!} className="text-lg" />
      <span className="font-semibold">{ratings.average!.toFixed(1)}</span>
      <span className="text-muted">· {ratings.count === 1 ? "1 rating" : `${ratings.count} ratings`}</span>
    </a>
  );
}

const ERRORS: Record<string, string> = {
  stars: "Choose from 1 to 5 stars.",
  unused: "Log a piece with it first, then you can rate it.",
  failed: "Couldn't save your rating. Please try again.",
};

/** The ratings section: your rating (if you've used it) and everyone's. */
export function RatingsSection({
  type,
  id,
  noun,
  ratings,
  signedIn,
  back,
  status,
}: {
  type: "glazes" | "clays";
  id: string;
  noun: string;
  ratings: Ratings;
  signedIn: boolean;
  /** The page to come back to (recipe pages). */
  back?: string;
  status: { rated?: boolean; unrated?: boolean; error?: string };
}) {
  const mine = ratings.mine;
  return (
    <section id="ratings" className="scroll-mt-24 space-y-4">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h2 className="font-display text-2xl font-bold">Ratings</h2>
        <RatingSummary ratings={ratings} />
      </div>
      <p className="max-w-prose text-sm text-muted">
        How the {noun} itself performs: consistency, how it applies, whether it does what the maker says. Only
        potters who&apos;ve logged a piece with it can rate it.
      </p>

      {status.rated && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Thanks, your rating is saved.</p>}
      {status.unrated && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Your rating is removed.</p>}
      {status.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{ERRORS[status.error] ?? ERRORS.failed}</p>}

      {ratings.canRate ? (
        <form action={saveRating} className="card max-w-xl space-y-3">
          <input type="hidden" name="type" value={type} />
          <input type="hidden" name="id" value={id} />
          {back && <input type="hidden" name="back" value={back} />}
          <StarInput name="stars" initial={mine?.stars} legend={mine ? "Your rating" : `Rate this ${noun}`} />
          <div>
            <label htmlFor="note" className="field-label">Note <span className="font-normal text-muted">(optional)</span></label>
            <textarea id="note" name="note" rows={2} maxLength={500} defaultValue={mine?.note ?? ""} className="field-input text-sm"
              placeholder={type === "glazes" ? "e.g. Goes on thin, needs 3 coats. Very consistent batch to batch." : "e.g. Throws well, a little short for handles."} />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn-primary px-4 py-2 text-sm">{mine ? "Update rating" : "Save rating"}</button>
          </div>
        </form>
      ) : signedIn ? (
        <p className="text-sm text-muted">Log a piece with this {noun} and you can rate it.</p>
      ) : (
        <p className="text-sm text-muted"><Link href="/sign-up" className="font-semibold text-brand underline">Join</Link> to rate the {noun}s you use.</p>
      )}
      {mine && (
        <form action={deleteRating}>
          <input type="hidden" name="type" value={type} />
          <input type="hidden" name="id" value={id} />
          {back && <input type="hidden" name="back" value={back} />}
          <ConfirmButton message="Remove your rating?" className="text-sm text-muted hover:text-red-700">Remove my rating</ConfirmButton>
        </form>
      )}

      {ratings.list.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {ratings.list.map((r) => (
            <li key={r.id} className="flex gap-3 px-4 py-3">
              <Link href={`/u/${r.user.username}`} className="shrink-0"><Avatar url={r.user.avatar_url} name={r.user.display_name ?? r.user.username} size={32} /></Link>
              <div className="min-w-0">
                <p className="text-sm">
                  <Link href={`/u/${r.user.username}`} className="font-semibold hover:underline">{r.user.display_name ?? `@${r.user.username}`}</Link>{" "}
                  <Stars value={r.stars} />
                </p>
                {r.note && <p className="mt-0.5 whitespace-pre-line text-sm">{r.note}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
