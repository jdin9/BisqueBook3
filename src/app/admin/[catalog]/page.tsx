import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getBrands } from "@/lib/catalog-server";
import { CATALOG, isCatalogKind, type CatalogItem } from "@/lib/catalog";

const PAGE_SIZE = 50;

export default async function CatalogList({ params, searchParams }: PageProps<"/admin/[catalog]">) {
  const { catalog } = await params;
  if (!isCatalogKind(catalog)) notFound();
  const config = CATALOG[catalog];
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const brand = typeof sp.brand === "string" ? sp.brand : "";
  const page = Math.max(1, Number(sp.page) || 1);

  const supabase = await createClient();
  let query = supabase
    .from(config.table)
    .select("id, brand_id, line, name, code, kind, cones, colours, retired, status, brands(name)", { count: "exact" });
  if (brand) query = query.eq("brand_id", brand);
  if (q) {
    // Strip characters that have meaning in PostgREST filters.
    const safe = q.replace(/[%_\\]/g, " ").trim();
    if (safe) query = query.ilike("search", `%${safe.toLowerCase()}%`);
  }
  const [{ data, count }, brands] = await Promise.all([
    query
      .order("brands(name)")
      .order("line", { nullsFirst: true })
      .order("code", { nullsFirst: false })
      .order("name")
      .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1),
    getBrands(),
  ]);
  const items = (data ?? []) as unknown as CatalogItem[];
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const link = (p: number) => {
    const s = new URLSearchParams();
    if (q) s.set("q", q);
    if (brand) s.set("brand", brand);
    if (p > 1) s.set("page", String(p));
    const str = s.toString();
    return `/admin/${catalog}${str ? `?${str}` : ""}`;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">{config.title}</h1>
        <div className="flex gap-2">
          <Link href={`/admin/${catalog}/bulk`} className="btn-secondary text-sm">Bulk add</Link>
          <Link href={`/admin/${catalog}/new`} className="btn-primary text-sm">Add {config.singular}</Link>
        </div>
      </div>

      {sp.saved && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Saved.</p>}
      {sp.deleted && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Deleted.</p>}

      <form className="flex flex-wrap gap-2" role="search">
        <input name="q" defaultValue={q} placeholder="Search name, code or line" aria-label="Search"
          className="field-input min-w-0 basis-full sm:max-w-xs sm:basis-auto sm:flex-1" />
        <select name="brand" defaultValue={brand} aria-label="Brand" className="field-input w-auto">
          <option value="">All brands</option>
          {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <button className="btn-secondary text-sm">Search</button>
      </form>

      <p className="text-sm text-muted">
        {total.toLocaleString()} {total === 1 ? config.singular : config.plural}
        {pages > 1 && ` · page ${page} of ${pages}`}
      </p>

      {items.length === 0 ? (
        <div className="card text-center text-muted">
          Nothing here yet. <Link href={`/admin/${catalog}/new`} className="text-brand underline">Add one</Link>{" "}
          or <Link href={`/admin/${catalog}/bulk`} className="text-brand underline">paste a list</Link>.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-2.5 font-medium">Brand</th>
                <th className="hidden px-4 py-2.5 font-medium sm:table-cell">Line</th>
                <th className="px-4 py-2.5 font-medium">Code</th>
                <th className="px-4 py-2.5 font-medium">Name</th>
                <th className="hidden px-4 py-2.5 font-medium sm:table-cell">Type</th>
                <th className="hidden px-4 py-2.5 font-medium sm:table-cell">Cones</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-b border-line last:border-0 hover:bg-background">
                  <td className="px-4 py-2.5">{item.brands?.name}</td>
                  <td className="hidden px-4 py-2.5 text-muted sm:table-cell">{item.line}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{item.code}</td>
                  <td className="px-4 py-2.5">
                    <Link href={`/admin/${catalog}/${item.id}`} className="font-medium text-brand hover:underline">
                      {item.name}
                    </Link>
                    {item.retired && <span className="ml-2 rounded-full bg-line px-2 py-0.5 text-xs text-muted">Discontinued</span>}
                    {item.status !== "approved" && <span className="ml-2 rounded-full bg-gold/30 px-2 py-0.5 text-xs">{item.status}</span>}
                  </td>
                  <td className="hidden px-4 py-2.5 capitalize text-muted sm:table-cell">{item.kind}</td>
                  <td className="hidden px-4 py-2.5 text-muted sm:table-cell">{item.cones.map((c) => `Δ${c}`).join(" ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <div className="flex justify-between text-sm">
          {page > 1 ? <Link href={link(page - 1)} className="text-brand hover:underline">← Previous</Link> : <span />}
          {page < pages && <Link href={link(page + 1)} className="text-brand hover:underline">Next →</Link>}
        </div>
      )}
    </div>
  );
}
