import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { InviteCodeForm, StarterCatalogForm } from "@/components/admin/catalog-forms";
import starter from "@/data/starter-catalog.json";
import { pendingReviewCount } from "@/lib/catalog-server";

export default async function AdminHome() {
  const supabase = await createClient();
  const count = (table: string) => supabase.from(table).select("id", { count: "exact", head: true });
  const [glazes, clays, brands, settings, pending, noColour] = await Promise.all([
    count("glazes"),
    count("clay_bodies"),
    count("brands"),
    supabase.from("site_settings").select("invite_code").maybeSingle(),
    pendingReviewCount(),
    supabase.from("clay_bodies").select("id", { count: "exact", head: true }).neq("status", "rejected").eq("colours", "{}"),
  ]);
  const code = settings.data?.invite_code ?? null;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold">Admin</h1>

      {pending > 0 && (
        <Link href="/admin/review" className="card flex items-center justify-between gap-3 border-gold transition hover:border-brand">
          <span>
            <span className="font-display text-lg font-bold">{pending} to review</span>
            <span className="block text-sm text-muted">Glazes and clay bodies members added. They show as Unverified until you check them.</span>
          </span>
          <span className="text-brand">Review →</span>
        </Link>
      )}

      {(noColour.count ?? 0) > 0 && (
        <Link href="/admin/clay-colours" className="card flex items-center justify-between gap-3 transition hover:border-brand">
          <span>
            <span className="font-display text-lg font-bold">{noColour.count} clay bodies need a colour</span>
            <span className="block text-sm text-muted">No colour in their name. Potters are asked when they first fire on one, or you can tag them now.</span>
          </span>
          <span className="text-brand">Tag colours →</span>
        </Link>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { href: "/admin/glazes", label: "Glazes", n: glazes.count },
          { href: "/admin/clays", label: "Clay bodies", n: clays.count },
          { href: "/admin/glazes", label: "Brands", n: brands.count },
        ].map((s) => (
          <Link key={s.label} href={s.href} className="card transition hover:border-brand">
            <p className="text-sm text-muted">{s.label}</p>
            <p className="font-display text-3xl font-bold">{(s.n ?? 0).toLocaleString()}</p>
          </Link>
        ))}
      </div>

      <section className="card space-y-3">
        <div>
          <h2 className="font-display text-xl font-bold">Starter catalog</h2>
          <p className="mt-1 text-sm text-muted">
            {starter.glazes.length.toLocaleString()} glazes and underglazes and{" "}
            {starter.clays.length.toLocaleString()} clay bodies from{" "}
            {new Set([...starter.glazes, ...starter.clays].map((r) => r[0])).size} brands, gathered from
            the makers&apos; and suppliers&apos; own product lists. Safe to press more than once: anything
            already in the catalog is skipped.
          </p>
        </div>
        <StarterCatalogForm />
      </section>

      <section className="card space-y-3">
        <div>
          <h2 className="font-display text-xl font-bold">
            {code ? "Private testing: on" : "Open to the public"}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {code
              ? "Only people with the invite code can sign up, and search engines are asked not to list the site. When you're ready to launch, open it to the public."
              : "Anyone can sign up. Set an invite code to go back to private testing."}
          </p>
        </div>
        <InviteCodeForm code={code} />
      </section>
    </div>
  );
}
