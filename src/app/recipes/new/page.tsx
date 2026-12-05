import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { RecipeForm } from "@/components/recipe-form";

export const metadata: Metadata = { title: "Add a recipe" };

export default async function NewRecipe() {
  const viewer = await getCurrentProfile();
  if (!viewer) redirect("/sign-in?next=/recipes/new");
  if (!viewer.onboarded) redirect("/welcome?next=/recipes/new");
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/recipes" className="text-sm text-muted hover:text-foreground">← My recipes</Link>
      <h1 className="font-display text-3xl font-bold">Add a recipe</h1>
      <div className="card"><RecipeForm /></div>
    </div>
  );
}
