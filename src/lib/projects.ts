import "server-only";
import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { Person } from "@/lib/collections";
import type { StepKind } from "@/lib/project-options";
import type { Filters } from "@/lib/catalogue-filters";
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

export type Photo = { id: string; url: string; path: string; position: number; created_at: string };

export type Firing = {
  id: string;
  firing_type: "bisque" | "glaze";
  cone: string | null;
  temperature: number | null;
  temperature_unit: "fahrenheit" | "celsius" | null;
  atmosphere: string | null;
  kiln_type: string | null;
  schedule_notes: string | null;
  /** Set when a studio fired it as part of a kiln load. */
  kiln_load_id?: string | null;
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
  result_colours: string[];
  result_finishes: string[];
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
  /** Marked ready to fire by its potter (cleared once it's fired). */
  ready_to_fire_at: string | null;
  /** The studio it's ready for (null: marked before studios were picked, or the only one). */
  ready_to_fire_studio: string | null;
  /** Tagged 18+ (not shown to under-18s), and by whom; hidden while reports are reviewed. */
  mature: boolean;
  mature_source: "owner" | "reports" | "admin" | null;
  hidden_at: string | null;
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
  const { data, error } = await supabase
    .from("projects")
    .select(`id, title, status, visibility, hero_photo_id, completed_at, created_at, ready_to_fire_at, ready_to_fire_studio, mature, mature_source, hidden_at,
      owner:profiles!projects_owner_id_fkey(${PERSON}),
      clay:clay_bodies(${REF}),
      steps:project_steps(id, kind, happened_on, notes, created_at, method, amount, amount_unit, where_applied,
        techniques, kiln_position, outcome_tags, result_colours, result_finishes,
        glaze:glazes(${REF}),
        firing:firings(id, firing_type, cone, temperature, temperature_unit, atmosphere, kiln_type, schedule_notes, kiln_load_id),
        photos:step_photos(id, url, path, position, created_at))`)
    .eq("id", id)
    .maybeSingle();
  // A failed query (e.g. a database update not run yet) would otherwise look like "not found".
  if (error) console.error("getProject failed", id, error.message);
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

/** The main photo: the one the potter picked, else the last one added. */
export function heroPhoto(p: Project): (Photo & { step: Step }) | null {
  const picked = p.hero_photo_id ? allPhotos(p).find((ph) => ph.id === p.hero_photo_id) : undefined;
  if (picked) return picked;
  return allPhotos(p).reduce<(Photo & { step: Step }) | null>((last, ph) => (!last || ph.created_at >= last.created_at ? ph : last), null);
}

const SUMMARY = `id, title, status, completed_at, created_at,
  owner:profiles!projects_owner_id_fkey(${PERSON}),
  hero:step_photos!projects_hero_photo_fkey(url),
  photos:step_photos!step_photos_project_id_fkey(url, created_at)`;

type RawSummary = Omit<ProjectSummary, "photo"> & { hero: { url: string } | null; photos: { url: string }[] };

/** A project's main photo: the one picked, else its last photo added (the query keeps only that one). */
function toSummary(r: RawSummary): ProjectSummary {
  const { photos, hero, ...rest } = r;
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
  photo: string | null;
  glazes: CatalogRef[];
  reglaze: boolean;
  /** Where the piece was at: fired, or not glaze fired yet (glazed, bisqued, greenware). */
  stage: Stage;
  project: { id: string; title: string; status: "in_progress" | "complete" };
  owner: Person;
};

export type Stage = "fired" | "glazed" | "bisqued" | "greenware";

type ResultRow = {
  step_id: string;
  project_id: string;
  owner_id: string;
  title: string;
  project_status: "in_progress" | "complete";
  glaze_firing_number: number;
  glaze_ids: string[];
  photo_url: string | null;
  stage: Stage;
};

const RESULT_COLUMNS = "step_id, project_id, owner_id, title, project_status, glaze_firing_number, glaze_ids, photo_url, stage";

/**
 * Glaze firing results with a photo, newest first: the gallery and the
 * catalogue. A reglazed piece shows once per firing, each with the glazes on
 * it at the time. Pieces not glaze fired yet show once, with their newest photo.
 */
export async function catalogueResults(
  filters: Filters = {},
  { limit = 24, offset = 0 }: { limit?: number; offset?: number } = {},
): Promise<ResultCard[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("catalogue", { p: filters, p_limit: limit, p_offset: offset });
  if (error) console.error("catalogue", error.message);
  return hydrateResults(supabase, (data ?? []) as ResultRow[]);
}

/** Results by step id, in the order given (saved folders). Private or deleted ones drop out. */
export async function resultsByStep(stepIds: string[]): Promise<ResultCard[]> {
  const ids = stepIds.filter((id) => UUID.test(id));
  if (!ids.length || !isSupabaseConfigured) return [];
  const supabase = await createClient();
  const { data } = await supabase.from("catalogue_items").select(RESULT_COLUMNS).in("step_id", ids);
  const byId = new Map(((data ?? []) as ResultRow[]).map((r) => [r.step_id, r]));
  const missing = ids.filter((id) => !byId.has(id));
  if (missing.length) for (const r of await earlierSteps(supabase, missing)) byId.set(r.step_id, r);
  return hydrateResults(supabase, ids.flatMap((id) => byId.get(id) ?? []));
}

/**
 * Saved steps that are no longer a piece's newest photo before firing (it has
 * since been fired, or has a newer photo): still shown, as they were then.
 */
async function earlierSteps(supabase: Awaited<ReturnType<typeof createClient>>, ids: string[]): Promise<ResultRow[]> {
  const { data: steps } = await supabase
    .from("project_steps")
    .select("id, project_id, happened_on, created_at, projects(owner_id, title, status), step_photos(url, position, created_at)")
    .in("id", ids);
  type Raw = {
    id: string; project_id: string; happened_on: string; created_at: string;
    projects: { owner_id: string; title: string; status: "in_progress" | "complete" } | null;
    step_photos: { url: string; position: number; created_at: string }[];
  };
  const rows = ((steps ?? []) as unknown as Raw[]).filter((s) => s.projects && s.step_photos.length);
  if (!rows.length) return [];
  const { data: layers } = await supabase
    .from("project_steps")
    .select("project_id, kind, glaze_id, happened_on, created_at, firings(firing_type)")
    .in("project_id", [...new Set(rows.map((s) => s.project_id))])
    .in("kind", ["glaze", "firing"])
    .order("happened_on").order("created_at");
  type Layer = { project_id: string; kind: string; glaze_id: string | null; happened_on: string; created_at: string; firings: { firing_type: string } | null };
  const all = (layers ?? []) as unknown as Layer[];
  return rows.map((s) => {
    const before = all.filter((l) => l.project_id === s.project_id
      && (l.happened_on < s.happened_on || (l.happened_on === s.happened_on && l.created_at <= s.created_at)));
    const glazeIds = before.flatMap((l) => (l.kind === "glaze" && l.glaze_id ? [l.glaze_id] : []));
    const glazeFirings = before.filter((l) => l.kind === "firing" && l.firings?.firing_type === "glaze").length;
    const bisqued = before.some((l) => l.kind === "firing" && l.firings?.firing_type === "bisque");
    const photo = [...s.step_photos].sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at))[0];
    const stage: Stage = glazeFirings ? "fired" : glazeIds.length ? "glazed" : bisqued ? "bisqued" : "greenware";
    return {
      step_id: s.id, project_id: s.project_id, owner_id: s.projects!.owner_id, title: s.projects!.title,
      project_status: s.projects!.status, glaze_firing_number: glazeFirings, glaze_ids: glazeIds,
      photo_url: photo.url, stage,
    };
  });
}

