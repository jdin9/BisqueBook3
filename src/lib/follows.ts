import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { Person } from "@/lib/collections";

const PERSON = "id, username, display_name, avatar_url";

export type FollowCounts = { followers: number; following: number };

export async function followCounts(userId: string): Promise<FollowCounts> {
  const supabase = await createClient();
  const [a, b] = await Promise.all([
    supabase.from("follows").select("follower_id", { count: "exact", head: true }).eq("followee_id", userId),
    supabase.from("follows").select("followee_id", { count: "exact", head: true }).eq("follower_id", userId),
  ]);
  return { followers: a.count ?? 0, following: b.count ?? 0 };
}

/** Ids the member follows. */
export async function followingIds(userId: string | null | undefined): Promise<string[]> {
  if (!userId || !isSupabaseConfigured) return [];
  const supabase = await createClient();
  const { data } = await supabase.from("follows").select("followee_id").eq("follower_id", userId).limit(2000);
  return (data ?? []).map((r) => r.followee_id);
}

/** A potter's followers, or the potters they follow, newest first. */
export async function followList(userId: string, which: "followers" | "following"): Promise<Person[]> {
  const supabase = await createClient();
  const { data } = which === "followers"
    ? await supabase.from("follows").select(`p:profiles!follows_follower_id_fkey(${PERSON})`).eq("followee_id", userId)
        .order("created_at", { ascending: false }).limit(500)
    : await supabase.from("follows").select(`p:profiles!follows_followee_id_fkey(${PERSON})`).eq("follower_id", userId)
        .order("created_at", { ascending: false }).limit(500);
  return ((data ?? []) as unknown as { p: Person | null }[]).flatMap((r) => r.p ?? []);
}

/** Everyone in the collections the member has joined (their studios), except themselves. */
export async function studioMateIds(userId: string): Promise<string[]> {
  const supabase = await createClient();
  const { data: mine } = await supabase.from("collection_members").select("collection_id").eq("user_id", userId);
  const ids = (mine ?? []).map((m) => m.collection_id);
  if (!ids.length) return [];
  const { data } = await supabase.from("collection_members").select("user_id").in("collection_id", ids).limit(5000);
  return [...new Set((data ?? []).map((m) => m.user_id))].filter((id) => id !== userId);
}

export type Suggested = Person & { pieces: number };

/** Active potters the member doesn't follow yet. */
export async function pottersToFollow(userId: string | null, exclude: string[] = [], limit = 6): Promise<Suggested[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = await createClient();
  const { data } = await supabase.rpc("active_potters", { p_days: 90, p_limit: limit + exclude.length + 1 });
  const skip = new Set([...exclude, ...(userId ? [userId] : [])]);
  const rows = ((data ?? []) as { owner_id: string; pieces: number }[]).filter((r) => !skip.has(r.owner_id)).slice(0, limit);
  if (!rows.length) return [];
  const { data: people } = await supabase.from("profiles").select(PERSON).in("id", rows.map((r) => r.owner_id));
  const byId = new Map(((people ?? []) as Person[]).map((p) => [p.id, p]));
  return rows.flatMap((r) => (byId.has(r.owner_id) ? [{ ...byId.get(r.owner_id)!, pieces: r.pieces }] : []));
}
