"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_FOLDER, type Folder } from "@/lib/saved";

const UUID = /^[0-9a-f-]{36}$/i;

export type SaveResult = { folders: Folder[]; savedIn: string[]; error?: string };

async function member() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub as string | undefined;
  return { supabase, userId };
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

async function state(supabase: Supabase, userId: string, stepId: string, error?: string): Promise<SaveResult> {
  const [{ data: folders }, { data: saved }] = await Promise.all([
    supabase.from("saved_folders").select("id, name").eq("owner_id", userId).order("created_at"),
    supabase.from("saved_results").select("folder_id").eq("owner_id", userId).eq("step_id", stepId),
  ]);
  return { folders: folders ?? [], savedIn: (saved ?? []).map((s) => s.folder_id), error };
}

function folderError(message: string) {
  if (message.includes("saved_folders_name_key") || message.includes("duplicate")) return "You already have a folder with that name.";
  if (message.includes("50 folders")) return "You can have up to 50 folders.";
  return "That didn't work. Please try again.";
}

/** The heart: save into "Try later" (made the first time). */
export async function quickSave(stepId: string): Promise<SaveResult> {
  const { supabase, userId } = await member();
  if (!userId || !UUID.test(stepId)) return { folders: [], savedIn: [], error: "Sign in to save." };
  let { data: folder } = await supabase
    .from("saved_folders").select("id").eq("owner_id", userId).ilike("name", DEFAULT_FOLDER).maybeSingle();
  if (!folder) {
    const made = await supabase.from("saved_folders").insert({ owner_id: userId, name: DEFAULT_FOLDER }).select("id").single();
    if (made.error) return state(supabase, userId, stepId, folderError(made.error.message));
    folder = made.data;
  }
  const { error } = await supabase
    .from("saved_results")
    .upsert({ folder_id: folder.id, step_id: stepId, owner_id: userId }, { onConflict: "folder_id,step_id", ignoreDuplicates: true });
  revalidatePath("/saved", "layout");
  return state(supabase, userId, stepId, error ? (error.message.includes("5,000") ? "You've saved the most you can (5,000)." : "Couldn't save this one.") : undefined);
}

/** Tick or untick a folder for a result. */
export async function setSaved(stepId: string, folderId: string, on: boolean): Promise<SaveResult> {
  const { supabase, userId } = await member();
  if (!userId || !UUID.test(stepId) || !UUID.test(folderId)) return { folders: [], savedIn: [], error: "Sign in to save." };
  const { error } = on
    ? await supabase.from("saved_results")
        .upsert({ folder_id: folderId, step_id: stepId, owner_id: userId }, { onConflict: "folder_id,step_id", ignoreDuplicates: true })
    : await supabase.from("saved_results").delete().eq("folder_id", folderId).eq("step_id", stepId);
  revalidatePath("/saved", "layout");
  return state(supabase, userId, stepId, error ? "That didn't work. Please try again." : undefined);
}

/** A new folder from the heart's menu, with the result saved in it. */
export async function newFolderWith(stepId: string, name: string): Promise<SaveResult> {
  const { supabase, userId } = await member();
  if (!userId || !UUID.test(stepId)) return { folders: [], savedIn: [], error: "Sign in to save." };
  const clean = name.replace(/\s+/g, " ").trim().slice(0, 60);
  if (!clean) return state(supabase, userId, stepId, "Give the folder a name.");
  const made = await supabase.from("saved_folders").insert({ owner_id: userId, name: clean }).select("id").single();
  if (made.error) return state(supabase, userId, stepId, folderError(made.error.message));
  await supabase.from("saved_results").insert({ folder_id: made.data.id, step_id: stepId, owner_id: userId });
  revalidatePath("/saved", "layout");
  return state(supabase, userId, stepId);
}

// ---------------------------------------------------------------------------
// The Saved pages
// ---------------------------------------------------------------------------

async function requireMember(next: string) {
  const { supabase, userId } = await member();
  if (!userId) redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  return { supabase, userId };
}

export async function createFolder(formData: FormData) {
  const { supabase, userId } = await requireMember("/saved");
  const name = String(formData.get("name") ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  if (!name) redirect("/saved?error=" + encodeURIComponent("Give the folder a name."));
  const { data, error } = await supabase.from("saved_folders").insert({ owner_id: userId, name }).select("id").single();
  if (error) redirect("/saved?error=" + encodeURIComponent(folderError(error.message)));
  revalidatePath("/saved");
  redirect(`/saved/${data.id}`);
}

export async function renameFolder(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) redirect("/saved");
  const { supabase } = await requireMember(`/saved/${id}`);
  const name = String(formData.get("name") ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  if (!name) redirect(`/saved/${id}?error=` + encodeURIComponent("Give the folder a name."));
  const { error } = await supabase.from("saved_folders").update({ name, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) redirect(`/saved/${id}?error=` + encodeURIComponent(folderError(error.message)));
  revalidatePath("/saved", "layout");
  redirect(`/saved/${id}?renamed=1`);
}

export async function deleteFolder(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!UUID.test(id)) redirect("/saved");
  const { supabase } = await requireMember(`/saved/${id}`);
  await supabase.from("saved_folders").delete().eq("id", id);
  revalidatePath("/saved", "layout");
  redirect("/saved?deleted=1");
}
