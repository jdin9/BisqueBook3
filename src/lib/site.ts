import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

/** True while the Mudroom is in private testing (sign-up needs an invite code). */
export const siteIsPrivate = cache(async (): Promise<boolean> => {
  if (!isSupabaseConfigured) return false;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("site_is_private");
  // If the check fails, stay hidden rather than open.
  return error ? true : data === true;
});

/** True when the signed-in user is an admin. */
export const isAdmin = cache(async (): Promise<boolean> => {
  if (!isSupabaseConfigured) return false;
  const supabase = await createClient();
  const { data } = await supabase.rpc("is_admin");
  return data === true;
});
