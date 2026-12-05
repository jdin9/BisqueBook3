import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentProfile } from "@/lib/profile";
import { getBrands } from "@/lib/catalog-server";
import { catalogRefs, catalogueResults, myGlazeCount, quickPicks, refLabel, toPickerItem } from "@/lib/projects";
import { ATMOSPHERES } from "@/lib/project-options";
import { CONES } from "@/lib/catalog";
import { CatalogueFilters } from "@/components/catalogue/catalogue-filters";
import { ResultCard } from "@/components/projects/result-card";

export const metadata: Metadata = {
  title: "Catalogue",
  description: "Glaze combinations potters have fired, with photos: search by glaze, cone and atmosphere.",
};

const PAGE = 24;

export default async function Catalogue({ searchParams }: PageProps<"/catalogue">) {
  const sp = await searchParams;
  const list = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);
  const glazeIds = [...new Set(list(sp.g))].slice(0, 6);
  const cone = typeof sp.cone === "string" && CONES.includes(sp.cone) ? sp.cone : "";
  const atmosphere = typeof sp.atm === "string" && (ATMOSPHERES as readonly string[]).includes(sp.atm) ? sp.atm : "";
  const page = Math.min(40, Math.max(1, Number(sp.page) || 1));

  const viewer = await getCurrentProfile();
  const mine = !!viewer && sp.mine === "1";
  const [chosen, brands, picks, myGlazes, results] = await Promise.all([
    catalogRefs("glazes", glazeIds),
    getBrands(),
    viewer ? quickPicks(viewer.id, "glazes") : Promise.resolve([]),
    viewer ? myGlazeCount(viewer.id) : Promise.resolve(0),
    // One extra tells us whether there's a next page.
    catalogueResults({ glazes: glazeIds, mine, cone, atmosphere, limit: PAGE * page + 1 }),
  ]);
  const shown = results.slice(0, PAGE * page);
  const more = results.length > shown.length;
  const filtered = glazeIds.length || cone || atmosphere || mine;
  const nextPage = new URLSearchParams();
  for (const id of glazeIds) nextPage.append("g", id);
  if (cone) nextPage.set("cone", cone);
  if (atmosphere) nextPage.set("atm", atmosphere);
  if (mine) nextPage.set("mine", "1");
  nextPage.set("page", String(page + 1));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold sm:text-4xl">Catalogue</h1>
        <p className="mt-1 max-w-prose text-muted">
          Every glaze firing potters have shared, with photos. Choose glazes to see what they look like alone
          and layered with others.
        </p>
      </div>

      <CatalogueFilters
        brands={brands}
        picks={picks.map((p) => toPickerItem(p)!)}
        glazes={chosen.map((g) => ({ id: g.id, label: refLabel(g) }))}
        cone={cone}
        atmosphere={atmosphere}
        mine={mine}
        signedIn={!!viewer}
        myGlazes={myGlazes}
        atmospheres={ATMOSPHERES}
      />

      {mine && myGlazes === 0 && (
        <p role="status" className="rounded-lg bg-gold/20 px-4 py-2.5 text-sm">
          &ldquo;Only glazes I have&rdquo; uses the collections you&apos;ve joined, and you haven&apos;t joined one
          yet. <Link href="/collections" className="font-semibold underline">Find your studio&apos;s collection</Link>.
        </p>
      )}

      {!viewer && (
        <p className="rounded-lg bg-brand-soft px-4 py-2.5 text-sm text-brand-dark">
          <Link href="/sign-up" className="font-semibold underline">Join the Mudroom</Link> (it&apos;s free) to see how each
          piece was made, and to show only combinations you can make with your studio&apos;s glazes.
        </p>
      )}

      {shown.length === 0 ? (
        <div className="card space-y-2 text-center">
          <p className="font-display text-lg font-bold">{filtered ? "No pieces match yet" : "The catalogue is empty, for now"}</p>
          <p className="text-sm text-muted">
            {filtered
              ? "Try fewer glazes or a different cone. And if you've fired this combination, log it so the next person can see it."
              : "Pieces show here once they've been glaze fired and photographed."}
          </p>
          {viewer && <Link href="/projects/new" className="btn-primary mt-2 text-sm">Log a piece</Link>}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {shown.map((r) => <ResultCard key={r.stepId} r={r} />)}
          </div>
          {more && (
            <div className="text-center">
              <Link href={`/catalogue?${nextPage}`} scroll={false} className="btn-secondary">Show more</Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}
