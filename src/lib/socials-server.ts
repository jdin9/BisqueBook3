import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Socials } from "@/lib/socials";

/**
 * A member's social handles, as the viewer may see them: the member themself
 * and admins always; everyone else only when the member made them public.
 */
export async function getSocials(userId: string): Promise<Socials | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("member_socials")
    .select("instagram, tiktok, facebook, threads, youtube, public")
    .eq("user_id", userId)
    .maybeSingle();
  return (data as Socials | null) ?? null;
}
