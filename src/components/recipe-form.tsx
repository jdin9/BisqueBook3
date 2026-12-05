"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/auth/actions";
import { saveRecipe } from "@/app/recipes/actions";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { Chips } from "@/components/chips";
import { CATALOG, CONES } from "@/lib/catalog";

type Saved = { id: string; name: string; kind: string; cones: string[]; recipe: string | null };

export function RecipeForm({ recipe, type }: { recipe?: Saved; type: "glazes" | "clays" }) {
  const clay = type === "clays";
  const [state, action] = useActionState<FormState, FormData>(saveRecipe, {});
  const f = state.fields;
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="type" value={type} />
      {recipe && <input type="hidden" name="id" value={recipe.id} />}
      <div>
        <label htmlFor="name" className="field-label">Name</label>
        <input id="name" name="name" required maxLength={120} defaultValue={f?.name ?? recipe?.name ?? ""}
          className="field-input" placeholder={clay ? "e.g. Mill Creek wild clay" : "e.g. Studio tenmoku"} />
      </div>
      <div>
        <span className="field-label">Type</span>
        <Chips name="kind" type="radio" options={CATALOG[type].kinds}
          selected={[f?.kind ?? recipe?.kind ?? CATALOG[type].defaultKind]} />
      </div>
      <div>
        <span className="field-label">Cones <span className="font-normal text-muted">(optional)</span></span>
        <Chips name="cones" options={CONES} format={(c) => `Δ${c}`}
          selected={f ? (f.cones ? f.cones.split("|") : []) : recipe?.cones ?? []} />
      </div>
      <div>
        <label htmlFor="recipe" className="field-label">
          {clay ? "Recipe or how it was made" : "Recipe"} <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea id="recipe" name="recipe" rows={8} maxLength={4000} defaultValue={f?.recipe ?? recipe?.recipe ?? ""}
          className="field-input font-mono text-sm"
          placeholder={clay
            ? "e.g. B-Mix 5 with 3% Mason 6600 black stain\n\nor for wild clay: where it was dug, how it was processed (slaked, sieved to 80 mesh), what was added, shrinkage"
            : "One ingredient per line, e.g.\nCuster feldspar 25\nSilica 25\nWhiting 20\nEPK 20\nRed iron oxide 10\n\nAnything else: mixing, sieving, application tips"} />
        <p className="field-hint">Anyone can see your recipe.</p>
      </div>
      <FormMessage error={state.error} />
      <SubmitButton pendingText="Saving…">{recipe ? "Save changes" : "Save recipe"}</SubmitButton>
    </form>
  );
}
