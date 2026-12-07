"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CLAY_COLOURS } from "@/lib/catalog";
import type { FormState } from "@/app/auth/actions";
import { parseFiring, type FiringRow } from "@/lib/firing-form";
import { myStudios } from "@/lib/studios";
import {
  AMOUNT_UNITS, MAX_PHOTOS_PER_STEP, METHODS, OUTCOMES, PHOTO_BUCKET, RESULT_COLOURS, RESULT_FINISHES, TECHNIQUES,
  WHERE_APPLIED,
} from "@/lib/project-options";

type Supabase = Awaited<ReturnType<typeof createClient>>;
const UUID = /^[0-9a-f-]{36}$/i;

async function requireMember(next: string): Promise<{ supabase: Supabase; userId: string }> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  const { data: profile } = await supabase.from("profiles").select("onboarded").eq("id", userId).maybeSingle();
  if (!profile?.onboarded) redirect(`/welcome?next=${encodeURIComponent(next)}`);
  return { supabase, userId };
}

// ---------------------------------------------------------------------------
// Reading the form
// ---------------------------------------------------------------------------

function text(formData: FormData, key: string, max: number): string {
  return String(formData.get(key) ?? "").trim().slice(0, max);
}

function pick<T extends string>(formData: FormData, key: string, options: readonly T[]): T | null {
  const v = String(formData.get(key) ?? "");
  return (options as readonly string[]).includes(v) ? (v as T) : null;
}

function pickMany(formData: FormData, key: string, options: readonly string[]): string[] {
  return [...new Set(formData.getAll(key).map(String))].filter((v) => options.includes(v));
}

function uuid(formData: FormData, key: string): string | null {
  const v = String(formData.get(key) ?? "");
  return UUID.test(v) ? v : null;
}

function date(formData: FormData): string {
  const v = String(formData.get("happened_on") ?? "");
  const today = new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) return today;
  return v > today ? today : v < "1950-01-01" ? today : v;
}

/** Echo what was typed so the form can show it again after an error. */
function echo(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of new Set(formData.keys())) {
    if (key.startsWith("$")) continue;
    out[key] = formData.getAll(key).map(String).join("|");
  }
  return out;
}

/** Photo paths the browser uploaded: only files in this member's own folder. */
function photoPaths(formData: FormData, userId: string): string[] {
  let list: unknown;
  try {
    list = JSON.parse(String(formData.get("photos") || "[]"));
  } catch {
    return [];
  }
  if (!Array.isArray(list)) return [];
  const ok = new RegExp(`^${userId}/[0-9a-f-]{36}\\.jpg$`, "i");
  return [...new Set(list.map(String))].filter((p) => ok.test(p)).slice(0, MAX_PHOTOS_PER_STEP);
}

async function addPhotos(supabase: Supabase, userId: string, projectId: string, stepId: string, paths: string[], start = 0) {
  if (!paths.length) return null;
  const rows = paths.map((path, i) => ({
    project_id: projectId,
    step_id: stepId,
    owner_id: userId,
    path,
    url: supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl,
    position: start + i,
  }));
  const { error } = await supabase.from("step_photos").insert(rows);
  return error;
}

async function removeFiles(supabase: Supabase, paths: string[]) {
  if (paths.length) await supabase.storage.from(PHOTO_BUCKET).remove(paths);
}

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

export async function createProject(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, userId } = await requireMember("/projects/new");
  if (formData.get("uploading")) return { error: "Wait for your photos to finish uploading.", fields: echo(formData) };
  const title = text(formData, "title", 120);
  if (!title) return { error: "Give your project a title.", fields: echo(formData) };

  const { data: project, error } = await supabase
    .from("projects")
    .insert({ owner_id: userId, title, clay_body_id: uuid(formData, "clay_body_id"), mature: formData.get("mature") === "1" })
    .select("id")
    .single();
  if (error || !project) return { error: "Couldn't start the project. Please try again.", fields: echo(formData) };

  const { data: step } = await supabase
    .from("project_steps")
    .insert({ project_id: project.id, kind: "start", happened_on: date(formData), notes: text(formData, "notes", 2000) || null })
    .select("id")
    .single();
  if (step) await addPhotos(supabase, userId, project.id, step.id, photoPaths(formData, userId));

  revalidatePath("/projects");
  redirect(`/projects/${project.id}?new=1`);
}

