"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/app/auth/actions";
import { PHOTO_BUCKET } from "@/lib/project-options";
import { KILN_TZ } from "@/lib/kilns";

type Supabase = Awaited<ReturnType<typeof createClient>>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KILN_TYPES = ["electric", "gas", "wood", "raku", "soda", "salt", "other"];
const EVENT_KINDS = ["start", "switch", "temperature", "vent", "note", "shutoff"];
const CONE_RESULTS = ["standing", "starting", "half", "touching", "over"];

async function requireMember(next: string): Promise<{ supabase: Supabase; userId: string }> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  return { supabase, userId };
}

function id(formData: FormData, key: string): string {
  const v = String(formData.get(key) ?? "");
  if (!UUID.test(v)) throw new Error(`Unknown ${key}.`);
  return v;
}

function text(formData: FormData, key: string, max: number): string {
  return String(formData.get(key) ?? "").trim().slice(0, max);
}

const logPath = (cid: string, lid: string) => `/collections/${cid}/kiln/${lid}`;

// ---------------------------------------------------------------------------
// Kilns
// ---------------------------------------------------------------------------

export async function saveKiln(_prev: FormState, formData: FormData): Promise<FormState> {
  const cid = id(formData, "collection_id");
  const kilnId = String(formData.get("kiln_id") ?? "");
  const { supabase, userId } = await requireMember(`/collections/${cid}/kilns`);
  const fields = Object.fromEntries([...formData.entries()].filter(([k]) => !k.startsWith("$")).map(([k, v]) => [k, String(v)]));
  const name = text(formData, "name", 60);
  if (!name) return { error: "Give the kiln a name, like “Big Skutt”.", fields };
  const kilnType = String(formData.get("kiln_type") ?? "");
  const controls = [...new Set(formData.getAll("controls").map(String))]
    .filter((c) => ["switches", "sitter", "timer", "controller", "other"].includes(c));
  fields.controls = controls.join("|");
  const list = (key: string, each: number, max: number) =>
    [...new Set(text(formData, key, 300).split(",").map((s) => s.trim().slice(0, each)).filter(Boolean))].slice(0, max);
  const manual = controls.includes("switches");
  const kindIn = String(formData.get("switch_kind") ?? "");
  const switchKind = manual && (kindIn === "on_off" || kindIn === "dial") ? kindIn : null;
  if (manual && !switchKind) return { error: "Say whether the kiln has on/off switches or dials.", fields };
  let switches = manual ? list("switches", 30, 8) : [];
  let dialSettings: string[] = [];
  if (switchKind) {
    const count = Number(formData.get("switch_count"));
    if (!Number.isInteger(count) || count < 1 || count > 8) return { error: `Say how many ${switchKind === "dial" ? "dials" : "switches"} it has (1 to 8).`, fields };
    const word = switchKind === "dial" ? "Dial" : "Switch";
    switches = Array.from({ length: count }, (_, i) => switches[i] ?? (count === 1 ? word : `${word} ${i + 1}`));
    if (switchKind === "dial") {
      dialSettings = list("dial_settings", 20, 12).filter((s) => s.toLowerCase() !== "off");
      if (!dialSettings.length) return { error: "List the dials' settings, like Low, Medium, High.", fields };
    }
  }
  const replaced = String(formData.get("elements_replaced_on") ?? "");
  const row = {
    name,
    kiln_type: KILN_TYPES.includes(kilnType) ? kilnType : null,
    controls,
    switches,
    switch_kind: switchKind,
    dial_settings: dialSettings,
    elements_replaced_on: /^\d{4}-\d{2}-\d{2}$/.test(replaced) ? replaced : null,
    notes: text(formData, "notes", 1000) || null,
    retired: formData.get("retired") === "on",
  };
  const { data, error } = UUID.test(kilnId)
    ? await supabase.from("studio_kilns").update(row).eq("id", kilnId).eq("collection_id", cid).select("id")
    : await supabase.from("studio_kilns").insert({ ...row, collection_id: cid, created_by: userId }).select("id");
  if (error || !data?.length) return { error: "Couldn't save the kiln. Only the studio's owner and managers can.", fields };
  revalidatePath(`/collections/${cid}/kilns`);
  redirect(`/collections/${cid}?tab=kilns&kiln_saved=1#kilns`);
}

