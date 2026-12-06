"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/app/auth/actions";
import { PHOTO_BUCKET } from "@/lib/project-options";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Every file in the member's own folder of a bucket. */
async function removeFolder(supabase: Supabase, bucket: string, userId: string) {
  for (let round = 0; round < 50; round++) {
    const { data } = await supabase.storage.from(bucket).list(userId, { limit: 1000 });
    const paths = (data ?? []).filter((f) => f.id).map((f) => `${userId}/${f.name}`);
    if (!paths.length) return;
    const { error } = await supabase.storage.from(bucket).remove(paths);
    if (error) return;
  }
}

/** Delete your account: everything, or keep your posts without your name. */
export async function deleteAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) redirect("/sign-in?next=/settings/delete");
  const mode = formData.get("mode");
  const fields = { mode: String(mode ?? ""), confirm: String(formData.get("confirm") ?? "") };
  if (mode !== "everything" && mode !== "keep") return { error: "Choose what happens to your posts.", fields };
  const { data: me } = await supabase.from("profiles").select("username").eq("id", userId).single();
  const typed = String(formData.get("confirm") ?? "").trim().replace(/^@/, "").toLowerCase();
  if (!me || typed !== me.username.toLowerCase()) return { error: "Type your username to confirm.", fields };

  // Photo files first, while this session can still reach its own folders.
  await removeFolder(supabase, "avatars", userId);
  if (mode === "everything") await removeFolder(supabase, PHOTO_BUCKET, userId);

  const { error } = await supabase.rpc("delete_my_account", { p_keep_posts: mode === "keep" });
  if (error) return { error: "Something went wrong and your account wasn't deleted. Please try again, or reach us through the contact page.", fields };
  await supabase.auth.signOut().catch(() => {});
  revalidatePath("/", "layout");
  redirect(`/goodbye${mode === "keep" ? "?kept=1" : ""}`);
}
