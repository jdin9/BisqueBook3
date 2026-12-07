import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const DEFAULT_FOLDER = "Try later";

export type Folder = { id: string; name: string };
export type FolderSummary = Folder & { count: number; cover: string | null };

/** What the heart on each result card needs: the member's folders, and which hold each result. */
export type SaveInfo = { folders: Folder[]; savedIn: Record<string, string[]> };

export async function saveInfo(userId: string | null | undefined, stepIds: string[]): Promise<SaveInfo | null> {
  if (!userId || !isSupabaseConfigured) return null;
  const supabase = await createClient();
  const [{ data: folders }, { data: saved }] = await Promise.all([
    supabase.from("saved_folders").select("id, name").eq("owner_id", userId).order("created_at"),
    stepIds.length
      ? supabase.from("saved_results").select("folder_id, step_id").eq("owner_id", userId).in("step_id", stepIds)
      : Promise.resolve({ data: [] as { folder_id: string; step_id: string }[] }),
  ]);
  const savedIn: Record<string, string[]> = {};
  for (const s of saved ?? []) (savedIn[s.step_id] ??= []).push(s.folder_id);
  return { folders: folders ?? [], savedIn };
}

/** The member's folders, with how many results each holds and the newest one's photo. */
export async function myFolders(userId: string): Promise<FolderSummary[]> {
  const supabase = await createClient();
  const { data: folders } = await supabase
    .from("saved_folders").select("id, name").eq("owner_id", userId).order("created_at");
  if (!folders?.length) return [];
  const { data: saved } = await supabase
    .from("saved_results").select("folder_id, step_id, created_at").eq("owner_id", userId)
    .order("created_at", { ascending: false });
  const newest = new Map<string, string>();
  const counts = new Map<string, number>();
  for (const s of saved ?? []) {
    counts.set(s.folder_id, (counts.get(s.folder_id) ?? 0) + 1);
    if (!newest.has(s.folder_id)) newest.set(s.folder_id, s.step_id);
  }
  const coverSteps = [...new Set(newest.values())];
  const { data: photos } = coverSteps.length
    ? await supabase.from("step_photos").select("step_id, url, position").in("step_id", coverSteps).order("position")
    : { data: [] as { step_id: string; url: string; position: number }[] };
  const photoByStep = new Map<string, string>();
  for (const p of photos ?? []) if (!photoByStep.has(p.step_id)) photoByStep.set(p.step_id, p.url);
  return folders.map((f) => ({
    ...f,
    count: counts.get(f.id) ?? 0,
    cover: photoByStep.get(newest.get(f.id) ?? "") ?? null,
  }));
}

/** One of the member's folders and the results in it, newest saved first. */
export async function getFolder(userId: string, id: string): Promise<(Folder & { stepIds: string[] }) | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data: folder } = await supabase
    .from("saved_folders").select("id, name").eq("id", id).eq("owner_id", userId).maybeSingle();
  if (!folder) return null;
  const { data: saved } = await supabase
    .from("saved_results").select("step_id").eq("folder_id", id).order("created_at", { ascending: false });
  return { ...folder, stepIds: (saved ?? []).map((s) => s.step_id) };
}