export async function deleteKiln(formData: FormData): Promise<void> {
  const cid = id(formData, "collection_id");
  const kilnId = id(formData, "kiln_id");
  const { supabase } = await requireMember(`/collections/${cid}/kilns`);
  await supabase.from("studio_kilns").delete().eq("id", kilnId).eq("collection_id", cid);
  redirect(`/collections/${cid}/kilns?deleted=1`);
}

export async function setLoadKiln(formData: FormData): Promise<void> {
  const cid = id(formData, "collection_id");
  const lid = id(formData, "load_id");
  const kiln = String(formData.get("kiln_id") ?? "");
  const { supabase } = await requireMember(logPath(cid, lid));
  const full = Number(formData.get("fullness"));
  await Promise.all([
    supabase.rpc("set_kiln_load_kiln", { p_load: lid, p_kiln: UUID.test(kiln) ? kiln : null }),
    supabase.rpc("set_kiln_load_fullness", {
      p_load: lid,
      p_fullness: formData.get("fullness") && Number.isInteger(full) && full >= 0 && full <= 100 ? full : null,
    }),
  ]);
  revalidatePath(logPath(cid, lid));
  redirect(`${logPath(cid, lid)}?tab=log`);
}

// ---------------------------------------------------------------------------
// Log entries
// ---------------------------------------------------------------------------

/** The time of an entry: sent by the browser as an ISO time (it knows the local time zone). */
function when(formData: FormData): string | null {
  const raw = String(formData.get("at_iso") ?? "");
  const t = raw ? Date.parse(raw) : Date.now();
  if (!Number.isFinite(t) || t > Date.now() + 10 * 60_000 || t < Date.parse("2000-01-01")) return null;
  return new Date(t).toISOString();
}

export async function addLogEntry(_prev: FormState, formData: FormData): Promise<FormState> {
  const cid = id(formData, "collection_id");
  const lid = id(formData, "load_id");
  const { supabase, userId } = await requireMember(logPath(cid, lid));
  const kind = String(formData.get("kind") ?? "");
  if (!EVENT_KINDS.includes(kind)) return { error: "Choose what happened." };
  const at = when(formData);
  if (!at) return { error: "That time doesn't look right (it can't be in the future)." };

  const row: Record<string, unknown> = {
    load_id: lid, kind, at, created_by: userId, note: text(formData, "note", 500) || null,
    time_unknown: kind === "shutoff" && formData.get("time_unknown") === "1",
  };
  if (kind === "temperature" || (kind === "shutoff" && formData.get("temperature"))) {
    const t = Number(formData.get("temperature"));
    if (!Number.isFinite(t) || t < -50 || t > 3000 || String(formData.get("temperature")).trim() === "") {
      if (kind === "temperature") return { error: "Enter the temperature." };
    } else {
      row.temperature = Math.round(t * 10) / 10;
      row.temperature_unit = formData.get("temperature_unit") === "celsius" ? "celsius" : "fahrenheit";
    }
  }
  if (kind === "switch") {
    const setting = text(formData, "switch_setting", 20);
    if (!setting) return { error: "Choose what the switch was set to." };
    row.switch_setting = setting;
    row.switch_name = text(formData, "switch_name", 40) || null;
  }
  if (kind === "note" && !row.note) return { error: "Write the note." };

  const { error } = await supabase.from("kiln_load_events").insert(row);
  if (error) return { error: error.code === "54000" ? error.message : "Couldn't add it. Only the studio's owner and managers can log firings." };
  revalidatePath(logPath(cid, lid));

  // Shutting off ends the firing: mark the load fired, on the day it shut off.
  if (kind === "shutoff") {
    const { data: load } = await supabase.from("kiln_loads").select("status").eq("id", lid).maybeSingle();
    if (load?.status === "loading") {
      const day = new Date(at).toLocaleDateString("en-CA", { timeZone: KILN_TZ });
      const { data: fired, error: fireError } = await supabase.rpc("fire_kiln_load", { p_load: lid, p_fired_on: day });
      if (fireError) return { message: "Logged, but couldn't mark the load fired. Please try logging the shut-off again." };
      revalidatePath("/");
      revalidatePath("/projects");
      redirect(`${logPath(cid, lid)}?fired=${fired}#in-load`);
    }
  }
  return { message: "Added." };
}