async function hydrateResults(supabase: Awaited<ReturnType<typeof createClient>>, rows: ResultRow[]): Promise<ResultCard[]> {
  if (!rows.length) return [];
  const glazeIds = [...new Set(rows.flatMap((r) => r.glaze_ids))];
  const ownerIds = [...new Set(rows.map((r) => r.owner_id))];
  const [{ data: glazes }, { data: owners }] = await Promise.all([
    glazeIds.length ? supabase.from("glazes").select(REF).in("id", glazeIds) : Promise.resolve({ data: [] }),
    supabase.from("profiles").select(PERSON).in("id", ownerIds),
  ]);
  const glazeById = new Map(((glazes ?? []) as unknown as RawRef[]).map((g) => [g.id, toRef(g)!]));
  const ownerById = new Map(((owners ?? []) as unknown as Person[]).map((o) => [o.id, o]));

  return rows.flatMap((r) => {
    const owner = ownerById.get(r.owner_id);
    if (!owner) return [];
    return [{
      stepId: r.step_id,
      photo: r.photo_url,
      glazes: r.glaze_ids.flatMap((id) => glazeById.get(id) ?? []),
      reglaze: r.stage === "fired" && r.glaze_firing_number > 1,
      stage: r.stage ?? "fired",
      project: { id: r.project_id, title: r.title, status: r.project_status },
      owner,
    }];
  });
}

