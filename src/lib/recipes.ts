import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { Person } from "@/lib/collections";
import type { ProjectSummary } from "@/lib/projects";

const UUID = /^[0-9a-f-]{36}$/i;

export type RecipeType = "glazes" | "clays";

export type Recipe = {
  id: string;
  type: RecipeType;
  name: string;
  kind: string;
  cones: string[];
  recipe: string | null;
  created_at: string;
  owner: Person | null;
};

const TABLE = { glazes: "glazes", clays: "clay_bodies" } as const;
const fields = (type: RecipeType) =>
  `id, name, kind, cones, recipe, created_at, owner:profiles!${TABLE[type]}_recipe_owner_fkey(id, username, display_name, avatar_url)`;

/** A glaze or clay recipe by id. */
export async function getRecipe(id: string): Promise<Recipe | null> {
  if (!isSupabaseConfigured || !UUID.test(id)) return null;
  const supabase = await createClient();
  for (const type of ["glazes", "clays"] as const) {
    const { data } = await supabase.from(TABLE[type]).select(fields(type)).eq("id", id).not("recipe_owner", "is", null).maybeSingle();
    if (data) return { ...(data as unknown as Omit<Recipe, "type">), type };
  }
  return null;
}

/** A member's glaze and clay recipes, A to Z. */
export async function recipesOwnedBy(userId: string): Promise<Recipe[]> {
  const supabase = await createClient();
  const [g, c] = await Promise.all(
    (["glazes", "clays"] as const).map((type) =>
      supabase.from(TABLE[type]).select(fields(type)).eq("recipe_owner", userId).order("name"),
    ),
  );
  return [
    ...((g.data ?? []) as unknown as Omit<Recipe, "type">[]).map((r) => ({ ...r, type: "glazes" as const })),
    ...((c.data ?? []) as unknown as Omit<Recipe, "type">[]).map((r) => ({ ...r, type: "clays" as const })),
  ];
}

const SUMMARY = `id, title, status, completed_at, created_at,
  owner:profiles!projects_owner_id_fkey(id, username, display_name, avatar_url),
  hero:step_photos!projects_hero_photo_fkey(url),
  photos:step_photos!step_photos_project_id_fkey(url, created_at)`;

/** Public projects made with this glaze or clay, most recently active first. */
export async function projectsUsing(type: RecipeType, id: string, limit = 24): Promise<ProjectSummary[]> {
  const supabase = await createClient();
  let query = supabase
    .from("projects")
    .select(type === "glazes" ? `${SUMMARY}, uses:project_steps!project_steps_project_id_fkey!inner(glaze_id)` : SUMMARY)
    .eq("visibility", "public");
  query = type === "glazes" ? query.eq("uses.glaze_id", id) : query.eq("clay_body_id", id);
  const { data } = await query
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
