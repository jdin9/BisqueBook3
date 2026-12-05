import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { recipesOwnedBy } from "@/lib/recipes";

export const metadata: Metadata = { title: "My recipes" };

export default async function MyRecipes({ searchParams }: PageProps<"/recipes">) {
  const viewer = await getCurrentProfile();
  if (!viewer) redirect("/sign-in?next=/recipes");
  const [recipes, { deleted }] = await Promise.all([recipesOwnedBy(viewer.id), searchParams]);

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/projects" className="text-sm text-muted hover:text-foreground">← My projects</Link>
          <h1 className="mt-1 font-display text-3xl font-bold sm:text-4xl">My recipes</h1>
          <p className="mt-1 text-muted">Glazes you mix yourself. Log them in a project like any other glaze.</p>
        </div>
        <Link href="/recipes/new" className="btn-primary">Add a recipe</Link>
      </section>

      {deleted && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Recipe deleted.</p>}

      {recipes.length === 0 ? (
        <div className="card space-y-2 text-center">
          <p className="font-display text-lg font-bold">No recipes yet</p>
          <p className="text-sm text-muted">
            Add a glaze you mix yourself, with its ingredients if you like. You can also add one while
            logging a glaze layer: choose &ldquo;Can&apos;t find it?&rdquo; then &ldquo;My own recipe&rdquo;.
          </p>
          <Link href="/recipes/new" className="btn-primary mt-2">Add your first recipe</Link>
        </div>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {recipes.map((r) => (
            <li key={r.id}>
              <Link href={`/recipes/${r.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-background">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{r.name}</span>
                  <span className="block truncate text-xs text-muted">
                    {[r.kind === "underglaze" ? "Underglaze" : "Glaze", r.cones.map((c) => `Δ${c}`).join(" ")].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className="shrink-0 text-sm text-brand">View →</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
