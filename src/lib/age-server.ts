import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { ADULT_AGE, ageOn } from "@/lib/age";

export type AgeSettings = { birthDate: string | null; adult: boolean; showMature: boolean };

/** The signed-in member's birthday and 18+ setting. */
export const ageSettings = cache(async (userId: string): Promise<AgeSettings> => {
  const supabase = await createClient();
  const { data } = await supabase.from("member_ages").select("birth_date, show_mature").eq("user_id", userId).maybeSingle();
  if (!data) return { birthDate: null, adult: false, showMature: false };
  const adult = (ageOn(data.birth_date) ?? 0) >= ADULT_AGE;
  return { birthDate: data.birth_date, adult, showMature: adult && data.show_mature };
});
