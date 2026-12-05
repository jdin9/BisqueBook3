"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/app/auth/actions";
import { parseFiring } from "@/lib/firing-form";

type Supabase = Awaited<ReturnType<typeof createClient>>;
const UUID = /^[0-9a-f-]{36}$/i;

/** The signed-in, onboarded user, or a trip to sign in. */
async function requireMember(next = "/collections"): Promise<{ supabase: Supabase; userId: string }> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  const { data: profile } = await supabase.from("profiles").select("onboarded").eq("id", userId).maybeSingle();
  if (!profile?.onboarded) redirect(`/welcome?next=${encodeURIComponent(next)}`);
  return { supabase, userId };
}

function text(formData: FormData, key: string, max: number): string {
  return String(formData.get(key) ?? "").trim().slice(0, max);
}

function collectionId(formData: FormData): string {
  const id = String(formData.get("collection_id") ?? "");
  if (!UUID.test(id)) throw new Error("Unknown collection.");
  return id;
}

const ITEM_TABLE = {
  glazes: { link: "collection_glazes", column: "glaze_id", catalog: "glazes" },
  clays: { link: "collection_clays", column: "clay_body_id", catalog: "clay_bodies" },
} as const;

function itemType(formData: FormData): keyof typeof ITEM_TABLE {
  const t = formData.get("type");
  if (t !== "glazes" && t !== "clays") throw new Error("Unknown item type.");
  return t;
}

// ---------------------------------------------------------------------------
// Create, edit, delete
// ---------------------------------------------------------------------------

export async function createCollection(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, userId } = await requireMember("/collections/new");
  const name = text(formData, "name", 80);
  const description = text(formData, "description", 500);
  if (!name) return { error: "Give your collection a name.", fields: { name, description } };

  const { data, error } = await supabase
    .from("collections")
    .insert({ owner_id: userId, name, description: description || null })
    .select("id")
    .single();
  if (error) return { error: "Couldn't create it. Please try again.", fields: { name, description } };

  revalidatePath("/collections");
  redirect(`/collections/${data.id}/add?type=glazes&new=1`);
}

export async function updateCollection(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = collectionId(formData);
  const { supabase } = await requireMember(`/collections/${id}/settings`);
  const name = text(formData, "name", 80);
  const description = text(formData, "description", 500);
  if (!name) return { error: "Give your collection a name." };

  const { data, error } = await supabase
    .from("collections")
    .update({ name, description: description || null })
    .eq("id", id)
    .select("id");
  if (error || !data?.length) return { error: "Only the owner can change this collection." };

  revalidatePath(`/collections/${id}`);
  return { message: "Saved." };
}

export async function deleteCollection(formData: FormData): Promise<void> {
  const id = collectionId(formData);
  const { supabase } = await requireMember(`/collections/${id}/settings`);
  if (formData.get("confirm") !== "delete") redirect(`/collections/${id}/settings?confirm=1`);
  await supabase.from("collections").delete().eq("id", id);
  revalidatePath("/collections");
  redirect("/collections?deleted=1");
}

// ---------------------------------------------------------------------------
// Join and leave
// ---------------------------------------------------------------------------

export async function joinCollection(formData: FormData): Promise<void> {
  const id = collectionId(formData);
  const { supabase, userId } = await requireMember(`/collections/${id}`);
  await supabase.from("collection_members").upsert({ collection_id: id, user_id: userId }, { ignoreDuplicates: true });
  revalidatePath(`/collections/${id}`);
  revalidatePath("/collections");
}

export async function leaveCollection(formData: FormData): Promise<void> {
  const id = collectionId(formData);
  const { supabase, userId } = await requireMember(`/collections/${id}`);
  await supabase.from("collection_members").delete().eq("collection_id", id).eq("user_id", userId);
  revalidatePath(`/collections/${id}`);
  revalidatePath("/collections");
}

// ---------------------------------------------------------------------------
// Items
// ---------------------------------------------------------------------------

async function insertItems(supabase: Supabase, userId: string, id: string, type: keyof typeof ITEM_TABLE, itemIds: string[]) {
  const t = ITEM_TABLE[type];
  const rows = itemIds.filter((x) => UUID.test(x)).map((itemId) => ({
    collection_id: id,
    [t.column]: itemId,
    added_by: userId,
  }));
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await supabase
      .from(t.link)
      .upsert(rows.slice(i, i + 500), { onConflict: `collection_id,${t.column}`, ignoreDuplicates: true });
    if (error) return false;
  }
  return true;
}

/** Adds one catalog item (the "Add" button next to a search result). */
export async function addItem(formData: FormData): Promise<void> {
  const id = collectionId(formData);
  const type = itemType(formData);
  const { supabase, userId } = await requireMember(`/collections/${id}`);
  await insertItems(supabase, userId, id, type, [String(formData.get("item_id"))]);
  revalidatePath(`/collections/${id}`);
}