export async function updateProject(_prev: FormState, formData: FormData): Promise<FormState> {
  const id = uuid(formData, "project_id");
  if (!id) return { error: "Unknown project." };
  const { supabase } = await requireMember(`/projects/${id}/edit`);
  const title = text(formData, "title", 120);
  if (!title) return { error: "Give your project a title.", fields: echo(formData) };
  const { data, error } = await supabase
    .from("projects")
    .update({ title, clay_body_id: uuid(formData, "clay_body_id"), mature: formData.get("mature") === "1" })
    .eq("id", id)
    .select("id");
  if (error || !data?.length) return { error: "Couldn't save. Only the person who started a project can change it." };
  revalidatePath(`/projects/${id}`);
  redirect(`/projects/${id}`);
}

export async function deleteProject(formData: FormData): Promise<void> {
  const id = uuid(formData, "project_id");
  if (!id) redirect("/projects");
  const { supabase, userId } = await requireMember(`/projects/${id}/edit`);
  if (formData.get("confirm") !== "delete") redirect(`/projects/${id}/edit?confirm=1`);

  const { data: photos } = await supabase.from("step_photos").select("path").eq("project_id", id).eq("owner_id", userId);
  const { data: steps } = await supabase.from("project_steps").select("firing_id").eq("project_id", id);
  const { data: deleted } = await supabase.from("projects").delete().eq("id", id).eq("owner_id", userId).select("id");
  if (deleted?.length) {
    await removeFiles(supabase, (photos ?? []).map((p) => p.path));
    await deleteUnusedFirings(supabase, (steps ?? []).map((s) => s.firing_id).filter(Boolean));
  }
  revalidatePath("/projects");
  redirect("/projects?deleted=1");
}

