import "server-only";
import { createClient } from "@/lib/supabase/server";
import { catalogRefs, type CatalogRef } from "@/lib/projects";

/** For a glaze page: whether the viewer wants it, and how many members do. */
export async function wishInfo(glazeId: string, viewerId: string | null): Promise<{ wanted: boolean; count: number }> {
  const supabase = await createClient();
  const [{ count }, mine] = await Promise.all([
    supabase.from("glaze_wishes").select("user_id", { count: "exact", head: true }).eq("glaze_id", glazeId),
    viewerId
      ? supabase.from("glaze_wishes").select("glaze_id").eq("glaze_id", glazeId).eq("user_id", viewerId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  return { wanted: !!mine.data, count: count ?? 0 };
}

/** A member's wish list, newest first. */
export async function wishList(userId: string): Promise<CatalogRef[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("glaze_wishes").select("glaze_id").eq("user_id", userId).order("created_at", { ascending: false });
  return catalogRefs("glazes", (data ?? []).map((w) => w.glaze_id));
}

export type Wanted = { glaze: CatalogRef; wants: number; people: { username: string; name: string }[] };

/** The most wanted glazes and who wants each (admins: stock and giveaways). */
export async function mostWanted(limit = 50): Promise<Wanted[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("most_wanted_glazes", { p_limit: limit });
  const rows = (data ?? []) as { glaze_id: string; wants: number }[];
  if (!rows.length) return [];
  const ids = rows.map((r) => r.glaze_id);
  const [refs, { data: wishes }] = await Promise.all([
    catalogRefs("glazes", ids),
    supabase.from("glaze_wishes").select("glaze_id, created_at, profiles!inner(username, display_name, deleted_at)")
      .in("glaze_id", ids).is("profiles.deleted_at", null).order("created_at"),
  ]);
  const byId = new Map(refs.map((r) => [r.id, r]));
  type W = { glaze_id: string; profiles: { username: string; display_name: string | null } };
  const people = new Map<string, Wanted["people"]>();
  for (const w of (wishes ?? []) as unknown as W[]) {
    const list = people.get(w.glaze_id) ?? [];
    list.push({ username: w.profiles.username, name: w.profiles.display_name ?? `@${w.profiles.username}` });
    people.set(w.glaze_id, list);
  }
  return rows.flatMap((r) => {
    const glaze = byId.get(r.glaze_id);
    return glaze ? [{ glaze, wants: r.wants, people: people.get(r.glaze_id) ?? [] }] : [];
  });
}
