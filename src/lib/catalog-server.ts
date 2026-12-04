import "server-only";
import { createClient } from "@/lib/supabase/server";

export type Brand = { id: string; name: string };

/** All brands, A to Z. */
export async function getBrands(): Promise<Brand[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("brands").select("id, name").order("name").limit(1000);
  return data ?? [];
}
