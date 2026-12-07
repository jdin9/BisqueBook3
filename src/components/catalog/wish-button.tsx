import Link from "next/link";
import { toggleWish } from "@/app/wishlist/actions";
import { SubmitButton } from "@/components/form-bits";

/** "♡ Want to try" on a glaze page, with how many members want it. */
export function WishButton({ glazeId, wanted, count, signedIn }: { glazeId: string; wanted: boolean; count: number; signedIn: boolean }) {
  const others = wanted ? count - 1 : count;
  const label = others > 0
    ? `${others} other ${others === 1 ? "potter wants" : "potters want"} to try it`
    : null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1" data-wish>
      {signedIn ? (
        <form action={toggleWish}>
          <input type="hidden" name="glaze_id" value={glazeId} />
          <input type="hidden" name="wanted" value={wanted ? "1" : "0"} />
          <SubmitButton
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${
              wanted ? "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100" : "border-line bg-surface hover:border-brand"}`}>
            <span aria-hidden>{wanted ? "♥" : "♡"}</span> {wanted ? "On your wish list" : "Want to try"}
          </SubmitButton>
        </form>
      ) : (
        <Link href={`/sign-in?next=/glazes/${glazeId}`} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-semibold hover:border-brand">
          <span aria-hidden>♡</span> Want to try
        </Link>
      )}
      {label && <span className="text-sm text-muted" data-wish-count={others}>{label}</span>}
    </div>
  );
}