/** Adds every catalog item matching the current search (up to 500). */
export async function addAllMatching(formData: FormData): Promise<void> {
  const id = collectionId(formData);
  const type = itemType(formData);
  const { supabase, userId } = await requireMember(`/collections/${id}`);
  const q = text(formData, "q", 80).replace(/[%_\\]/g, " ").trim().toLowerCase();
  const brand = text(formData, "brand", 40);
  const line = text(formData, "line", 80);

  let query = supabase.from(ITEM_TABLE[type].catalog).select("id").eq("retired", false).limit(500);
  if (q) query = query.ilike("search", `%${q}%`);
  if (UUID.test(brand)) query = query.eq("brand_id", brand);
  if (line) query = query.eq("line", line);
  const { data } = await query;
  const ok = await insertItems(supabase, userId, id, type, (data ?? []).map((r) => r.id));

  revalidatePath(`/collections/${id}`);
  const back = new URLSearchParams({ type });
  if (q) back.set("q", q);
  if (brand) back.set("brand", brand);
  if (line) back.set("line", line);
  back.set(ok ? "added" : "failed", String(data?.length ?? 0));
  redirect(`/collections/${id}/add?${back}`);
}

export async function setItemRetired(formData: FormData): Promise<void> {
  const id = collectionId(formData);
  const type = itemType(formData);
  const { supabase } = await requireMember(`/collections/${id}`);
  const t = ITEM_TABLE[type];
  await supabase
    .from(t.link)
    .update({ retired: formData.get("retired") === "true" })
    .eq("collection_id", id)
    .eq(t.column, String(formData.get("item_id")));
  revalidatePath(`/collections/${id}`);
}

export async function removeItem(formData: FormData): Promise<void> {
  const id = collectionId(formData);
  const type = itemType(formData);
  const { supabase } = await requireMember(`/collections/${id}`);
  const t = ITEM_TABLE[type];
  await supabase.from(t.link).delete().eq("collection_id", id).eq(t.column, String(formData.get("item_id")));
  revalidatePath(`/collections/${id}`);
}

// ---------------------------------------------------------------------------
// Editors
// ---------------------------------------------------------------------------

export async function addEditor(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = collectionId(formData);
  const { supabase, userId } = await requireMember(`/collections/${id}/settings`);
  const username = text(formData, "username", 40).replace(/^@/, "").toLowerCase();
  if (!username) return { error: "Enter their username." };

  const { data: person } = await supabase.from("profiles").select("id").eq("username", username).maybeSingle();
  if (!person) return { error: `No one has the username "${username}".`, fields: { username } };
  if (person.id === userId) return { error: "You're the owner already.", fields: { username } };

  const { error } = await supabase.from("collection_editors").insert({ collection_id: id, user_id: person.id });
  if (error) {
    if (error.code === "23505") return { error: `${username} is already an editor.`, fields: { username } };
    return { error: "Only the owner can add editors." };
  }
  revalidatePath(`/collections/${id}`);
  return { message: `${username} can now add and remove items.` };
}

export async function removeEditor(formData: FormData): Promise<void> {
  const id = collectionId(formData);
  const { supabase } = await requireMember(`/collections/${id}/settings`);
  await supabase.from("collection_editors").delete().eq("collection_id", id).eq("user_id", String(formData.get("user_id")));
  revalidatePath(`/collections/${id}`);
}

// ---------------------------------------------------------------------------
// Studio firings (presets members pick when they log a firing)
// ---------------------------------------------------------------------------

export async function saveFiringPreset(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = collectionId(formData);
  const presetId = String(formData.get("preset_id") ?? "");
  const { supabase, userId } = await requireMember(`/collections/${id}/firings`);
  const fields: Record<string, string> = {};
  for (const key of new Set(formData.keys())) if (!key.startsWith("$")) fields[key] = formData.getAll(key).map(String).join("|");

  const name = text(formData, "name", 60);
  if (!name) return { error: "Give it a name people will recognise, like “Studio bisque”.", fields };
  const firing = parseFiring(formData);
  if (typeof firing === "string") return { error: firing, fields };

  const { data, error } = UUID.test(presetId)
    ? await supabase.from("collection_firings").update({ name, ...firing }).eq("id", presetId).eq("collection_id", id).select("id")
    : await supabase.from("collection_firings").insert({ collection_id: id, name, ...firing, created_by: userId }).select("id");
  if (error || !data?.length) return { error: "Only the owner and editors can change studio firings.", fields };

  revalidatePath(`/collections/${id}`);
  redirect(`/collections/${id}#firings`);
}

export async function deleteFiringPreset(formData: FormData): Promise<void> {
  const id = collectionId(formData);
  const presetId = String(formData.get("preset_id") ?? "");
  const { supabase } = await requireMember(`/collections/${id}`);
  if (UUID.test(presetId)) await supabase.from("collection_firings").delete().eq("id", presetId).eq("collection_id", id);
  revalidatePath(`/collections/${id}`);
  redirect(`/collections/${id}#firings`);
}
