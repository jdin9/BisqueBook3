import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { Person } from "@/lib/collections";
import type { ProjectSummary } from "@/lib/projects";

const UUID = /^[0-9a-f-]{36}$/i;

export type Recipe = {
  id: string;
  name: string;
  kind: "glaze" | "underglaze";
  cones: string[];
  recipe: string | null;
  created_at: string;
  owner: Person | null;
};

const FIELDS = "id, name, kind, cones, recipe, created_at, owner:profiles!glazes_recipe_owner_fkey(id, username, display_name, avatar_url)";

export async function getRecipe(id: string): Promise<Recipe | null> {
  if (!isSupabaseConfigured || !UUID.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("glazes").select(FIELDS).eq("id", id).not("recipe_owner", "is", null).maybeSingle();
  return (data as unknown as Recipe) ?? null;
}

export async function recipesOwnedBy(userId: string): Promise<Recipe[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("glazes").select(FIELDS).eq("recipe_owner", userId).order("name");
  return (data ?? []) as unknown as Recipe[];
}

/** Public projects with a glaze layer of this glaze, most recently active first. */
export async function projectsUsingGlaze(glazeId: string, limit = 24): Promise<ProjectSummary[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("projects")
    .select(`id, title, status, completed_at, created_at,
      owner:profiles!projects_owner_id_fkey(id, username, display_name, avatar_url),
      hero:step_photos!projects_hero_photo_fkey(url),
      photos:step_photos!step_photos_project_id_fkey(url, created_at),
      uses:project_steps!project_steps_project_id_fkey!inner(glaze_id)`)
    .eq("visibility", "public")
    .eq("uses.glaze_id", glazeId)
    .order("updated_at", { ascending: false })
    .order("created_at", { referencedTable: "photos", ascending: false })
    .limit(1, { referencedTable: "photos" })
    .limit(limit);
  type Raw = Omit<ProjectSummary, "photo"> & { hero: { url: string } | null; photos: { url: string }[] };
  return ((data ?? []) as unknown as Raw[]).map(({ hero, photos, ...rest }) => ({
    ...rest,
    photo: hero?.url ?? photos[0]?.url ?? null,
  }));
}
