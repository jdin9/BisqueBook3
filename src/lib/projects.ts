import "server-only";
import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { Person } from "@/lib/collections";
import type { StepKind } from "@/lib/project-options";
import { shortLabel } from "@/lib/catalog";

const UUID = /^[0-9a-f-]{36}$/i;
const PERSON = "id, username, display_name, avatar_url";

export type CatalogRef = {
  id: string;
  name: string;
  code: string | null;
  line: string | null;
  kind: string;
  retired: boolean;
  /** "pending" = added by a member and not yet checked (Unverified). */
  status: string;
  brand: string;
};

export type Photo = { id: string; url: string; path: string; position: number };

export type Firing = {
  id: string;
  firing_type: "bisque" | "glaze";
  cone: string | null;
  temperature: number | null;
  temperature_unit: "fahrenheit" | "celsius" | null;
  atmosphere: string | null;
  kiln_type: string | null;
  schedule_notes: string | null;
};

export type Step = {
  id: string;
  kind: StepKind;
  happened_on: string;
  notes: string | null;
  glaze: CatalogRef | null;
  method: string | null;
  amount: number | null;
  amount_unit: string | null;
  where_applied: string[];
  techniques: string[];
  firing: Firing | null;
  kiln_position: string | null;
  outcome_tags: string[];
  photos: Photo[];
};

export type Project = {
  id: string;
  title: string;
  status: "in_progress" | "complete";
  visibility: "public" | "private";
  hero_photo_id: string | null;
  completed_at: string | null;
  created_at: string;
  owner: Person;
  clay: CatalogRef | null;
  steps: Step[];
};

export type ProjectSummary = {
  id: string;
  title: string;
  status: "in_progress" | "complete";
  completed_at: string | null;
  created_at: string;
  photo: string | null;
  owner: Person;
};

type RawRef = Omit<CatalogRef, "brand"> & { brands: { name: string } | null };
const REF = "id, name, code, line, kind, retired, status, brands(name)";

function toRef(r: RawRef | null): CatalogRef | null {
  if (!r) return null;
  const { brands, ...rest } = r;
  return { ...rest, brand: brands?.name ?? "" };
}

/** Step order: by the date it happened, then by when it was logged. */
function byTimeline(a: { happened_on: string; created_at: string }, b: { happened_on: string; created_at: string }) {
  return a.happened_on.localeCompare(b.happened_on) || a.created_at.localeCompare(b.created_at);
}