/** Picks the project's main photo (its cover). Without a photo, goes back to the newest one. */
export async function setMainPhoto(formData: FormData): Promise<void> {
  const id = uuid(formData, "project_id");
  if (!id) redirect("/projects");
  const photo = uuid(formData, "photo_id");
  const { supabase } = await requireMember(`/projects/${id}`);
  // The database checks the photo is one of this project's.
  await supabase.from("projects").update({ hero_photo_id: photo }).eq("id", id);
  revalidatePath(`/projects/${id}`);
  revalidatePath("/projects");
  revalidatePath("/catalogue");
  redirect(`/projects/${id}?main_photo=1${photo ? `#photo-${photo}` : ""}`);
}

/** Marks a project finished (it's already shared; this only drops "Work in progress"). Needs a photo. */
export async function completeProject(formData: FormData): Promise<void> {
  const id = uuid(formData, "project_id");
  if (!id) redirect("/projects");
  const { supabase } = await requireMember(`/projects/${id}`);
  const { count } = await supabase.from("step_photos").select("id", { count: "exact", head: true }).eq("project_id", id);
  if (!count) redirect(`/projects/${id}`);
  const { data, error } = await supabase
    .from("projects")
    .update({ status: "complete", completed_at: new Date().toISOString(), ready_to_fire_at: null, ready_to_fire_studio: null })
    .eq("id", id)
    .select("id");
  if (error || !data?.length) redirect(`/projects/${id}?complete_error=1`);
  revalidatePath(`/projects/${id}`);
  revalidatePath("/projects");
  revalidatePath("/");
  redirect(`/projects/${id}?completed=1`);
}

/** The potter marks (or unmarks) a piece as ready for the studio to fire. */
export async function setReadyToFire(formData: FormData): Promise<void> {
  const id = uuid(formData, "project_id");
  if (!id) redirect("/projects");
  const { supabase, userId } = await requireMember(`/projects/${id}`);
  const on = formData.get("ready") === "1";
  let studio: string | null = null;
  if (on) {
    // Which studio it's for: the one picked, which must be one of theirs; with only one, that one.
    const studios = await myStudios(userId);
    const picked = uuid(formData, "studio_id");
    const match = studios.find((s) => s.id === picked) ?? (studios.length === 1 ? studios[0] : undefined);
    if (!match) redirect(`/projects/${id}?ready=pick#ready-to-fire`);
    studio = match.id;
  }
  await supabase.from("projects")
    .update({ ready_to_fire_at: on ? new Date().toISOString() : null, ready_to_fire_studio: studio })
    .eq("id", id).eq("status", "in_progress");
  revalidatePath(`/projects/${id}`);
  revalidatePath("/projects");
  redirect(`/projects/${id}${on ? "?ready=1" : ""}`);
}

export async function reopenProject(formData: FormData): Promise<void> {
  const id = uuid(formData, "project_id");
  if (!id) redirect("/projects");
  const { supabase } = await requireMember(`/projects/${id}`);
  await supabase.from("projects").update({ status: "in_progress", completed_at: null }).eq("id", id);
  revalidatePath(`/projects/${id}`);
  revalidatePath("/");
  redirect(`/projects/${id}`);
}

// ---------------------------------------------------------------------------
// Steps
// ---------------------------------------------------------------------------

type StepFields = Record<string, unknown>;

function glazeFields(formData: FormData): StepFields | string {
  const glaze_id = uuid(formData, "glaze_id");
  if (!glaze_id) return "Choose the glaze you used.";
  const amountRaw = String(formData.get("amount") ?? "").trim();
  const amount = amountRaw ? Number(amountRaw) : null;
  if (amount !== null && !(amount > 0 && amount < 1000)) return "The amount should be a number, like 2 or 3.5.";
  return {
    glaze_id,
    method: pick(formData, "method", METHODS),
    amount,
    amount_unit: amount === null ? null : pick(formData, "amount_unit", AMOUNT_UNITS) ?? "coats",
    where_applied: pickMany(formData, "where_applied", WHERE_APPLIED),
    techniques: pickMany(formData, "techniques", TECHNIQUES),
  };
}

function firingFields(formData: FormData): { firing: FiringRow; step: StepFields } | string {
  const firing = parseFiring(formData);
  if (typeof firing === "string") return firing;
  const isGlaze = firing.firing_type === "glaze";
  return {
    firing,
    step: {
      kiln_position: text(formData, "kiln_position", 80) || null,
      outcome_tags: isGlaze ? pickMany(formData, "outcome_tags", OUTCOMES) : [],
      result_colours: isGlaze ? pickMany(formData, "result_colours", RESULT_COLOURS) : [],
      result_finishes: isGlaze ? pickMany(formData, "result_finishes", RESULT_FINISHES) : [],
    },
  };
}

async function deleteUnusedFirings(supabase: Supabase, ids: (string | null)[]) {
  for (const id of new Set(ids.filter((x): x is string => !!x))) {
    const { count } = await supabase.from("project_steps").select("id", { count: "exact", head: true }).eq("firing_id", id);
    if (!count) await supabase.from("firings").delete().eq("id", id);
  }
}

/** Marks the project as recently active, so it rises in the gallery. */
async function touch(supabase: Supabase, projectId: string) {
  await supabase.from("projects").update({ updated_at: new Date().toISOString() }).eq("id", projectId);
}

/** Adds a step (no step_id) or saves changes to one (step_id). Kind: glaze, firing or note. */
export async function saveStep(_prev: FormState, formData: FormData): Promise<FormState> {
  const projectId = uuid(formData, "project_id");
  const stepId = uuid(formData, "step_id");
  const kind = pick(formData, "kind", ["start", "glaze", "firing", "note"] as const);
  if (!projectId || !kind) return { error: "Something went wrong. Please reload and try again." };
  const back = `/projects/${projectId}`;
  const { supabase, userId } = await requireMember(back);
  const fields = echo(formData);
  if (formData.get("uploading")) return { error: "Wait for your photos to finish uploading.", fields };

  const { data: project } = await supabase.from("projects").select("id, clay_body_id").eq("id", projectId).eq("owner_id", userId).maybeSingle();
  if (!project) return { error: "Only the person who started this project can add to it." };

  const base: StepFields = { happened_on: date(formData), notes: text(formData, "notes", 2000) || null };
  let firing: FiringRow | null = null;
  if (kind === "glaze") {
    const g = glazeFields(formData);
    if (typeof g === "string") return { error: g, fields };
    Object.assign(base, g);
  } else if (kind === "firing") {
    const f = firingFields(formData);
    if (typeof f === "string") return { error: f, fields };
    firing = f.firing;
    Object.assign(base, f.step);
  } else if (kind === "note" && !base.notes && !photoPaths(formData, userId).length) {
    return { error: "Add a note or a photo.", fields };
  }

  let id = stepId;
  if (stepId) {
    const { data: existing } = await supabase
      .from("project_steps")
      .select("id, kind, firing_id")
      .eq("id", stepId)
      .eq("project_id", projectId)
      .maybeSingle();
    if (!existing || existing.kind !== kind) return { error: "That step no longer exists." };
    if (firing && existing.firing_id) {
      const { error } = await supabase.from("firings").update(firing).eq("id", existing.firing_id);
      if (error) return { error: "Couldn't save the firing. Please try again.", fields };
    }
    const { error } = await supabase.from("project_steps").update(base).eq("id", stepId);
    if (error) return { error: "Couldn't save. Please try again.", fields };

    const remove = formData.getAll("remove_photo").map(String).filter((x) => UUID.test(x));
    if (remove.length) {
      const { data: gone } = await supabase
        .from("step_photos")
        .delete()
        .eq("step_id", stepId)
        .in("id", remove)
        .select("path");
      await removeFiles(supabase, (gone ?? []).map((g) => g.path));
    }
  } else {
    if (firing) {
      const { data: f, error } = await supabase.from("firings").insert({ ...firing, created_by: userId }).select("id").single();
      if (error || !f) return { error: "Couldn't save the firing. Please try again.", fields };
      base.firing_id = f.id;
    }
    const { data: step, error } = await supabase
      .from("project_steps")
      .insert({ ...base, project_id: projectId, kind })
      .select("id")
      .single();
    if (error || !step) {
      if (base.firing_id) await supabase.from("firings").delete().eq("id", base.firing_id as string);
      return { error: "Couldn't save. Please try again.", fields };
    }
    id = step.id;
  }

  const { count } = await supabase.from("step_photos").select("id", { count: "exact", head: true }).eq("step_id", id!);
  const paths = photoPaths(formData, userId).slice(0, Math.max(0, MAX_PHOTOS_PER_STEP - (count ?? 0)));
  const photoError = await addPhotos(supabase, userId, projectId, id!, paths, count ?? 0);
  if (photoError) return { error: "Saved, but the photos couldn't be attached. Please try adding them again." };

  // The first potter to fire on a clay with no colour in the catalog sets it.
  const clayColours = pickMany(formData, "clay_body_colours", CLAY_COLOURS);
  if (firing?.firing_type === "glaze" && clayColours.length && project.clay_body_id) {
    await supabase.rpc("set_missing_clay_colours", { p_clay: project.clay_body_id, p_colours: clayColours });
  }

  await touch(supabase, projectId);
  revalidatePath(back);
  revalidatePath("/");
  redirect(`${back}#step-${id}`);
}

export async function deleteStep(formData: FormData): Promise<void> {
  const projectId = uuid(formData, "project_id");
  const stepId = uuid(formData, "step_id");
  if (!projectId || !stepId) redirect("/projects");
  const { supabase } = await requireMember(`/projects/${projectId}`);

  const { data: photos } = await supabase.from("step_photos").select("path").eq("step_id", stepId);
  const { data: gone } = await supabase
    .from("project_steps")
    .delete()
    .eq("id", stepId)
    .eq("project_id", projectId)
    .neq("kind", "start")
    .select("firing_id");
  if (gone?.length) {
    await removeFiles(supabase, (photos ?? []).map((p) => p.path));
    await deleteUnusedFirings(supabase, gone.map((g) => g.firing_id));
    await touch(supabase, projectId);
  }
  revalidatePath(`/projects/${projectId}`);
  redirect(`/projects/${projectId}`);
}
