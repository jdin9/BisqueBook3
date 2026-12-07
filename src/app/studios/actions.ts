"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PHOTO_BUCKET } from "@/lib/project-options";
import { parseFiring } from "@/lib/firing-form";
import type { FormState } from "@/app/auth/actions";

type Supabase = Awaited<ReturnType<typeof createClient>>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// No 0/O, 1/I: codes get read off posters.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

async function requireMember(next: string): Promise<{ supabase: Supabase; userId: string }> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  const { data: profile } = await supabase.from("profiles").select("onboarded").eq("id", userId).maybeSingle();
  if (!profile?.onboarded) redirect(`/welcome?next=${encodeURIComponent(next)}`);
  return { supabase, userId };
}

function id(formData: FormData, key: string): string {
  const v = String(formData.get(key) ?? "");
  if (!UUID.test(v)) throw new Error(`Unknown ${key}.`);
  return v;
}

function newCode() {
  return Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
}

/** Makes a fresh invite code (the old one stops working). */
async function writeInvite(supabase: Supabase, userId: string, cid: string): Promise<boolean> {
  for (let i = 0; i < 5; i++) {
    const { error } = await supabase
      .from("studio_invites")
      .upsert({ collection_id: cid, code: newCode(), created_by: userId, created_at: new Date().toISOString() }, { onConflict: "collection_id" });
    if (!error) return true;
    if (error.code !== "23505") return false;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Studio settings (owner)
// ---------------------------------------------------------------------------

export async function saveStudioSettings(formData: FormData): Promise<void> {
  const cid = id(formData, "collection_id");
  const { supabase, userId } = await requireMember(`/collections/${cid}/settings`);
  const isStudio = formData.get("is_studio") === "on";
  const membersOnly = isStudio && formData.get("members_only") === "on";
  const { data: before } = await supabase.from("collections").select("is_studio").eq("id", cid).maybeSingle();
  const { data, error } = await supabase
    .from("collections")
    .update({ is_studio: isStudio, members_only: membersOnly })
    .eq("id", cid)
    .eq("owner_id", userId)
    .select("id");
  if (error || !data?.length) redirect(`/collections/${cid}/settings?studio_error=1`);
  if (isStudio) {
    // A collection's share code was public: a new studio gets a fresh one.
    const { data: invite } = await supabase.from("studio_invites").select("code").eq("collection_id", cid).maybeSingle();
    if (!invite || before?.is_studio === false) await writeInvite(supabase, userId, cid);
  }
  revalidatePath(`/collections/${cid}`);
  revalidatePath("/collections");
  redirect(`/collections/${cid}/settings?studio_saved=1`);
}

// ---------------------------------------------------------------------------
// Invites and people (owner and managers)
// ---------------------------------------------------------------------------

export async function resetInvite(formData: FormData): Promise<void> {
  const cid = id(formData, "collection_id");
  const page = formData.get("back") === "share" ? "share" : "people";
  const { supabase, userId } = await requireMember(`/collections/${cid}/${page}`);
  const ok = await writeInvite(supabase, userId, cid);
  redirect(`/collections/${cid}/${page}?${ok ? "reset=1" : "invite_error=1"}`);
}

export async function removeStudioMember(formData: FormData): Promise<void> {
  const cid = id(formData, "collection_id");
  const uid = id(formData, "user_id");
  const { supabase } = await requireMember(`/collections/${cid}/people`);
  const { data } = await supabase.from("collection_members").delete().eq("collection_id", cid).eq("user_id", uid).select("user_id");
  revalidatePath(`/collections/${cid}`);
  redirect(`/collections/${cid}/people?${data?.length ? "removed=1" : "remove_error=1"}`);
}

/** Owner only: make a member a manager, or back to a member. */
export async function setManager(formData: FormData): Promise<void> {
  const cid = id(formData, "collection_id");
  const uid = id(formData, "user_id");
  const on = formData.get("manager") === "1";
  const { supabase } = await requireMember(`/collections/${cid}/people`);
  const { error } = on
    ? await supabase.from("collection_editors").insert({ collection_id: cid, user_id: uid })
    : await supabase.from("collection_editors").delete().eq("collection_id", cid).eq("user_id", uid);
  revalidatePath(`/collections/${cid}`);
  redirect(`/collections/${cid}/people${error && error.code !== "23505" ? "?manager_error=1" : ""}`);
}

// ---------------------------------------------------------------------------
// Joining with a code
// ---------------------------------------------------------------------------

export async function joinStudio(formData: FormData): Promise<void> {
  const code = String(formData.get("code") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  const { supabase } = await requireMember(`/join/${code}`);
  const { data: cid } = await supabase.rpc("join_studio", { p_code: code });
  if (!cid) redirect(`/join?wrong=1`);
  revalidatePath("/collections");
  revalidatePath(`/collections/${cid}`);
  redirect(`/collections/${cid}?joined=1`);
}

/** The "enter a code" form: go to that code's page. */
export async function findStudio(formData: FormData): Promise<void> {
  const code = String(formData.get("code") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  redirect(code.length === 8 ? `/join/${code}` : "/join?wrong=1");
}

// ---------------------------------------------------------------------------
// Kiln loads (owner and managers)
// ---------------------------------------------------------------------------

export async function createKilnLoad(_prev: FormState, formData: FormData): Promise<FormState> {
  const cid = id(formData, "collection_id");
  const presetId = String(formData.get("preset_id") ?? "");
  const { supabase, userId } = await requireMember(`/collections/${cid}/kiln`);
  const fields: Record<string, string> = {};
  for (const key of new Set(formData.keys())) if (!key.startsWith("$")) fields[key] = formData.getAll(key).map(String).join("|");
  const label = String(formData.get("name") ?? "").trim().slice(0, 80);

  let row: Record<string, unknown>;
  if (presetId === "custom") {
    // Something new: the firing's details typed in, optionally kept as a studio firing for next time.
    const firing = parseFiring(formData);
    if (typeof firing === "string") return { error: firing, fields };
    const auto = `${firing.firing_type === "bisque" ? "Bisque" : "Glaze"} firing${firing.cone ? `, cone ${firing.cone}` : ""}`;
    let preset: string | null = null;
    if (formData.get("save_preset") === "on") {
      const { data: saved, error } = await supabase
        .from("collection_firings")
        .insert({
          collection_id: cid, name: (label || auto).slice(0, 60), ...firing, created_by: userId,
          kiln_id: UUID.test(String(formData.get("kiln_id") ?? "")) ? String(formData.get("kiln_id")) : null,
        })
        .select("id")
        .single();
      if (error || !saved) return { error: "Couldn't save it as a studio firing. Untick that box to just start the load.", fields };
      preset = saved.id;
      revalidatePath(`/collections/${cid}`);
    }
    row = { ...firing, preset_id: preset, name: label || auto };
  } else {
    if (!UUID.test(presetId)) return { error: "Choose a firing, or Custom for something new.", fields };
    const { data: p } = await supabase
      .from("collection_firings")
      .select("id, name, firing_type, cone, temperature, temperature_unit, atmosphere, kiln_type, schedule_notes, kiln_id")
      .eq("id", presetId)
      .eq("collection_id", cid)
      .maybeSingle();
    if (!p) return { error: "Choose a firing, or Custom for something new.", fields };
    const { id: presetRow, kiln_id: presetKiln, ...firing } = p;
    row = { ...firing, preset_id: presetRow, name: label || p.name };
    // The firing's own kiln, unless another was picked.
    if (presetKiln && !UUID.test(String(formData.get("kiln_id") ?? ""))) formData.set("kiln_id", presetKiln);
  }
  const { data, error } = await supabase
    .from("kiln_loads")
    .insert({ collection_id: cid, ...row, created_by: userId })
    .select("id")
    .single();
  if (error || !data) return { error: "Couldn't start the load. Only the studio's owner and managers can.", fields };
  const kiln = String(formData.get("kiln_id") ?? "");
  if (UUID.test(kiln)) await supabase.rpc("set_kiln_load_kiln", { p_load: data.id, p_kiln: kiln });
  redirect(`/collections/${cid}/kiln/${data.id}`);
}

export async function addToKilnLoad(formData: FormData): Promise<void> {
  const cid = id(formData, "collection_id");
  const lid = id(formData, "load_id");
  const back = String(formData.get("back") ?? "");
  const { supabase, userId } = await requireMember(`/collections/${cid}/kiln/${lid}`);
  const ids = [...new Set(formData.getAll("project_id").map(String))].filter((x) => UUID.test(x)).slice(0, 500);
  const q = new URLSearchParams(back.startsWith("?") ? back.slice(1) : "");
  q.delete("added");
  q.delete("add_error");
  if (ids.length) {
    const { data: load } = await supabase.from("kiln_loads").select("status").eq("id", lid).maybeSingle();
    if (load?.status === "fired") {
      // Added after the firing: each piece gets the firing on its timeline straight away.
      const { data: n, error } = await supabase.rpc("add_to_fired_kiln_load", { p_load: lid, p_projects: ids });
      q.set(error ? "add_error" : "added", String(error ? ids.length : n));
      revalidatePath("/projects");
      for (const pid of ids) revalidatePath(`/projects/${pid}`);
    } else {
      const { error } = await supabase
        .from("kiln_load_items")
        .upsert(ids.map((project_id) => ({ load_id: lid, project_id, added_by: userId })), { onConflict: "load_id,project_id", ignoreDuplicates: true });
      q.set(error ? "add_error" : "added", String(ids.length));
    }
  }
  redirect(`/collections/${cid}/kiln/${lid}?${q}`);
}

export async function removeFromKilnLoad(formData: FormData): Promise<void> {
  const lid = id(formData, "load_id");
  const pid = id(formData, "project_id");
  const next = String(formData.get("next") ?? "");
  const { supabase } = await requireMember(next.startsWith("/") ? next : "/projects");
  await supabase.from("kiln_load_items").delete().eq("load_id", lid).eq("project_id", pid);
  revalidatePath(`/projects/${pid}`);
  if (next.startsWith("/") && !next.startsWith("//")) revalidatePath(next.split("?")[0]);
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : `/projects/${pid}`);
}

export async function deleteKilnLoad(formData: FormData): Promise<void> {
  const cid = id(formData, "collection_id");
  const lid = id(formData, "load_id");
  const { supabase, userId } = await requireMember(`/collections/${cid}/kiln`);
  const { data: load } = await supabase.from("kiln_loads").select("status").eq("id", lid).eq("collection_id", cid).maybeSingle();
  if (load?.status === "fired") {
    // A fired load: its firing also comes off the pieces' timelines (see delete_kiln_load).
    const { data: photos } = await supabase.from("kiln_load_photos").select("path").eq("load_id", lid);
    const { data, error } = await supabase.rpc("delete_kiln_load", { p_load: lid });
    if (error) redirect(`/collections/${cid}/kiln/${lid}?delete_error=1`);
    // Storage only lets each person remove their own uploads.
    const mine = (photos ?? []).map((p) => p.path as string).filter((p) => p.startsWith(`${userId}/`));
    if (mine.length) await supabase.storage.from(PHOTO_BUCKET).remove(mine);
    const row = (data as { removed: number; kept: number }[] | null)?.[0];
    redirect(`/collections/${cid}/kiln?deleted=1&kept=${row?.kept ?? 0}`);
  }
  await supabase.from("kiln_loads").delete().eq("id", lid).eq("collection_id", cid);
  redirect(`/collections/${cid}/kiln?deleted=1`);
}

/** Owner and managers: what went wrong with a piece in a fired load (empty clears it). */
export async function reportProblems(formData: FormData): Promise<void> {
  const cid = id(formData, "collection_id");
  const lid = id(formData, "load_id");
  const pid = id(formData, "project_id");
  const { supabase, userId } = await requireMember(`/collections/${cid}/kiln/${lid}`);
  const back = `/collections/${cid}/kiln/${lid}`;
  if (formData.get("uploading")) redirect(`${back}?problem_error=uploading#piece-${pid}`);
  // Photos: the ones already there, less any taken off, plus new uploads.
  const { data: item } = await supabase.from("kiln_load_items").select("problem_photos").eq("load_id", lid).eq("project_id", pid).maybeSingle();
  const removed = formData.getAll("remove_photo").map(String);
  let added: unknown = [];
  try {
    added = JSON.parse(String(formData.get("photos") || "[]"));
  } catch {}
  const mine = new RegExp(`^${userId}/[0-9a-f-]{36}\\.jpg$`, "i");
  const photos = [
    ...((item?.problem_photos ?? []) as string[]).filter((p) => !removed.includes(p)),
    ...(Array.isArray(added) ? added.map(String).filter((p) => mine.test(p)) : []),
  ].slice(0, 6);
  const { error } = await supabase.rpc("set_kiln_load_problems", {
    p_load: lid,
    p_project: pid,
    p_problems: formData.getAll("problem").map(String).slice(0, 10),
    p_note: String(formData.get("problem_note") ?? "").slice(0, 300),
    p_photos: photos,
  });
  const gone = removed.filter((p) => p.startsWith(`${userId}/`));
  if (!error && gone.length) await supabase.storage.from(PHOTO_BUCKET).remove(gone);
  revalidatePath(`/collections/${cid}/kiln/${lid}`);
  revalidatePath(`/projects/${pid}`);
  redirect(`/collections/${cid}/kiln/${lid}?${error ? "problem_error=1" : "reported=1"}#piece-${pid}`);
}
