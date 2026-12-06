import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export type MemberPreview = {
  username: string;
  display_name: string | null;
  avatar_url: string | null;
};

/** Member count and a few recent members, for "who else is here". */
export async function getCommunitySnapshot(): Promise<{
  memberCount: number;
  recentMembers: MemberPreview[];
}> {
  if (!isSupabaseConfigured) return { memberCount: 0, recentMembers: [] };

  const supabase = await createClient();
  const [countResult, recentResult] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }).is("deleted_at", null),
    supabase
      .from("profiles")
      .select("username, display_name, avatar_url")
      .eq("onboarded", true)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  return {
    memberCount: countResult.count ?? 0,
    recentMembers: (recentResult.data ?? []) as MemberPreview[],
  };
}
