import type { Metadata } from "next";
import Link from "next/link";
import { mostWanted } from "@/lib/wishlist";

export const metadata: Metadata = { title: "Most wanted glazes" };

/** The glazes on the most wish lists, and who wants each: for stock and giveaways. */
export default async function MostWanted() {
  const list = await mostWanted(100);
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-bold">Most wanted glazes</h1>
        <p className="text-muted">From members&apos; wish lists (&ldquo;♡ Want to try&rdquo; on a glaze page). Handy for what to stock, and for giveaways.</p>
      </div>
      {list.length === 0 ? (
        <div className="card text-muted">No glazes on anyone&apos;s wish list yet.</div>
      ) : (
        <ol className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface" data-most-wanted>
          {list.map((w, i) => (
            <li key={w.glaze.id} className="flex items-start gap-4 px-4 py-3" data-wanted={w.glaze.name}>
              <span className="w-6 shrink-0 pt-0.5 text-right font-display font-bold text-muted">{i + 1}</span>
              <div className="min-w-0 flex-1 space-y-1">
                <Link href={`/glazes/${w.glaze.id}`} className="font-semibold hover:underline">{w.glaze.name}</Link>
                <p className="text-xs text-muted">{[w.glaze.brand, w.glaze.line, w.glaze.code].filter(Boolean).join(" · ")}{w.glaze.retired && " · Discontinued"}</p>
                <details className="text-sm">
                  <summary className="cursor-pointer text-muted hover:text-foreground">Who wants it</summary>
                  <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
                    {w.people.map((p) => (
                      <li key={p.username}><Link href={`/u/${p.username}?tab=wishlist`} className="text-brand hover:underline">{p.name}</Link></li>
                    ))}
                  </ul>
                </details>
              </div>
              <span className="shrink-0 rounded-full bg-rose-50 px-2.5 py-0.5 text-sm font-semibold text-rose-700" data-wants={w.wants}>♥ {w.wants}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
