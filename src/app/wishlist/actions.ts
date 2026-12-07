"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** "♡ Want to try": add a glaze to your wish list, or take it off. */
export async function toggleWish(formData: FormData): Promise<void> {
  const glazeId = String(formData.get("glaze_id") ?? "");
  if (!UUID.test(glazeId)) return;
  const back = `/glazes/${glazeId}`;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect(`/sign-in?next=${encodeURIComponent(back)}`);
  if (formData.get("wanted") === "1") {
    await supabase.from("glaze_wishes").delete().eq("user_id", userId).eq("glaze_id", glazeId);
  } else {
    await supabase.from("glaze_wishes").insert({ user_id: userId, glaze_id: glazeId });
  }
  revalidatePath(back);
  revalidatePath("/u/[username]", "page");
}
