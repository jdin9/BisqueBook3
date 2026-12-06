import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export type TemperatureUnit = "fahrenheit" | "celsius";
export type KilnType = "electric" | "gas" | "wood" | "other";
export type Atmosphere = "oxidation" | "reduction" | "raku" | "soda" | "wood";

export type Profile = {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  temperature_unit: TemperatureUnit;
  default_cone: string | null;
  default_atmosphere: Atmosphere | null;
  default_kiln_type: KilnType | null;
  onboarded: boolean;
  /** Lets 4 Pottery use their photos as examples in ads for the Mudroom. */
  photos_for_ads: boolean;
  /** Set when the account was deleted but its posts kept ("Former member"). */
  deleted_at: string | null;
  created_at: string;
};

const PROFILE_COLUMNS =
  "id, username, display_name, bio, avatar_url, temperature_unit, default_cone, default_atmosphere, default_kiln_type, onboarded, photos_for_ads, deleted_at, created_at";

/**
 * The signed-in user's profile, or null when signed out.
 * Cached for the duration of one request.
 */
export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  if (!isSupabaseConfigured) return null;

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return null;

  const { data } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", userId)
    .maybeSingle<Profile>();
  return data;
});

/** A public profile by username, or null if there is none. */
export async function getProfileByUsername(username: string): Promise<Profile | null> {
  if (!isSupabaseConfigured) return null;

  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("username", username.toLowerCase())
    .maybeSingle<Profile>();
  return data;
}
