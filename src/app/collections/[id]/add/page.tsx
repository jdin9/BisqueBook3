import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/profile";
import { collectionRole, getCollection } from "@/lib/collections";
import { addAllMatching, addItem } from "@/app/collections/actions";
import { SubmitButton } from "@/components/form-bits";
import { AddMissingToCollection } from "@/components/collections/add-missing-to-collection";

export const metadata: Metadata = { title: "Add to collection" };

const UUID = /^[0-9a-f-]{36}$/i;
const PAGE = 60;

type Row = { id: string; name: string; code: string | null; line: string | null; kind: string; retired: boolean; brands: { name: string } };

export default async function AddItemsPage({ params, searchParams }: PageProps<"/collections/[id]/add">) {
  const { id } = await params;
  const sp = await searchParams;
  const profile = await getCurrentProfile();
  if (!profile) redirect(`/sign-in?next=/collections/${id}/add`);
  const c = await getCollection(id);
  if (!c) notFound();
  const { canEdit } = await collectionRole(c, profile.id);
  if (!canEdit) redirect(`/collections/${id}`);

  const type = sp.type === "clays" ? "clays" : "glazes";
  const table = type === "clays" ? "clay_bodies" : "glazes";
  const q = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const brand = typeof sp.brand === "string" && UUID.test(sp.brand) ? sp.brand : "";
  const line = typeof sp.line === "string" ? sp.line.slice(0, 80) : "";
  const filtered = Boolean(q || brand);

  const supabase = await createClient();
  // Brands that make this type of thing, and the lines within the chosen brand.
  const { data: brandRows } = await supabase
    .from("brands")
    .select(`id, name, items:${table}(count)`)
    .order("name");
  const brands = ((brandRows ?? []) as unknown as { id: string; name: string; items: { count: number }[] }[])
    .filter((b) => (b.items[0]?.count ?? 0) > 0);
  let lines: string[] = [];
  if (brand) {
    const { data } = await supabase.from(table).select("line").eq("brand_id", brand).not("line", "is", null).limit(2000);
    lines = [...new Set((data ?? []).map((r) => r.line as string))].sort();
  }

  let results: Row[] = [];
  let total = 0;
  if (filtered) {
    let query = supabase
      .from(table)
      .select("id, name, code, line, kind, retired, brands(name)", { count: "exact" })
      .order("brands(name)")
      .order("line", { nullsFirst: true })
      .order("code")
      .order("name")
      .limit(PAGE);
    const safe = q.replace(/[%_\\]/g, " ").trim().toLowerCase();
    if (safe) query = query.ilike("search", `%${safe}%`);
    if (brand) query = query.eq("brand_id", brand);
    if (line) query = query.eq("line", line);
    const { data, count } = await query;
    results = (data ?? []) as unknown as Row[];
    total = count ?? 0;
  }
  const inCollection = new Set((type === "glazes" ? c.glazeItems : c.clayItems).map((i) => i.id));
  const noun = type === "glazes" ? "glazes" : "clay bodies";

  return (
    <div className="space-y-6">
      <Link href={`/collections/${c.id}${type === "clays" ? "?tab=clays" : ""}`} className="text-sm text-muted hover:text-foreground">← {c.name}</Link>

      {sp.new && (
        <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Collection created. Now add what&apos;s on the shelf.
        </p>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Add {noun}</h1>
        <div className="flex gap-1 rounded-full border border-line bg-surface p-1 text-sm">
          {(["glazes", "clays"] as const).map((t) => (
            <Link key={t} href={`/collections/${c.id}/add?type=${t}`}
              className={`rounded-full px-4 py-1.5 ${t === type ? "bg-brand text-white" : "text-muted hover:text-foreground"}`}>
              {t === "glazes" ? "Glazes" : "Clay bodies"}
            </Link>
          ))}
        </div>
      </div>

      <form role="search" className="card grid gap-3 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end">
        <input type="hidden" name="type" value={type} />
        <div>
          <label htmlFor="q" className="field-label">Search</label>
          <input id="q" name="q" defaultValue={q} className="field-input"
            placeholder={type === "glazes" ? "Name or code, e.g. blue rutile or PC-20" : "Name or code, e.g. B-Mix or M370"} />
        </div>
        <div>
          <label htmlFor="brand" className="field-label">Brand</label>
          <select id="brand" name="brand" defaultValue={brand} className="field-input">
            <option value="">Any brand</option>
            {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>
        {lines.length > 0 && (
          <div>
            <label htmlFor="line" className="field-label">Line</label>
            <select id="line" name="line" defaultValue={line} className="field-input">
              <option value="">Any line</option>
              {lines.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>
        )}
        <button className="btn-primary">Find</button>
      </form>

      {typeof sp.added === "string" && (
        <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Added {sp.added} {noun} (any already in the collection were kept as they were).{" "}
          <Link href={`/collections/${c.id}${type === "clays" ? "?tab=clays" : ""}`} className="font-semibold underline">See the collection</Link>
        </p>
      )}
      {typeof sp.failed === "string" && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">Couldn&apos;t add them. Please try again.</p>
      )}

      {!filtered ? (
        <p className="text-muted">
          Search by name or code, or pick a brand to see everything it makes. Pick a brand and a line to
          add a whole range at once.
        </p>
      ) : results.length === 0 ? (
        <div className="card text-muted">
          Nothing matches. Check the spelling, or try just the code. Still missing? Add it below.
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">
              {total.toLocaleString()} {total === 1 ? "match" : "matches"}
              {total > PAGE && `, showing the first ${PAGE}. Narrow the search to see the rest`}
            </p>
            {total <= 500 && (
              <form action={addAllMatching}>
                <input type="hidden" name="collection_id" value={c.id} />
                <input type="hidden" name="type" value={type} />
                <input type="hidden" name="q" value={q} />
                <input type="hidden" name="brand" value={brand} />
                <input type="hidden" name="line" value={line} />
                <SubmitButton className="btn-secondary text-sm" pendingText="Adding…">
                  Add all {total.toLocaleString()}
                </SubmitButton>
              </form>
            )}
          </div>
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {results.map((r) => {
              const has = inCollection.has(r.id);
              return (
                <li key={r.id} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate">
                      {r.code && <span className="mr-2 font-mono text-xs text-muted">{r.code}</span>}
                      <span className="font-medium">{r.name}</span>
                    </p>
                    <p className="truncate text-xs text-muted">
                      {[r.brands.name, r.line, r.kind === "underglaze" && "underglaze", r.retired && "discontinued"]
                        .filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  {has ? (
                    <span className="shrink-0 text-sm font-medium text-brand">✓ Added</span>
                  ) : (
                    <form action={addItem} className="shrink-0">
                      <input type="hidden" name="collection_id" value={c.id} />
                      <input type="hidden" name="type" value={type} />
                      <input type="hidden" name="item_id" value={r.id} />
                      <SubmitButton className="rounded-full border border-brand px-4 py-1.5 text-sm font-semibold text-brand hover:bg-brand-soft" pendingText="…">
                        Add
                      </SubmitButton>
                    </form>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <AddMissingToCollection collectionId={c.id} type={type} query={q}
        brands={brands.map((b) => ({ id: b.id, name: b.name }))} />
    </div>
  );
}
