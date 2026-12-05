import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getBrands } from "@/lib/catalog-server";
import { CATALOG, type CatalogKind } from "@/lib/catalog";
import { CatalogPicker } from "@/components/projects/catalog-picker";
import { ConfirmButton } from "@/components/confirm-button";
import { approveCatalogItem, deleteCatalogItem, mergeCatalogItem } from "@/app/admin/actions";

type Pending = {
  id: string;
  brand_id: string;
  line: string | null;
  code: string | null;
  name: string;
  kind: string;
  cones: string[];
  created_by: string | null;
  created_at: string;
  brands: { name: string } | null;
  uses: { count: number }[];
};
type Match = { id: string; code: string | null; name: string; line: string | null };

const STOP = new Set(["the", "and", "glaze", "clay", "body", "with"]);

export default async function Review({ searchParams }: PageProps<"/admin/review">) {
  const sp = await searchParams;
  const supabase = await createClient();
  const fields = "id, brand_id, line, code, name, kind, cones, created_by, created_at, brands(name)";
  const [glazes, clays, brands] = await Promise.all([
    supabase.from("glazes").select(`${fields}, uses:project_steps(count)`).eq("status", "pending").order("created_at"),
    supabase.from("clay_bodies").select(`${fields}, uses:projects(count)`).eq("status", "pending").order("created_at"),
    getBrands(),
  ]);
  const queue: { catalog: CatalogKind; item: Pending }[] = [
    ...((glazes.data ?? []) as unknown as Pending[]).map((item) => ({ catalog: "glazes" as const, item })),
    ...((clays.data ?? []) as unknown as Pending[]).map((item) => ({ catalog: "clays" as const, item })),
  ];

  const userIds = [...new Set(queue.flatMap((q) => (q.item.created_by ? [q.item.created_by] : [])))];
  const { data: people } = userIds.length
    ? await supabase.from("profiles").select("id, username").in("id", userIds)
    : { data: [] };
  const username = new Map((people ?? []).map((p) => [p.id, p.username as string]));

  // Likely duplicates: approved items from the same brand sharing the code or a word of the name.
  const matches = await Promise.all(
    queue.map(async ({ catalog, item }) => {
      const words = item.name.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !STOP.has(w));
      const code = (item.code ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
      const terms = [...(code ? [code] : []), ...words].slice(0, 4);
      if (!terms.length) return [] as Match[];
      const { data } = await supabase
        .from(CATALOG[catalog].table)
        .select("id, code, name, line")
        .eq("brand_id", item.brand_id)
        .eq("status", "approved")
        .or(terms.map((t) => `search.ilike.%${t}%`).join(","))
        .limit(4);
      return (data ?? []) as Match[];
    }),
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Review</h1>
        <p className="mt-1 text-sm text-muted">
          Glazes and clay bodies members added with &ldquo;Can&apos;t find it?&rdquo;. They&apos;re usable
          straight away, marked Unverified. Approve the ones that look right (edit first if needed), or
          merge a duplicate into the item it duplicates: its projects and collections move over.
        </p>
      </div>

      {sp.approved && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Approved.</p>}
      {sp.merged && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Merged. Its projects and collections now use the other item.</p>}
      {sp.merge_error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">Couldn&apos;t merge. Choose a different item and try again.</p>}

      {queue.length === 0 ? (
        <div className="card text-center text-muted">Nothing to review. 🎉</div>
      ) : (
        <ul className="space-y-4">
          {queue.map(({ catalog, item }, i) => {
            const uses = item.uses[0]?.count ?? 0;
            const by = item.created_by ? username.get(item.created_by) : null;
            return (
              <li key={item.id} className="card space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                      {CATALOG[catalog].singular} · {item.kind}
                    </p>
                    <p className="font-display text-xl font-bold">
                      {item.brands?.name} {item.code && <span className="font-mono text-base">{item.code}</span>} {item.name}
                    </p>
                    <p className="text-sm text-muted">
                      {[item.line, item.cones.length ? item.cones.map((c) => `Δ${c}`).join(" ") : null].filter(Boolean).join(" · ")}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      Added {new Date(item.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                      {by && <> by <Link href={`/u/${by}`} className="underline">@{by}</Link></>}
                      {" · "}used in {uses} {catalog === "glazes" ? (uses === 1 ? "glaze layer" : "glaze layers") : uses === 1 ? "project" : "projects"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/admin/${catalog}/${item.id}`} className="btn-secondary text-sm">Edit</Link>
                    <form action={approveCatalogItem}>
                      <input type="hidden" name="catalog" value={catalog} />
                      <input type="hidden" name="id" value={item.id} />
                      <button className="btn-primary text-sm">Approve</button>
                    </form>
                  </div>
                </div>

                {matches[i].length > 0 && (
                  <div className="rounded-xl bg-gold/15 p-3">
                    <p className="text-sm font-semibold">Might be a duplicate of:</p>
                    <ul className="mt-2 space-y-1.5">
                      {matches[i].map((m) => (
                        <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                          <span>{item.brands?.name} {m.code && <span className="font-mono text-xs">{m.code}</span>} {m.name}{m.line && <span className="text-muted"> · {m.line}</span>}</span>
                          <form action={mergeCatalogItem}>
                            <input type="hidden" name="catalog" value={catalog} />
                            <input type="hidden" name="id" value={item.id} />
                            <input type="hidden" name="into" value={m.id} />
                            <ConfirmButton message="Merge into this one? The added item is removed and its projects and collections use this one instead."
                              className="font-semibold text-brand hover:underline">Merge into this</ConfirmButton>
                          </form>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <details className="text-sm">
                  <summary className="cursor-pointer text-muted hover:text-foreground">Merge into another item, or delete</summary>
                  <div className="mt-3 space-y-4">
                    <form action={mergeCatalogItem} className="space-y-2">
                      <input type="hidden" name="catalog" value={catalog} />
                      <input type="hidden" name="id" value={item.id} />
                      <CatalogPicker type={catalog} name="into" label="Merge into" brands={brands} picks={[]} allowAdd={false} />
                      <ConfirmButton message="Merge into the chosen item? The added item is removed and its projects and collections use the chosen one instead."
                        className="btn-secondary text-sm">Merge</ConfirmButton>
                    </form>
                    {uses === 0 && (
                      <form action={deleteCatalogItem}>
                        <input type="hidden" name="catalog" value={catalog} />
                        <input type="hidden" name="id" value={item.id} />
                        <ConfirmButton message="Delete this item?" className="text-red-700 hover:underline">Delete it (nothing uses it)</ConfirmButton>
                      </form>
                    )}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
