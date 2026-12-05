"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/app/auth/actions";
import { CATALOG, CONES } from "@/lib/catalog";

const UUID = /^[0-9a-f-]{36}$/i;

/** Creates (no id) or updates a glaze or clay recipe. */
export async function saveRecipe(_prev: FormState, formData: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/sign-in?next=/recipes");
  const type = formData.get("type") === "clays" ? "clays" : "glazes";
  const rawId = String(formData.get("id") ?? "");
  const id = UUID.test(rawId) ? rawId : null;
  const name = String(formData.get("name") ?? "").trim().slice(0, 120);
  const rawKind = String(formData.get("kind") ?? "");
  const kind = CATALOG[type].kinds.some((k) => k.value === rawKind) ? rawKind : CATALOG[type].defaultKind;
  const cones = formData.getAll("cones").map(String).filter((c) => CONES.includes(c));
  const recipe = String(formData.get("recipe") ?? "").slice(0, 4000);
  const fields = { name, kind, cones: cones.join("|"), recipe };
  if (!name) return { error: "Give it a name.", fields };

  const { data, error } = await supabase.rpc("save_recipe", {
    p_type: type === "glazes" ? "glaze" : "clay", p_id: id, p_name: name, p_kind: kind, p_cones: cones, p_recipe: recipe,
  });
  if (error) return { error: error.message, fields };
  revalidatePath("/recipes");
  revalidatePath(`/recipes/${data}`);
  redirect(`/recipes/${data}?saved=1`);
}

export async function deleteRecipe(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  const type = formData.get("type") === "clays" ? "clays" : "glazes";
  if (!UUID.test(id)) redirect("/recipes");
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect(`/sign-in?next=/recipes/${id}`);
  const { error } = await supabase.from(type === "clays" ? "clay_bodies" : "glazes").delete().eq("id", id).eq("recipe_owner", userId);
  if (error) redirect(`/recipes/${id}/edit?in_use=1`);
  revalidatePath("/recipes");
  redirect("/recipes?deleted=1");
}
