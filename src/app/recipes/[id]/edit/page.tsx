import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { getRecipe } from "@/lib/recipes";
import { RecipeForm } from "@/components/recipe-form";
import { ConfirmButton } from "@/components/confirm-button";
import { deleteRecipe } from "@/app/recipes/actions";

export const metadata: Metadata = { title: "Edit recipe" };

export default async function EditRecipe({ params, searchParams }: PageProps<"/recipes/[id]/edit">) {
  const { id } = await params;
  const viewer = await getCurrentProfile();
  if (!viewer) redirect(`/sign-in?next=/recipes/${id}/edit`);
  const recipe = await getRecipe(id);
  if (!recipe || recipe.owner?.id !== viewer.id) notFound();
  const inUse = (await searchParams).in_use === "1";

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href={`/recipes/${recipe.id}`} className="text-sm text-muted hover:text-foreground">← {recipe.name}</Link>
      <h1 className="font-display text-3xl font-bold">Edit recipe</h1>
      {inUse && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          This is used in a project, so it can&apos;t be deleted. Change it in those projects first.
        </p>
      )}
      <div className="card"><RecipeForm recipe={recipe} type={recipe.type} /></div>
      <form action={deleteRecipe} className="card flex flex-wrap items-center justify-between gap-3">
        <input type="hidden" name="id" value={recipe.id} />
        <input type="hidden" name="type" value={recipe.type} />
        <p className="text-sm text-muted">Delete this recipe? You can only delete it while no project uses it.</p>
        <ConfirmButton message="Delete this recipe?" className="rounded-full border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">
          Delete
        </ConfirmButton>
      </form>
    </div>
  );
}