/** The newest results, for the home page. */
export function recentResults(limit = 8) {
  return catalogueResults({}, { limit });
}

/** Catalog items by id, for labelling filters. */
export async function catalogRefs(type: "glazes" | "clays", ids: string[]): Promise<CatalogRef[]> {
  const valid = ids.filter((id) => UUID.test(id));
  if (!valid.length) return [];
  const supabase = await createClient();
  const { data } = await supabase.from(type === "glazes" ? "glazes" : "clay_bodies").select(REF).in("id", valid);
  const byId = new Map(((data ?? []) as unknown as RawRef[]).map((r) => [r.id, toRef(r)!]));
  return valid.flatMap((id) => byId.get(id) ?? []);
}

/** Glaze ids in the collections a member has joined (what they "have"). */
export async function myGlazeCount(userId: string): Promise<number> {
  const supabase = await createClient();
  const { data: memberships } = await supabase.from("collection_members").select("collection_id").eq("user_id", userId);
  const ids = (memberships ?? []).map((m) => m.collection_id);
  if (!ids.length) return 0;
  const { count } = await supabase
    .from("collection_glazes")
    .select("glaze_id", { count: "exact", head: true })
    .in("collection_id", ids)
    .eq("retired", false);
  return count ?? 0;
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

/** The project's clay, when the catalog has no colour for it yet (the potter is asked when they fire). */
export async function clayWithoutColour(project: Pick<Project, "clay">): Promise<{ label: string } | null> {
  if (!project.clay) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("clay_bodies").select("colours").eq("id", project.clay.id).maybeSingle();
  return data && data.colours.length === 0 ? { label: refLabel(project.clay) } : null;
}

export type ShareCard = {
  id: string;
  title: string;
  photo: string | null;
  /** Glazes in layer order (a glaze layered twice shows twice). */
  glazes: CatalogRef[];
  owner: Person;
};

/** Pieces by id, in the order given, with their main photo and glaze layers (Admin → Socials). */
export async function shareCards(ids: string[]): Promise<ShareCard[]> {
  const ok = ids.filter((id) => UUID.test(id));
  if (!ok.length || !isSupabaseConfigured) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("projects")
    .select(`id, title,
      owner:profiles!projects_owner_id_fkey(${PERSON}),
      hero:step_photos!projects_hero_photo_fkey(url),
      photos:step_photos!step_photos_project_id_fkey(url, created_at),
      steps:project_steps(kind, happened_on, created_at, glaze:glazes(${REF}))`)
    .in("id", ok)
    .order("created_at", { referencedTable: "photos", ascending: false })
    .limit(1, { referencedTable: "photos" });
  type Raw = {
    id: string; title: string; owner: Person; hero: { url: string } | null; photos: { url: string }[];
    steps: { kind: string; happened_on: string; created_at: string; glaze: RawRef | null }[];
  };
  const byId = new Map(((data ?? []) as unknown as Raw[]).map((r) => [r.id, r]));
  return ok.flatMap((id) => {
    const r = byId.get(id);
    if (!r) return [];
    const layers = r.steps
      .filter((s) => s.kind === "glaze" && s.glaze)
      .sort((a, b) => a.happened_on.localeCompare(b.happened_on) || a.created_at.localeCompare(b.created_at));
    return [{
      id: r.id,
      title: r.title,
      photo: r.hero?.url ?? r.photos[0]?.url ?? null,
      glazes: layers.map((s) => toRef(s.glaze)!),
      owner: r.owner,
    }];
  });
}

/** The caption to go with a shared picture of a piece: glazes and layers, who made it, the link. */
export function shareCaption(p: { id: string; title: string; glazes: CatalogRef[]; username: string }, origin: string) {
  const n = p.glazes.length;
  return [
    n ? `${glazeList(p.glazes)} (${n} ${n === 1 ? "layer" : "layers"})` : p.title,
    `By @${p.username} on The Mudroom by 4 Pottery`,
    `${origin}/projects/${p.id}`,
  ].join("\n");
}
