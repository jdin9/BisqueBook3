import { wishInfo } from "@/lib/wishlist";
import { WishButton } from "@/components/catalog/wish-button";
import Link from "next/link";
import { getCurrentProfile } from "@/lib/profile";
import { catalogueResults, refLabel } from "@/lib/projects";
import { saveInfo } from "@/lib/saved";
import { companions, getRatings, resultCount, shelfFor, type CatalogDetail } from "@/lib/catalog-pages";
import { CATALOG, CLAY_COLOURS, CONES, catalogHref } from "@/lib/catalog";
import { ATMOSPHERES } from "@/lib/project-options";
import { filterQuery, type Filters } from "@/lib/catalogue-filters";
import { ResultCard } from "@/components/projects/result-card";
import { UnverifiedTag } from "@/components/projects/catalog-picker";
import { RatingSummary, RatingsSection } from "@/components/catalog/ratings";
import { AutoSubmitSelect } from "@/components/catalog/auto-submit";

type Params = Record<string, string | string[] | undefined>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PAGE = 24;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

/** A glaze's or clay body's page: what it is, every piece made with it, what it's used with, and ratings. */
export async function CatalogItemPage({ type, item, sp }: { type: "glazes" | "clays"; item: CatalogDetail; sp: Params }) {
  const glaze = type === "glazes";
  const noun = glaze ? (item.kind === "underglaze" ? "underglaze" : "glaze") : "clay body";
  const viewer = await getCurrentProfile();

  // Which pieces: a glaze alone, with one other glaze, or (clay) with one glaze; plus cone, atmosphere, clay colour.
  const other = UUID.test(one(sp.with)) && one(sp.with) !== item.id ? one(sp.with) : "";
  const solo = glaze && !other && sp.solo === "1";
  const cone = CONES.includes(one(sp.cone)) ? one(sp.cone) : "";
  const atm = (ATMOSPHERES as readonly string[]).includes(one(sp.atm)) ? one(sp.atm) : "";
  const clayColour = glaze && CLAY_COLOURS.includes(one(sp.clay_colour)) ? one(sp.clay_colour) : "";
  const filters: Filters = glaze
    ? { glazes: other ? [item.id, other] : [item.id], ...(solo && { exact: true }) }
    : { clays: [item.id], ...(other && { glazes: [other] }) };
  if (cone) filters.cones = [cone];
  if (atm) filters.atmospheres = [atm];
  if (clayColour) filters.clay_colours = [clayColour];

  const [results, total, mates, ratings, shelf] = await Promise.all([
    catalogueResults(filters, { limit: PAGE }),
    resultCount(filters),
    companions(type, item.id),
    getRatings(type, item.id, viewer?.id ?? null),
    viewer ? shelfFor(type, item.id, viewer.id) : Promise.resolve(null),
  ]);
  const wish = glaze && !item.recipe_owner ? await wishInfo(item.id, viewer?.id ?? null) : null;
  const save = await saveInfo(viewer?.id, results.map((r) => r.stepId));
  const otherRef = other ? mates.find((m) => m.glaze.id === other)?.glaze : undefined;
  const here = `/${type}/${item.id}`;
  const link = (q: Record<string, string>) => {
    const p = new URLSearchParams(Object.entries(q).filter(([, v]) => v));
    const s = p.toString();
    return `${here}${s ? `?${s}` : ""}#pieces`;
  };
  const keep = { cone, atm, clay_colour: clayColour };
  const catalogueLink = `/catalogue?${filterQuery({ ...filters, exact: undefined })}`;
  const kindLabel = CATALOG[type].kinds.find((k) => k.value === item.kind)?.label ?? cap(item.kind);

  return (
    <div className="space-y-10">
      <section className="space-y-2">
        <Link href="/catalogue" className="text-sm text-muted hover:text-foreground">← Catalogue</Link>
        <p className="text-sm text-muted">
          {[item.brand, item.line, item.code].filter(Boolean).join(" · ")}
        </p>
        <h1 className="font-display text-3xl font-bold sm:text-4xl">
          {item.name}
          {item.status === "pending" && <UnverifiedTag />}
        </h1>
        <p className="text-sm">
          {[
            kindLabel,
            item.cones.length > 0 && item.cones.map((c) => `Δ${c}`).join(" "),
            glaze && item.finishes.length > 0 && item.finishes.map(cap).join(", "),
            !glaze && item.colours.length > 0 && `Fires ${item.colours.join(", ")}`,
          ].filter(Boolean).join(" · ")}
          {item.retired && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">Discontinued</span>}
        </p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <RatingSummary ratings={ratings} />
          {wish && <WishButton glazeId={item.id} wanted={wish.wanted} count={wish.count} signedIn={!!viewer} />}
          {item.source_url && (
            <a href={item.source_url} target="_blank" rel="noreferrer" className="text-sm font-semibold text-brand hover:underline">Maker&apos;s page ↗</a>
          )}
        </div>
      </section>

      {shelf && (shelf.has.length > 0 || shelf.without.length > 0) && (
        <section className="card space-y-1 text-sm">
          {shelf.has.length > 0 ? (
            <p>
              <span className="font-semibold">✓ On your shelf</span> in{" "}
              {shelf.has.map((c, i) => (
                <span key={c.id}>{i > 0 && ", "}<Link href={`/collections/${c.id}`} className="underline">{c.name}</Link></span>
              ))}
            </p>
          ) : (
            <p className="font-semibold">Not in your collections</p>
          )}
          {shelf.without.length > 0 && (
            <p className="text-muted">
              Want it at your studio?{" "}
              {shelf.without.map((c, i) => (
                <span key={c.id}>{i > 0 && " · "}
                  <Link href={`/collections/${c.id}/suggest?type=${type}`} className="font-semibold text-brand hover:underline">Suggest it to {c.name}</Link>
                </span>
              ))}
            </p>
          )}
        </section>
      )}

      {mates.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold">{glaze ? "Often layered with" : "Glazes used most on this clay"}</h2>
          <ul className="flex flex-wrap gap-2">
            {mates.map((m) => (
              <li key={m.glaze.id} className="inline-flex items-center overflow-hidden rounded-full border border-line bg-surface text-sm">
                <Link href={link({ with: m.glaze.id, ...keep })} scroll={false}
                  className={`px-3 py-1.5 hover:bg-brand-soft ${m.glaze.id === other ? "bg-brand-soft font-semibold" : ""}`}
                  title={glaze ? "Show the pieces with both" : "Show the pieces on this clay with it"}>
                  {refLabel(m.glaze)} <span className="text-muted">· {m.pieces}</span>
                </Link>
                <Link href={catalogHref("glazes", m.glaze)} aria-label={`${refLabel(m.glaze)} page`} title="Its page"
                  className="border-l border-line px-2.5 py-1.5 text-muted hover:bg-brand-soft hover:text-foreground">→</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section id="pieces" className="scroll-mt-24 space-y-4">
        <h2 className="font-display text-2xl font-bold">
          Pieces made with it <span className="text-lg font-normal text-muted">{total >= 1000 ? "1,000+" : total}</span>
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          {glaze && (
            <nav aria-label="Pieces" className="flex gap-1 rounded-full border border-line bg-surface p-1 text-sm">
              {[["", "All pieces"], ["1", "On its own"]].map(([v, l]) => {
                const on = !other && (v === "1") === solo;
                return (
                  <Link key={l} href={link({ solo: v, ...keep })} scroll={false} aria-current={on ? "page" : undefined}
                    className={`rounded-full px-3 py-1 ${on ? "bg-brand text-white" : "text-muted hover:text-foreground"}`}>{l}</Link>
                );
              })}
            </nav>
          )}
          {other && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand px-3 py-1 text-sm text-white">
              With {otherRef ? refLabel(otherRef) : "another glaze"}
              <Link href={link(keep)} scroll={false} aria-label="Show all pieces" className="text-white/80 hover:text-white">×</Link>
            </span>
          )}
          <form className="flex flex-wrap items-center gap-2" action={here}>
            {other && <input type="hidden" name="with" value={other} />}
            {solo && <input type="hidden" name="solo" value="1" />}
            <AutoSubmitSelect name="cone" value={cone} label="Cone">
              <option value="">Any cone</option>
              {CONES.map((c) => <option key={c} value={c}>Δ{c}</option>)}
            </AutoSubmitSelect>
            <AutoSubmitSelect name="atm" value={atm} label="Atmosphere">
              <option value="">Any atmosphere</option>
              {ATMOSPHERES.map((a) => <option key={a} value={a}>{cap(a)}</option>)}
            </AutoSubmitSelect>
            {glaze && (
              <AutoSubmitSelect name="clay_colour" value={clayColour} label="Clay colour">
                <option value="">Any clay</option>
                {CLAY_COLOURS.map((c) => <option key={c} value={c}>On {c} clay</option>)}
              </AutoSubmitSelect>
            )}
            <noscript><button className="btn-secondary px-3 py-1.5 text-sm">Show</button></noscript>
          </form>
        </div>

        {results.length === 0 ? (
          <div className="card space-y-2 text-center">
            <p className="font-display text-lg font-bold">{other || solo || cone || atm || clayColour ? "No pieces match yet" : "No pieces yet"}</p>
            <p className="text-sm text-muted">
              Pieces show here once someone logs a glaze firing with a photo. {viewer ? "Fired one? Log it so the next potter can see it." : ""}
            </p>
            {viewer && <Link href="/projects/new" className="btn-primary mt-2 text-sm">Log a piece</Link>}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {results.map((r) => <ResultCard key={r.stepId} r={r} save={save} />)}
            </div>
            {total > results.length && (
              <Link href={catalogueLink} className="inline-block text-sm font-semibold text-brand hover:underline">
                See all {total >= 1000 ? "" : total} in the catalogue, with more filters →
              </Link>
            )}
          </>
        )}
      </section>

      <RatingsSection type={type} id={item.id} noun={noun} ratings={ratings} signedIn={!!viewer}
        status={{ rated: sp.rated === "1", unrated: sp.unrated === "1", error: one(sp.rating_error) || undefined }} />
    </div>
  );
}