export async function deleteLogEntry(formData: FormData): Promise<void> {
  const cid = id(formData, "collection_id");
  const lid = id(formData, "load_id");
  const { supabase } = await requireMember(logPath(cid, lid));
  await supabase.from("kiln_load_events").delete().eq("id", id(formData, "event_id")).eq("load_id", lid);
  revalidatePath(logPath(cid, lid));
  redirect(`${logPath(cid, lid)}?tab=log#log`);
}

// ---------------------------------------------------------------------------
// Witness cones and photos
// ---------------------------------------------------------------------------

export async function addCone(_prev: FormState, formData: FormData): Promise<FormState> {
  const cid = id(formData, "collection_id");
  const lid = id(formData, "load_id");
  const { supabase, userId } = await requireMember(logPath(cid, lid));
  const cone = text(formData, "cone", 4);
  const result = String(formData.get("result") ?? "");
  if (!cone) return { error: "Which cone was it?" };
  if (!CONE_RESULTS.includes(result)) return { error: "How did it bend?" };
  const { error } = await supabase.from("kiln_load_cones").insert({
    load_id: lid, cone, result, position: text(formData, "position", 40) || null, note: text(formData, "note", 300) || null, created_by: userId,
  });
  if (error) return { error: error.code === "54000" ? error.message : "Couldn't save the cone." };
  revalidatePath(logPath(cid, lid));
  return { message: "Saved." };
}

export async function deleteCone(formData: FormData): Promise<void> {
  const cid = id(formData, "collection_id");
  const lid = id(formData, "load_id");
  const { supabase } = await requireMember(logPath(cid, lid));
  await supabase.from("kiln_load_cones").delete().eq("id", id(formData, "cone_id")).eq("load_id", lid);
  revalidatePath(logPath(cid, lid));
  redirect(`${logPath(cid, lid)}?tab=log#cones`);
}

export async function addFiringPhotos(_prev: FormState, formData: FormData): Promise<FormState> {
  const cid = id(formData, "collection_id");
  const lid = id(formData, "load_id");
  const { supabase, userId } = await requireMember(logPath(cid, lid));
  if (formData.get("uploading")) return { error: "Wait for your photos to finish uploading." };
  let list: unknown = [];
  try {
    list = JSON.parse(String(formData.get("photos") || "[]"));
  } catch {}
  const ok = new RegExp(`^${userId}/[0-9a-f-]{36}\\.jpg$`, "i");
  const paths = (Array.isArray(list) ? list.map(String) : []).filter((p) => ok.test(p)).slice(0, 10);
  if (!paths.length) return { error: "Add a photo first." };
  const caption = text(formData, "caption", 200) || null;
  const { error } = await supabase.from("kiln_load_photos").insert(paths.map((path) => ({
    load_id: lid, path, caption, uploaded_by: userId, url: supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl,
  })));
  if (error) return { error: error.code === "54000" ? error.message : "Couldn't add the photos." };
  revalidatePath(logPath(cid, lid));
  return { message: "Added." };
}

export async function deleteFiringPhoto(formData: FormData): Promise<void> {
  const cid = id(formData, "collection_id");
  const lid = id(formData, "load_id");
  const { supabase, userId } = await requireMember(logPath(cid, lid));
  const { data } = await supabase.from("kiln_load_photos").delete().eq("id", id(formData, "photo_id")).eq("load_id", lid).select("path");
  const mine = (data ?? []).map((p) => p.path).filter((p: string) => p.startsWith(`${userId}/`));
  if (mine.length) await supabase.storage.from(PHOTO_BUCKET).remove(mine);
  revalidatePath(logPath(cid, lid));
  redirect(`${logPath(cid, lid)}?tab=log#photos`);
}

/** Leaves a fired load out of the kiln stats (ended early / not a real firing), or counts it again. */
export async function setLoadStats(formData: FormData): Promise<void> {
  const cid = id(formData, "collection_id");
  const lid = id(formData, "load_id");
  const { supabase } = await requireMember(logPath(cid, lid));
  const v = String(formData.get("stats_excluded") ?? "");
  const value = v === "ended_early" || v === "not_real" ? v : null;
  const { error } = await supabase.rpc("set_kiln_load_stats", { p_load: lid, p_excluded: value });
  revalidatePath(logPath(cid, lid));
  revalidatePath(`/collections/${cid}/kilns`);
  redirect(`${logPath(cid, lid)}?${error ? "stats_error=1" : "stats_saved=1"}`);
}
