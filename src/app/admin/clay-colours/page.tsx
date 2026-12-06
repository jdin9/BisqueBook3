import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { RECIPE_BRAND } from "@/lib/catalog";
import { ClayColourRow } from "@/components/admin/clay-colour-row";

type Row = {
  id: string; name: string; code: string | null; line: string | null; kind: string;
  colours: string[]; status: string; brands: { name: string } | null;
};

/** Tag every clay body's fired colour. The catalogue's "Clay colour" filter uses these. */
export default async function ClayColours({ searchParams }: PageProps<"/admin/clay-colours">) {
  const sp = await searchParams;
  const all = sp.show === "all";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const supabase = await createClient();
  const [{ data }, { count: total }, { count: missing }] = await Promise.all([
    (() => {
      let req = supabase.from("clay_bodies").select("id, name, code, line, kind, colours, status, brands(name)")
        .neq("status", "rejected").order("name").limit(500);
      if (!all) req = req.eq("colours", "{}");
      if (q) req = req.ilike("search", `%${q.toLowerCase().replace(/[%_\\]/g, "")}%`);
      return req;
    })(),
    supabase.from("clay_bodies").select("id", { count: "exact", head: true }).neq("status", "rejected"),
    supabase.from("clay_bodies").select("id", { count: "exact", head: true }).neq("status", "rejected").eq("colours", "{}"),
  ]);
  const rows = ((data ?? []) as unknown as Row[])
    .sort((a, b) => (a.brands?.name ?? "").localeCompare(b.brands?.name ?? "") || a.name.localeCompare(b.name));
  const done = (total ?? 0) - (missing ?? 0);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-bold">Clay colours</h1>
        <p className="mt-1 max-w-prose text-sm text-muted">
          The fired colour of each clay body. The catalogue&apos;s &ldquo;Clay colour&rdquo; filter uses these, so
          &ldquo;white&rdquo; shows pieces on any white clay. Clays with a colour in their name are tagged
          automatically (&ldquo;speck&rdquo; adds speckled); for the rest, the first potter to log a glaze firing on
          the clay is asked its colour. Tap a colour here to correct one.
        </p>
        <p className="mt-2 text-sm font-semibold">{done} of {total ?? 0} clay bodies have a colour</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <nav className="flex gap-1 rounded-full border border-line bg-surface p-1 text-sm" aria-label="Show">
          {[["", `Missing a colour (${missing ?? 0})`], ["all", "All"]].map(([v, l]) => (
            <Link key={v} href={`/admin/clay-colours${v ? "?show=all" : ""}${q ? `${v ? "&" : "?"}q=${encodeURIComponent(q)}` : ""}`}
              aria-current={(v === "all") === all ? "page" : undefined}
              className={`rounded-full px-3 py-1 ${(v === "all") === all ? "bg-brand text-white" : "text-muted hover:text-foreground"}`}>
              {l}
            </Link>
          ))}
        </nav>
        <form className="flex gap-2">
          {all && <input type="hidden" name="show" value="all" />}
          <input name="q" defaultValue={q} type="search" placeholder="Search clays" aria-label="Search clays" className="field-input w-48 py-1.5" />
          <button className="btn-secondary px-4 py-1.5 text-sm">Search</button>
        </form>
      </div>

      {rows.length === 0 ? (
        <div className="card text-center text-muted">{all || q ? "No clay bodies match." : "Every clay body has a colour. 🎉"}</div>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {rows.map((r) => {
            const brand = r.brands?.name ?? "";
            const recipe = brand === RECIPE_BRAND;
            return (
              <ClayColourRow key={r.id} id={r.id} colours={r.colours}
                title={recipe ? r.name : `${brand} ${r.code ? `${r.code} ` : ""}${r.name}`}
                detail={[recipe ? `Own clay ${r.line ?? ""}` : r.line, r.kind, r.status === "pending" && "Unverified"].filter(Boolean).join(" · ")} />
            );
          })}
        </ul>
      )}
      {rows.length === 500 && <p className="text-sm text-muted">Showing the first 500. Search to narrow it down.</p>}
    </div>
  );
}
