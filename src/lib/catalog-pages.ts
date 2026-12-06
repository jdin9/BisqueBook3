import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { catalogRefs, type CatalogRef } from "@/lib/projects";
import type { Filters } from "@/lib/catalogue-filters";
import type { Person } from "@/lib/collections";
import type { CatalogKind } from "@/lib/catalog";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PERSON = "id, username, display_name, avatar_url";

export type CatalogDetail = CatalogRef & {
  cones: string[];
  finishes: string[];
  colours: string[];
  source_url: string | null;
  recipe_owner: string | null;
};

const TABLE = { glazes: "glazes", clays: "clay_bodies" } as const;

/** A glaze or clay body with everything its page shows. */
export async function getCatalogItem(type: CatalogKind, id: string): Promise<CatalogDetail | null> {
  if (!isSupabaseConfigured || !UUID.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from(TABLE[type])
    .select(`id, name, code, line, kind, cones, ${type === "glazes" ? "finishes, " : ""}colours, retired, status, source_url, recipe_owner, brands(name)`)
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  const { brands, ...rest } = data as unknown as Omit<CatalogDetail, "brand" | "finishes"> & { finishes?: string[]; brands: { name: string } | null };
  return { ...rest, finishes: rest.finishes ?? [], brand: brands?.name ?? "" };
}

/** How many results match (up to 1,000). */
export async function resultCount(filters: Filters): Promise<number> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("catalogue_count", { p: filters });
  return (data as number | null) ?? 0;
}

export type Partner = { glaze: CatalogRef; pieces: number };

/** Glazes most often layered with this glaze, or most used on this clay body. */
export async function companions(type: CatalogKind, id: string): Promise<Partner[]> {
  const supabase = await createClient();
  const { data } = type === "glazes"
    ? await supabase.rpc("glaze_partners", { p_glaze: id, p_limit: 12 })
    : await supabase.rpc("clay_glazes", { p_clay: id, p_limit: 12 });
  const rows = (data ?? []) as { glaze_id: string; pieces: number }[];
  const refs = await catalogRefs("glazes", rows.map((r) => r.glaze_id));
  const byId = new Map(refs.map((r) => [r.id, r]));
  return rows.flatMap((r) => (byId.has(r.glaze_id) ? [{ glaze: byId.get(r.glaze_id)!, pieces: r.pieces }] : []));
}

export type Rating = { id: string; stars: number; note: string | null; updated_at: string; user: Person };
export type Ratings = {
  list: Rating[];
  average: number | null;
  count: number;
  mine: Rating | null;
  /** Signed in and has logged a piece with it. */
  canRate: boolean;
};

export async function getRatings(type: CatalogKind, id: string, viewerId: string | null): Promise<Ratings> {
  const supabase = await createClient();
  const column = type === "glazes" ? "glaze_id" : "clay_body_id";
  const [{ data }, used] = await Promise.all([
    supabase.from("catalog_ratings")
      .select(`id, stars, note, updated_at, user:profiles!catalog_ratings_user_id_fkey(${PERSON})`)
      .eq(column, id)
      .order("updated_at", { ascending: false })
      .limit(500),
    viewerId
      ? supabase.rpc("has_used_catalog_item", { p_glaze: type === "glazes" ? id : null, p_clay: type === "clays" ? id : null })
      : Promise.resolve({ data: false }),
  ]);
  const list = ((data ?? []) as unknown as Rating[]).filter((r) => r.user);
  const count = list.length;
  const average = count ? list.reduce((s, r) => s + r.stars, 0) / count : null;
  return {
    list,
    average,
    count,
    mine: list.find((r) => r.user.id === viewerId) ?? null,
    canRate: !!viewerId && !!used.data,
  };
}

export type Shelf = { has: { id: string; name: string }[]; without: { id: string; name: string }[] };

/** Which of the member's joined collections have this item on the shelf, and which don't. */
export async function shelfFor(type: CatalogKind, id: string, userId: string): Promise<Shelf> {
  const supabase = await createClient();
  const { data: memberships } = await supabase
    .from("collection_members").select("collections(id, name)").eq("user_id", userId);
  const joined = ((memberships ?? []) as unknown as { collections: { id: string; name: string } | null }[])
    .flatMap((m) => m.collections ?? []);
  if (!joined.length) return { has: [], without: [] };
  const link = type === "glazes" ? "collection_glazes" : "collection_clays";
  const col = type === "glazes" ? "glaze_id" : "clay_body_id";
  const { data } = await supabase.from(link).select("collection_id").eq(col, id).eq("retired", false)
    .in("collection_id", joined.map((c) => c.id));
  const on = new Set((data ?? []).map((r) => r.collection_id));
  return { has: joined.filter((c) => on.has(c.id)), without: joined.filter((c) => !on.has(c.id)) };
}
