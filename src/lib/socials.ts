import { createClient } from "@/lib/supabase/server";
import { shareCards, type ShareCard } from "@/lib/projects";

export type SocialStatus = "shared" | "rejected";

/** Pieces to share on 4 Pottery's socials: allowed by their potter, not shared or rejected yet. */
export async function socialSuggestions(limit: number, offset = 0): Promise<(ShareCard & { fired: boolean })[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("social_suggestions", { p_limit: limit, p_offset: offset });
  if (error) console.error("social_suggestions", error.message);
  const rows = (data ?? []) as { project_id: string; fired: boolean }[];
  const fired = new Map(rows.map((r) => [r.project_id, r.fired]));
  return (await shareCards(rows.map((r) => r.project_id))).map((c) => ({ ...c, fired: fired.get(c.id) ?? false }));
}

/** Pieces already shared, or rejected, newest decision first. */
export async function socialPicks(status: SocialStatus, limit = 60): Promise<(ShareCard & { decidedAt: string })[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("social_picks").select("project_id, decided_at").eq("status", status)
    .order("decided_at", { ascending: false }).limit(limit);
  const rows = data ?? [];
  const when = new Map(rows.map((r) => [r.project_id, r.decided_at as string]));
  return (await shareCards(rows.map((r) => r.project_id))).map((c) => ({ ...c, decidedAt: when.get(c.id)! }));
}

export async function socialCounts(): Promise<Record<SocialStatus, number>> {
  const supabase = await createClient();
  const [shared, rejected] = await Promise.all(
    (["shared", "rejected"] as const).map((s) =>
      supabase.from("social_picks").select("project_id", { count: "exact", head: true }).eq("status", s)),
  );
  return { shared: shared.count ?? 0, rejected: rejected.count ?? 0 };
}
