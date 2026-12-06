import { ReportButton } from "@/components/moderation/report-button";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { ProjectCard } from "@/components/projects/project-card";
import { getCurrentProfile } from "@/lib/profile";
import { getRecipe, projectsUsing } from "@/lib/recipes";
import { getRatings } from "@/lib/catalog-pages";
import { RatingsSection } from "@/components/catalog/ratings";

export async function generateMetadata({ params }: PageProps<"/recipes/[id]">): Promise<Metadata> {
  const r = await getRecipe((await params).id);
  return { title: r ? `${r.name} (recipe)` : "Recipe not found" };
}

export default async function RecipePage({ params, searchParams }: PageProps<"/recipes/[id]">) {
  const { id } = await params;
  const [recipe, viewer, sp] = await Promise.all([getRecipe(id), getCurrentProfile(), searchParams]);
  if (!recipe) notFound();
  const [projects, ratings] = await Promise.all([
    projectsUsing(recipe.type, recipe.id),
    getRatings(recipe.type, recipe.id, viewer?.id ?? null),
  ]);
  const clay = recipe.type === "clays";
  const isOwner = !!viewer && viewer.id === recipe.owner?.id;
  const owner = recipe.owner;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      {isOwner && <Link href="/recipes" className="text-sm text-muted hover:text-foreground">← My recipes</Link>}
      {sp.saved && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Recipe saved.</p>}

      <section className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">
          {clay ? `Own clay · ${recipe.kind}` : `Custom ${recipe.kind === "underglaze" ? "underglaze" : "glaze"} recipe`}
          {recipe.cones.length > 0 && ` · ${recipe.cones.map((c) => `Δ${c}`).join(" ")}`}
        </p>
        <h1 className="font-display text-3xl font-bold sm:text-4xl">{recipe.name}</h1>
        {owner && (
          <Link href={`/u/${owner.username}`} className="inline-flex items-center gap-2 text-sm hover:underline">
            <Avatar url={owner.avatar_url} name={owner.display_name ?? owner.username} size={24} />
            {owner.display_name ?? `@${owner.username}`}
          </Link>
        )}
        {isOwner && (
          <div><Link href={`/recipes/${recipe.id}/edit`} className="btn-secondary text-sm">Edit recipe</Link></div>
        )}
      </section>

      <section className="card space-y-2">
        <h2 className="font-display text-xl font-bold">{clay ? "Recipe or how it was made" : "Recipe"}</h2>
        {!viewer ? (
          <div className="space-y-3">
            <p className="text-sm text-muted">Join the Mudroom (it&apos;s free) to see the recipe.</p>
            <div className="flex flex-wrap gap-2">
              <Link href={`/sign-up?next=/recipes/${recipe.id}`} className="btn-primary text-sm">Join to see it</Link>
              <Link href={`/sign-in?next=/recipes/${recipe.id}`} className="btn-secondary text-sm">Sign in</Link>
            </div>
          </div>
        ) : recipe.recipe ? (
          <pre className="whitespace-pre-wrap font-mono text-sm">{recipe.recipe}</pre>
        ) : (
          <p className="text-sm text-muted">{isOwner ? "No ingredients written down yet." : "The maker hasn't shared the ingredients."}</p>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold">
          Pieces made with it <span className="text-lg font-normal text-muted">{projects.length}</span>
        </h2>
        {projects.length === 0 ? (
          <p className="text-sm text-muted">None yet.</p>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {projects.map((p) => <ProjectCard key={p.id} p={p} />)}
          </div>
        )}
      </section>

      <RatingsSection type={recipe.type} id={recipe.id} noun={clay ? "clay" : "recipe"} ratings={ratings} signedIn={!!viewer}
        back={`/recipes/${recipe.id}`}
        status={{ rated: sp.rated === "1", unrated: sp.unrated === "1", error: typeof sp.rating_error === "string" ? sp.rating_error : undefined }} />

      <p className="border-t border-line pt-4 text-xs text-muted">
        Recipes are shared by members and aren&apos;t tested by the Mudroom. Wear a mask when handling dry
        materials, and never assume a glaze is food safe without testing it.{clay && " Test wild clay in a small firing before trusting it in a full kiln."}
      </p>
      {!isOwner && <ReportButton kind="recipe" id={recipe.id} back={`/recipes/${recipe.id}`} signedIn={!!viewer} error={sp.report} />}
    </div>
  );
}
