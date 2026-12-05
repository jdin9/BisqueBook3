import "server-only";
import { createClient } from "@/lib/supabase/server";

export type Brand = { id: string; name: string };

/** All brands, A to Z. */
export async function getBrands(): Promise<Brand[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("brands").select("id, name").order("name").limit(1000);
  return data ?? [];
}

/** How many member-added items are waiting for an admin to check. */
export async function pendingReviewCount(): Promise<number> {
  const supabase = await createClient();
  const [g, c] = await Promise.all([
    supabase.from("glazes").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("clay_bodies").select("id", { count: "exact", head: true }).eq("status", "pending"),
  ]);
  return (g.count ?? 0) + (c.count ?? 0);
}