export async function getProject(id: string): Promise<Project | null> {
  if (!isSupabaseConfigured || !UUID.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("projects")
    .select(`id, title, status, visibility, hero_photo_id, completed_at, created_at,
      owner:profiles!projects_owner_id_fkey(${PERSON}),
      clay:clay_bodies(${REF}),
      steps:project_steps(id, kind, happened_on, notes, created_at, method, amount, amount_unit, where_applied,
        techniques, kiln_position, outcome_tags,
        glaze:glazes(${REF}),
        firing:firings(id, firing_type, cone, temperature, temperature_unit, atmosphere, kiln_type, schedule_notes),
        photos:step_photos(id, url, path, position))`)
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;

  type RawStep = Omit<Step, "glaze" | "photos"> & { created_at: string; glaze: RawRef | null; photos: Photo[] };
  const row = data as unknown as Omit<Project, "clay" | "steps"> & { clay: RawRef | null; steps: RawStep[] };
  return {
    ...row,
    clay: toRef(row.clay),
    steps: row.steps.sort(byTimeline).map((raw) => {
      const s: Omit<RawStep, "created_at"> & { created_at?: string } = { ...raw };
      delete s.created_at;
      return {
      ...s,
      amount: s.amount === null ? null : Number(s.amount),
      glaze: toRef(s.glaze),
      photos: [...s.photos].sort((a, b) => a.position - b.position),
      };
    }),
  };
}

/** Every photo in a project, in timeline order. */
export function allPhotos(p: Project): (Photo & { step: Step })[] {
  return p.steps.flatMap((step) => step.photos.map((ph) => ({ ...ph, step })));
}

export type FiringResult = {
  step: Step;
  /** 1 for the first glaze firing, 2 for the first reglaze firing, and so on. */
  number: number;
  /** Every glaze layer on the piece at this firing, in the order applied. */
  layers: Step[];
  /** Layers added since the previous glaze firing (all of them for the first). */
  added: Step[];
};

/**
 * Glaze firings and what was on the piece for each. A reglaze stacks on the
 * earlier layers, so each firing is its own result: Blue Rutile + Iron Lustre,
 * then Blue Rutile + Iron Lustre + Sangria.
 */
export function firingResults(p: Project): FiringResult[] {
  const results: FiringResult[] = [];
  const layers: Step[] = [];
  let added: Step[] = [];
  for (const step of p.steps) {
    if (step.kind === "glaze" && step.glaze) {
      layers.push(step);
      added.push(step);
    } else if (step.kind === "firing" && step.firing?.firing_type === "glaze") {
      results.push({ step, number: results.length + 1, layers: [...layers], added });
      added = [];
    }
  }
  return results;
}

/** The hero photo: the chosen one, else the last photo from a firing, else the last photo. */
export function heroPhoto(p: Project): Photo | null {
  const photos = allPhotos(p);
  return (
    photos.find((ph) => ph.id === p.hero_photo_id) ??
    photos.filter((ph) => ph.step.kind === "firing").at(-1) ??
    photos.at(-1) ??
    null
  );
}

const SUMMARY = `id, title, status, completed_at, created_at,
  owner:profiles!projects_owner_id_fkey(${PERSON}),
  hero:step_photos!projects_hero_photo_fkey(url),
  photos:step_photos!step_photos_project_id_fkey(url, created_at)`;

type RawSummary = Omit<ProjectSummary, "photo"> & { hero: { url: string } | null; photos: { url: string }[] };

function toSummary(r: RawSummary): ProjectSummary {
  const { hero, photos, ...rest } = r;
  return { ...rest, photo: hero?.url ?? photos[0]?.url ?? null };
}

/** A member's own projects, newest first (in progress and complete). */
export async function projectsOwnedBy(userId: string): Promise<ProjectSummary[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("projects")
    .select(SUMMARY)
    .eq("owner_id", userId)
    .order("updated_at", { ascending: false })
    .order("created_at", { referencedTable: "photos", ascending: false })
    .limit(1, { referencedTable: "photos" });
  return ((data ?? []) as unknown as RawSummary[]).map(toSummary);
}

/** Public projects (work in progress and complete), most recently active first; optionally one member's. */
export async function publicProjects({ ownerId, limit = 24 }: { ownerId?: string; limit?: number } = {}) {
  if (!isSupabaseConfigured) return [];
  const supabase = await createClient();
  let query = supabase
    .from("projects")
    .select(SUMMARY)
    .eq("visibility", "public")
    .order("updated_at", { ascending: false })
    .order("created_at", { referencedTable: "photos", ascending: false })
    .limit(1, { referencedTable: "photos" })
    .limit(limit);
  if (ownerId) query = query.eq("owner_id", ownerId);
  const { data } = await query;
  return ((data ?? []) as unknown as RawSummary[]).map(toSummary);
}

/** Glazes or clay bodies the member can pick quickly: ones in their collections and ones they've used. */
export async function quickPicks(userId: string, type: "glazes" | "clays"): Promise<CatalogRef[]> {
  const supabase = await createClient();
  const link = type === "glazes" ? "collection_glazes" : "collection_clays";
  const column = type === "glazes" ? "glaze_id" : "clay_body_id";
  const table = type === "glazes" ? "glazes" : "clay_bodies";

  const { data: memberships } = await supabase.from("collection_members").select("collection_id").eq("user_id", userId);
  const collectionIds = (memberships ?? []).map((m) => m.collection_id);

  const used =
    type === "glazes"
      ? await supabase
          .from("project_steps")
          .select("glaze_id, projects!inner(owner_id)")
          .eq("projects.owner_id", userId)
          .not("glaze_id", "is", null)
          .order("created_at", { ascending: false })
          .limit(200)
      : await supabase
          .from("projects")
          .select("clay_body_id")
          .eq("owner_id", userId)
          .not("clay_body_id", "is", null)
          .order("created_at", { ascending: false })
          .limit(100);
  const usedIds = ((used.data ?? []) as Record<string, string>[]).map((r) => r[column]);

  const shelfIds: string[] = [];
  for (let from = 0; collectionIds.length && from < 5000; from += 1000) {
    const { data } = await supabase
      .from(link)
      .select(column)
      .in("collection_id", collectionIds)
      .eq("retired", false)
      .range(from, from + 999);
    const rows = (data ?? []) as unknown as Record<string, string>[];
    shelfIds.push(...rows.map((r) => r[column]));
    if (rows.length < 1000) break;
  }

  const ids = [...new Set([...usedIds, ...shelfIds])];
  if (!ids.length) return [];
  const items: CatalogRef[] = [];
  for (let i = 0; i < ids.length; i += 300) {
    const { data } = await supabase.from(table).select(REF).in("id", ids.slice(i, i + 300));
    items.push(...((data ?? []) as unknown as RawRef[]).map((r) => toRef(r)!));
  }
  const usedRank = new Map(usedIds.map((id, i) => [id, i]));
  return items.sort(
    (a, b) =>
      (usedRank.get(a.id) ?? 1e9) - (usedRank.get(b.id) ?? 1e9) ||
      a.brand.localeCompare(b.brand) ||
      (a.code ?? "").localeCompare(b.code ?? "", undefined, { numeric: true }) ||
      a.name.localeCompare(b.name),
  );
}

/** Glaze layers as one line; repeated coats of the same glaze in a row read "×2". */
export function glazeList(refs: Pick<CatalogRef, "id" | "brand" | "code" | "name" | "line">[]) {
  const groups: { ref: (typeof refs)[number]; n: number }[] = [];
  for (const r of refs) {
    const last = groups.at(-1);
    if (last && last.ref.id === r.id) last.n++;
    else groups.push({ ref: r, n: 1 });
  }
  return groups.map((g) => refLabel(g.ref) + (g.n > 1 ? ` ×${g.n}` : "")).join(" + ");
}

export type ResultCard = {
  stepId: string;
  photo: string;
  glazes: CatalogRef[];
  reglaze: boolean;
  project: { id: string; title: string; status: "in_progress" | "complete" };
  owner: Person;
};

/**
 * The gallery: one card per glaze firing with a photo, newest first. A reglazed
 * piece shows once per firing, each with the glazes on it at the time.
 */
export async function recentResults(limit = 8): Promise<ResultCard[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("project_steps")
    .select(`id, happened_on, created_at,
      firing:firings!project_steps_firing_id_fkey!inner(firing_type),
      photos:step_photos!inner(url, position),
      project:projects!project_steps_project_id_fkey!inner(id, title, status, visibility,
        owner:profiles!projects_owner_id_fkey(${PERSON}))`)
    .eq("kind", "firing")
    .eq("firing.firing_type", "glaze")
    .eq("project.visibility", "public")
    .order("happened_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  type Row = {
    id: string;
    photos: { url: string; position: number }[];
    project: ResultCard["project"] & { owner: Person };
  };
  const rows = (data ?? []) as unknown as Row[];
  if (!rows.length) return [];

  const { data: results } = await supabase
    .from("firing_results")
    .select("step_id, glaze_ids, glaze_firing_number")
    .in("step_id", rows.map((r) => r.id));
  const byStep = new Map((results ?? []).map((r) => [r.step_id as string, r as { glaze_ids: string[]; glaze_firing_number: number }]));
  const ids = [...new Set((results ?? []).flatMap((r) => r.glaze_ids as string[]))];
  const { data: glazes } = ids.length ? await supabase.from("glazes").select(REF).in("id", ids) : { data: [] };
  const glazeById = new Map(((glazes ?? []) as unknown as RawRef[]).map((g) => [g.id, toRef(g)!]));

  return rows.map((r) => {
    const res = byStep.get(r.id);
    const { owner, ...project } = r.project;
    return {
      stepId: r.id,
      photo: [...r.photos].sort((a, b) => a.position - b.position)[0].url,
      glazes: (res?.glaze_ids ?? []).flatMap((id) => glazeById.get(id) ?? []),
      reglaze: (res?.glaze_firing_number ?? 1) > 1,
      project: { id: project.id, title: project.title, status: project.status },
      owner,
    };
  });
}

export function refLabel(r: Pick<CatalogRef, "brand" | "code" | "name"> & { line?: string | null }) {
  return shortLabel(r);
}

/** For owner-only pages: the signed-in member and their project, or a redirect / 404. */
export async function requireOwnProject(id: string, next: string) {
  const viewer = await getCurrentProfile();
  if (!viewer) redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  const project = await getProject(id);
  if (!project || project.owner.id !== viewer.id) notFound();
  return { viewer, project };
}

export function toPickerItem(r: CatalogRef | null) {
  return r ? { id: r.id, name: r.name, code: r.code, line: r.line, kind: r.kind, brand: r.brand, status: r.status } : null;
}
