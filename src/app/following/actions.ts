"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f-]{36}$/i;

/** Follow or unfollow a potter. Returns whether you now follow them. */
export async function setFollowing(userId: string, on: boolean): Promise<{ following: boolean; error?: string }> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const me = data?.claims?.sub as string | undefined;
  if (!me || !UUID.test(userId) || userId === me) return { following: false, error: "Sign in to follow potters." };
  const { error } = on
    ? await supabase.from("follows").upsert({ follower_id: me, followee_id: userId }, { onConflict: "follower_id,followee_id", ignoreDuplicates: true })
    : await supabase.from("follows").delete().eq("follower_id", me).eq("followee_id", userId);
  revalidatePath("/following");
  if (error) return { following: !on, error: error.message.includes("2,000") ? "You can follow up to 2,000 potters." : "That didn't work. Please try again." };
  return { following: on };
}
