import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentProfile } from "@/lib/profile";
import { getBrands } from "@/lib/catalog-server";
import { createClient } from "@/lib/supabase/server";
import { catalogRefs, catalogueResults, myGlazeCount, quickPicks, refLabel, toPickerItem } from "@/lib/projects";
import { collectionsFor } from "@/lib/collections";
import { saveInfo } from "@/lib/saved";
import { anyActive, filterQuery, parseFilters } from "@/lib/catalogue-filters";
import { FilterBar } from "@/components/catalogue/filter-bar";
import { ResultCard } from "@/components/projects/result-card";

export const metadata: Metadata = {
  title: "Catalogue",
  description: "Glaze combinations potters have fired, with photos: filter by glaze, colour, clay, cone and atmosphere.",
};

const PAGE = 24;

export default async function Catalogue({ searchParams }: PageProps<"/catalogue">) {
  const sp = await searchParams;
  const viewer = await getCurrentProfile();
  const filters = parseFilters(sp, !!viewer);
  const page = Math.min(40, Math.max(1, Number(sp.page) || 1));
  const supabase = await createClient();

  const [glazes, clays, brands, glazePicks, clayPicks, joined, myGlazes, results, named] = await Promise.all([
    catalogRefs("glazes", filters.glazes ?? []),
    catalogRefs("clays", filters.clays ?? []),
    getBrands(),
    viewer ? quickPicks(viewer.id, "glazes") : Promise.resolve([]),
    viewer ? quickPicks(viewer.id, "clays") : Promise.resolve([]),
    viewer ? collectionsFor(viewer.id) : Promise.resolve([]),
    viewer ? myGlazeCount(viewer.id) : Promise.resolve(0),
    // One extra tells us whether there's a next page.
    catalogueResults(filters, { limit: PAGE * page + 1 }),
    Promise.all([
      filters.collections?.length
        ? supabase.from("collections").select("id, name").in("id", filters.collections)
        : Promise.resolve({ data: [] as { id: string; name: string }[] }),
      filters.potters?.length
        ? supabase.from("profiles").select("id, username, display_name").in("id", filters.potters)
        : Promise.resolve({ data: [] as { id: string; username: string; display_name: string | null }[] }),
    ]),
  ]);
  const shown = results.slice(0, PAGE * page);
  const more = results.length > shown.length;
  const filtered = anyActive(filters);
  const save = await saveInfo(viewer?.id, shown.map((r) => r.stepId));

  const labels: Record<string, string> = {};
  for (const g of [...glazes, ...clays]) labels[g.id] = refLabel(g);
  for (const b of brands) if (filters.brands?.includes(b.id)) labels[b.id] = b.name;
  for (const c of named[0].data ?? []) labels[c.id] = c.name;
  for (const p of named[1].data ?? []) labels[p.id] = p.display_name ?? `@${p.username}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">Catalogue</h1>
          <p className="mt-1 max-w-prose text-muted">
            Every glaze firing potters have shared, with photos. Add filters to see what glazes look like alone
            and layered, on your clay, at your cone.
          </p>
        </div>
        {viewer && <Link href="/saved" className="btn-secondary text-sm">♡ Saved</Link>}
      </div>

      <div data-tour="catalogue-filters">
      <FilterBar
        filters={filters}
        labels={labels}
        brands={brands}
        glazePicks={glazePicks.map((p) => toPickerItem(p)!)}
        clayPicks={clayPicks.map((p) => toPickerItem(p)!)}
        collections={joined.map((c) => ({ id: c.id, name: c.name }))}
        signedIn={!!viewer}
        myGlazes={myGlazes}
      />
      </div>

      {filters.mine && myGlazes === 0 && (
        <p role="status" className="rounded-lg bg-gold/20 px-4 py-2.5 text-sm">
          You haven&apos;t joined a collection with glazes yet. <Link href="/collections" className="font-semibold underline">Find your studio&apos;s collection</Link>.
        </p>
      )}

      {!viewer && (
        <p className="rounded-lg bg-brand-soft px-4 py-2.5 text-sm text-brand-dark">
          <Link href="/sign-up" className="font-semibold underline">Join the Mudroom</Link> (it&apos;s free) to see how each
          piece was made, save combinations to try, and filter by your studio&apos;s collections.
        </p>
      )}

      {shown.length === 0 ? (
        <div className="card space-y-2 text-center">
          <p className="font-display text-lg font-bold">{filtered ? "No pieces match yet" : "The catalogue is empty, for now"}</p>
          <p className="text-sm text-muted">
            {filtered
              ? "Try removing a filter. And if you've fired this combination, log it so the next person can see it."
              : "Pieces show here once they've been glaze fired and photographed."}
          </p>
          {viewer && <Link href="/projects/new" className="btn-primary mt-2 text-sm">Log a piece</Link>}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {shown.map((r) => <ResultCard key={r.stepId} r={r} save={save} />)}
          </div>
          {more && (
            <div className="text-center">
              <Link href={`/catalogue?${filterQuery(filters, { page: String(page + 1) })}`} scroll={false} className="btn-secondary">Show more</Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}
