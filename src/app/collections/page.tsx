import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentProfile } from "@/lib/profile";
import { collectionsFor, listCollections } from "@/lib/collections";
import { CollectionCard } from "@/components/collections/collection-card";

export const metadata: Metadata = { title: "Glaze collections" };

export default async function CollectionsPage({ searchParams }: PageProps<"/collections">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const profile = await getCurrentProfile();
  const [all, mine] = await Promise.all([
    listCollections(q),
    profile ? collectionsFor(profile.id) : Promise.resolve([]),
  ]);
  const mineIds = new Set(mine.map((c) => c.id));

  return (
    <div className="space-y-10">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">Glaze collections</h1>
          <p className="mt-2 max-w-xl text-muted">
            A collection is a set of glazes and clay bodies, like a studio&apos;s shelf or your own kit.
            Join the ones you use and the Mudroom will show you what others made with them.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/join" className="btn-secondary" data-tour="join">Have a studio code?</Link>
          <Link data-tour="new-collection" href={profile ? "/collections/new" : "/sign-up"} className="btn-primary">
            {profile ? "Start a collection" : "Join to start a collection"}
          </Link>
        </div>
      </section>

      {sp.deleted && (
        <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Collection deleted.</p>
      )}

      {profile && (
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-bold">Your collections</h2>
          {mine.length === 0 ? (
            <div className="card text-muted">
              You haven&apos;t joined any collections yet. Join your studio&apos;s below, or{" "}
              <Link href="/collections/new" className="text-brand underline">start your own</Link>.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {mine.map((c) => (
                <CollectionCard key={c.id} c={c} badge={c.owner.id === profile.id ? "Yours" : "Joined"} />
              ))}
            </div>
          )}
        </section>
      )}

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-bold">All collections</h2>
          <form role="search" className="flex gap-2">
            <input name="q" defaultValue={q} placeholder="Search by name" aria-label="Search collections"
              className="field-input w-56" />
            <button className="btn-secondary text-sm">Search</button>
          </form>
        </div>
        {all.length === 0 ? (
          <div className="card text-muted">
            {q ? `No collections called "${q}".` : "No collections yet. Be the first!"}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {all.map((c) => (
              <CollectionCard key={c.id} c={c} badge={mineIds.has(c.id) ? (c.owner.id === profile?.id ? "Yours" : "Joined") : undefined} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
