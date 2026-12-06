"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f-]{36}$/i;

function target(formData: FormData) {
  const type = formData.get("type") === "clays" ? "clays" : "glazes";
  const id = String(formData.get("id") ?? "");
  const back = String(formData.get("back") ?? "");
  const page = back.startsWith("/recipes/") ? back : `/${type}/${id}`;
  return { type, id, page, column: type === "glazes" ? "glaze_id" : "clay_body_id" } as const;
}

/** Rate a glaze or clay body (1–5 stars, optional note), or change your rating. */
export async function saveRating(formData: FormData) {
  const { id, page, column } = target(formData);
  if (!UUID.test(id)) redirect("/catalogue");
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub as string | undefined;
  if (!userId) redirect(`/sign-in?next=${encodeURIComponent(page)}`);
  const stars = Number(formData.get("stars"));
  if (!(stars >= 1 && stars <= 5 && Number.isInteger(stars))) redirect(`${page}?rating_error=stars#ratings`);
  const note = String(formData.get("note") ?? "").trim().slice(0, 500) || null;

  const { data: existing } = await supabase.from("catalog_ratings").select("id").eq(column, id).eq("user_id", userId).maybeSingle();
  const { error } = existing
    ? await supabase.from("catalog_ratings").update({ stars, note, updated_at: new Date().toISOString() }).eq("id", existing.id)
    : await supabase.from("catalog_ratings").insert({ user_id: userId, [column]: id, stars, note });
  if (error) redirect(`${page}?rating_error=${error.code === "42501" ? "unused" : "failed"}#ratings`);
  revalidatePath(page);
  redirect(`${page}?rated=1#ratings`);
}

export async function deleteRating(formData: FormData) {
  const { id, page, column } = target(formData);
  if (!UUID.test(id)) redirect("/catalogue");
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub as string | undefined;
  if (!userId) redirect(`/sign-in?next=${encodeURIComponent(page)}`);
  await supabase.from("catalog_ratings").delete().eq(column, id).eq("user_id", userId);
  revalidatePath(page);
  redirect(`${page}?unrated=1#ratings`);
}
