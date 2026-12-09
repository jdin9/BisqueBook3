import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Person } from "@/lib/collections";
import type { FiringPreset } from "@/lib/collections";
import { PHOTO_BUCKET } from "@/lib/project-options";

export type ProblemPhoto = { id: string; url: string };

/** Problem photos are storage paths; the id is the path. */
function problemPhotos(supabase: Awaited<ReturnType<typeof createClient>>, paths: string[] | null): ProblemPhoto[] {
  return (paths ?? []).map((p) => ({ id: p, url: supabase.storage.from(PHOTO_BUCKET).getPublicUrl(p).data.publicUrl }));
}

const PERSON = "id, username, display_name, avatar_url";

// ---------------------------------------------------------------------------
// People and invites
// ---------------------------------------------------------------------------

export type StudioPerson = Person & { role: "owner" | "manager" | "member"; joined_at: string };

/** Everyone in a studio: the owner, then managers, then members by name. */
export async function studioPeople(collectionId: string, ownerId: string, managerIds: string[]): Promise<StudioPerson[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("collection_members")
    .select(`joined_at, p:profiles!collection_members_user_id_fkey(${PERSON})`)
    .eq("collection_id", collectionId)
    .limit(2000);
  const rank = { owner: 0, manager: 1, member: 2 };
  return ((data ?? []) as unknown as { joined_at: string; p: Person | null }[])
    .flatMap(({ joined_at, p }) => {
      if (!p) return [];
      const role: StudioPerson["role"] = p.id === ownerId ? "owner" : managerIds.includes(p.id) ? "manager" : "member";
      return [{ ...p, role, joined_at }];
    })
    .sort((a, b) => rank[a.role] - rank[b.role] || (a.display_name ?? a.username).localeCompare(b.display_name ?? b.username));
}

/** The invite or share code: a studio's for its owner and managers; an open collection's for anyone. Null if none yet. */
export async function studioInvite(collectionId: string): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("studio_invites").select("code").eq("collection_id", collectionId).maybeSingle();
  return data?.code ?? null;
}

export type InvitePreview = { id: string; name: string; description: string | null; owner_name: string; members: number; is_studio: boolean };

export async function studioByCode(code: string): Promise<InvitePreview | null> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("studio_by_code", { p_code: code });
  return ((data ?? []) as InvitePreview[])[0] ?? null;
}

/** "ABCD EFGH" reads better on a poster. */
export function formatCode(code: string) {
  return `${code.slice(0, 4)} ${code.slice(4)}`;
}

// ---------------------------------------------------------------------------
// Kiln loads
// ---------------------------------------------------------------------------

export type KilnLoad = Omit<FiringPreset, "collection_id"> & {
  collection_id: string;
  preset_id: string | null;
  kiln_id: string | null;
  /** How full the kiln was, in percent (for pieces that aren't on the site). */
  fullness: number | null;
  status: "loading" | "fired";
  fired_on: string | null;
  created_at: string;
  /** Left out of the kiln stats: ended early (still counts for the elements) or not a real firing. */
  stats_excluded: StatsExcluded | null;
  pieces: number;
};

export type StatsExcluded = "ended_early" | "not_real";
export const STATS_EXCLUDED: Record<StatsExcluded, string> = {
  ended_early: "Ended early",
  not_real: "Not a real firing",
};

const LOAD = "id, collection_id, preset_id, kiln_id, fullness, name, firing_type, cone, temperature, temperature_unit, atmosphere, kiln_type, schedule_notes, status, fired_on, created_at, stats_excluded";

/** A studio's kiln loads: those being loaded first, then fired ones, newest first. */
export async function kilnLoads(collectionId: string): Promise<KilnLoad[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("kiln_loads")
    .select(`${LOAD}, kiln_load_items(count)`)
    .eq("collection_id", collectionId)
    .order("status")
    .order("created_at", { ascending: false })
    .limit(100);
  type Row = Omit<KilnLoad, "pieces"> & { kiln_load_items: { count: number }[] };
  return ((data ?? []) as unknown as Row[]).map(({ kiln_load_items, ...l }) => ({ ...l, pieces: kiln_load_items[0]?.count ?? 0 }));
}

export type LoadPiece = {
  id: string;
  title: string;
  status: "in_progress" | "complete";
  photo: string | null;
  owner: Person;
  stage: string;
  /** Whether it's ready for this kind of firing (greenware for bisque; fresh glaze for glaze). */
  ready: { bisque: boolean; glaze: boolean };
  /** When its potter marked it ready to fire (cleared once it's fired). */
  markedReady: string | null;
  /** Another load (still being loaded) it's already in. */
  inLoad?: { id: string; name: string };
  /** Problems found when unloading (pieces in a fired load). */
  problems?: string[];
  problem_note?: string | null;
  problem_photos?: ProblemPhoto[];
};

type RawStep = { kind: string; happened_on: string; created_at: string; firing: { firing_type: string } | null };
type RawPiece = {
  id: string;
  title: string;
  status: "in_progress" | "complete";
  ready_to_fire_at: string | null;
  ready_to_fire_studio: string | null;
  owner: Person;
  photos: { url: string }[];
  steps: RawStep[];
};

/** Where a piece is up to, from its timeline. */
function stageOf(steps: RawStep[]): Pick<LoadPiece, "stage" | "ready"> {
  const sorted = [...steps].sort((a, b) => a.happened_on.localeCompare(b.happened_on) || a.created_at.localeCompare(b.created_at));
  let last: string | null = null;
  let layersSince = 0;
  for (const s of sorted) {
    if (s.kind === "firing" && s.firing) {
      last = s.firing.firing_type;
      layersSince = 0;
    } else if (s.kind === "glaze") layersSince++;
  }
  if (!last) {
    return { stage: layersSince ? "Greenware, underglazed" : "Greenware", ready: { bisque: true, glaze: false } };
  }
  if (last === "bisque") {
    return layersSince
      ? { stage: "Glazed, ready for a glaze firing", ready: { bisque: false, glaze: true } }
      : { stage: "Bisqued, not glazed yet", ready: { bisque: false, glaze: false } };
  }
  return layersSince
    ? { stage: "Reglazed, ready for a glaze firing", ready: { bisque: false, glaze: true } }
    : { stage: "Glaze fired", ready: { bisque: false, glaze: false } };
}

const PIECE = `id, title, status, ready_to_fire_at, ready_to_fire_studio, owner:profiles!projects_owner_id_fkey(${PERSON}),
  photos:step_photos!step_photos_project_id_fkey(url, created_at),
  steps:project_steps(kind, happened_on, created_at, firing:firings(firing_type))`;

/** `studio`: only marks for this studio count (or marks with no studio, from before there was a choice). */
function toPieces(rows: RawPiece[], studio?: string): LoadPiece[] {
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    status: r.status,
    markedReady: !studio || !r.ready_to_fire_studio || r.ready_to_fire_studio === studio ? r.ready_to_fire_at : null,
    owner: r.owner,
    photo: r.photos[0]?.url ?? null,
    ...stageOf(r.steps),
  }));
}

export async function getKilnLoad(id: string): Promise<(KilnLoad & { items: LoadPiece[] }) | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data: load } = await supabase.from("kiln_loads").select(LOAD).eq("id", id).maybeSingle();
  if (!load) return null;
  const { data: items } = await supabase
    .from("kiln_load_items")
    .select("project_id, added_at, problems, problem_note, problem_photos")
    .eq("load_id", id)
    .order("added_at", { ascending: false });
  const ids = (items ?? []).map((i) => i.project_id);
  let pieces: LoadPiece[] = [];
  if (ids.length) {
    const { data } = await supabase
      .from("projects")
      .select(PIECE)
      .in("id", ids)
      .order("created_at", { referencedTable: "photos", ascending: false })
      .limit(1, { referencedTable: "photos" });
    const byId = new Map(toPieces((data ?? []) as unknown as RawPiece[]).map((p) => [p.id, p]));
    const extra = new Map((items ?? []).map((i) => [i.project_id, {
      problems: i.problems as string[], problem_note: i.problem_note as string | null, problem_photos: problemPhotos(supabase, i.problem_photos as string[]),
    }]));
    pieces = ids.flatMap((pid) => (byId.has(pid) ? [{ ...byId.get(pid)!, ...extra.get(pid) }] : []));
  }
  return { ...(load as Omit<KilnLoad, "pieces">), pieces: pieces.length, items: pieces };
}

/**
 * Pieces a manager can put in a load: projects by the studio's members, in
 * progress (or finished too, for a reglaze, with `finished`), minus those
 * already in this load. Ready ones first.
 */
export async function loadCandidates(
  load: Pick<KilnLoad, "id" | "collection_id" | "firing_type">,
  opts: { q?: string; potter?: string; finished?: boolean } = {},
): Promise<LoadPiece[]> {
  const supabase = await createClient();
  const { data: members } = await supabase.from("collection_members").select("user_id").eq("collection_id", load.collection_id).limit(2000);
  let ids = (members ?? []).map((m) => m.user_id);
  if (opts.potter) ids = ids.filter((x) => x === opts.potter);
  if (!ids.length) return [];

  let query = supabase
    .from("projects")
    .select(PIECE)
    .in("owner_id", ids)
    .order("updated_at", { ascending: false })
    .order("created_at", { referencedTable: "photos", ascending: false })
    .limit(1, { referencedTable: "photos" })
    .limit(300);
  if (!opts.finished) query = query.eq("status", "in_progress");
  const q = (opts.q ?? "").replace(/[%_\\,()]/g, " ").trim();
  if (q) query = query.ilike("title", `%${q}%`);

  const [{ data }, { data: taken }, { data: here }] = await Promise.all([
    query,
    supabase
      .from("kiln_load_items")
      .select("project_id, load:kiln_loads!inner(id, name, status, collection_id)")
      .eq("load.collection_id", load.collection_id)
      .eq("load.status", "loading")
      .limit(3000),
    supabase.from("kiln_load_items").select("project_id").eq("load_id", load.id).limit(500),
  ]);
  const already = new Set((here ?? []).map((h) => h.project_id));
  const inLoad = new Map(
    ((taken ?? []) as unknown as { project_id: string; load: { id: string; name: string } }[]).map((t) => [t.project_id, t.load]),
  );
  const kind = load.firing_type;
  return toPieces((data ?? []) as unknown as RawPiece[], load.collection_id)
    .filter((p) => !already.has(p.id))
    .map((p) => {
      const other = inLoad.get(p.id);
      return other ? { ...p, inLoad: { id: other.id, name: other.name } } : p;
    })
    // Marked ready by the potter first (longest waiting first), then ready by their timeline.
    .sort((a, b) =>
      Number(!!b.markedReady) - Number(!!a.markedReady) ||
      (a.markedReady && b.markedReady ? a.markedReady.localeCompare(b.markedReady) : 0) ||
      Number(b.ready[kind]) - Number(a.ready[kind]));
}

/** Kiln loads (still being loaded) a potter's piece is in, for the project page. */
export async function loadsForProject(projectId: string): Promise<{ id: string; name: string; studio: string; collection_id: string }[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("kiln_load_items")
    .select("load:kiln_loads!inner(id, name, status, collection_id, collections(name))")
    .eq("project_id", projectId)
    .eq("load.status", "loading");
  type Row = { load: { id: string; name: string; collection_id: string; collections: { name: string } | null } };
  return ((data ?? []) as unknown as Row[]).map(({ load }) => ({
    id: load.id,
    name: load.name,
    collection_id: load.collection_id,
    studio: load.collections?.name ?? "your studio",
  }));
}

/** Problems a studio reported for a potter's piece, for its project page. */
export async function problemsForProject(projectId: string): Promise<{ load: string; studio: string; fired_on: string | null; problems: string[]; note: string | null; photos: ProblemPhoto[] }[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("kiln_load_items")
    .select("problems, problem_note, problem_photos, load:kiln_loads!inner(name, fired_on, status, collections(name))")
    .eq("project_id", projectId)
    .eq("load.status", "fired");
  type Row = { problems: string[]; problem_note: string | null; problem_photos: string[]; load: { name: string; fired_on: string | null; collections: { name: string } | null } };
  return ((data ?? []) as unknown as Row[])
    .filter((r) => r.problems.length || r.problem_note || r.problem_photos.length)
    .map((r) => ({
      load: r.load.name, studio: r.load.collections?.name ?? "your studio", fired_on: r.load.fired_on,
      problems: r.problems, note: r.problem_note, photos: problemPhotos(supabase, r.problem_photos),
    }));
}

// ---------------------------------------------------------------------------
// The Firing page
// ---------------------------------------------------------------------------

export type FiringStudio = { id: string; name: string; manages: boolean; loading: KilnLoad[]; recent: KilnLoad[] };
export type PieceInKiln = { project_id: string; title: string; load: string; studio: string };

/** The studios someone belongs to (managers first, with their loads) and their own pieces waiting in a kiln. */
export async function firingOverview(userId: string): Promise<{ studios: FiringStudio[]; inKiln: PieceInKiln[] }> {
  const supabase = await createClient();
  const [{ data: owned }, { data: edits }, { data: joined }, { data: items }] = await Promise.all([
    supabase.from("collections").select("id, name").eq("owner_id", userId).eq("is_studio", true),
    supabase.from("collection_editors").select("collection_id").eq("user_id", userId),
    supabase.from("collection_members").select("collection_id").eq("user_id", userId),
    supabase
      .from("kiln_load_items")
      .select("project_id, project:projects!inner(title, owner_id), load:kiln_loads!inner(name, status, collections(name))")
      .eq("project.owner_id", userId)
      .eq("load.status", "loading")
      .limit(100),
  ]);
  const managed = new Set([...(owned ?? []).map((c) => c.id), ...(edits ?? []).map((e) => e.collection_id)]);
  const others = [...new Set([...(edits ?? []).map((e) => e.collection_id), ...(joined ?? []).map((m) => m.collection_id)])]
    .filter((id) => !(owned ?? []).some((c) => c.id === id));
  const { data: more } = others.length
    ? await supabase.from("collections").select("id, name").in("id", others).eq("is_studio", true)
    : { data: [] as { id: string; name: string }[] };
  const all = [...(owned ?? []), ...(more ?? [])];
  const studios = await Promise.all(all.map(async (c) => {
    const manages = managed.has(c.id);
    const loads = manages ? await kilnLoads(c.id) : [];
    return {
      id: c.id, name: c.name, manages,
      loading: loads.filter((l) => l.status === "loading"),
      recent: loads.filter((l) => l.status === "fired").slice(0, 3),
    };
  }));
  studios.sort((a, b) => Number(b.manages) - Number(a.manages) || a.name.localeCompare(b.name));
  type Row = { project_id: string; project: { title: string }; load: { name: string; collections: { name: string } | null } };
  const inKiln = ((items ?? []) as unknown as Row[]).map((r) => ({
    project_id: r.project_id, title: r.project.title, load: r.load.name, studio: r.load.collections?.name ?? "your studio",
  }));
  return { studios, inKiln };
}

/** The studios someone belongs to (or runs), by name: "ready to fire" is for one of them. */
export async function myStudios(userId: string): Promise<{ id: string; name: string }[]> {
  const supabase = await createClient();
  const [{ data: joined }, { data: owned }] = await Promise.all([
    supabase.from("collection_members").select("collection:collections!inner(id, name, is_studio)").eq("user_id", userId).eq("collection.is_studio", true).limit(100),
    supabase.from("collections").select("id, name").eq("owner_id", userId).eq("is_studio", true).limit(100),
  ]);
  const all = [
    ...((joined ?? []) as unknown as { collection: { id: string; name: string } }[]).map((j) => j.collection),
    ...((owned ?? []) as { id: string; name: string }[]),
  ];
  return [...new Map(all.map((s) => [s.id, { id: s.id, name: s.name }])).values()].sort((a, b) => a.name.localeCompare(b.name));
}

// ---------------------------------------------------------------------------
// Open firings, for the home page
// ---------------------------------------------------------------------------

export type OpenFiring = {
  id: string;
  name: string;
  collection_id: string;
  studio: string;
  pieces: number;
  /** When the firing log's first entry was made: the kiln is on. Null while it's still being loaded. */
  startedAt: string | null;
  /** The log's latest entry. */
  lastAt: string | null;
};

/** Kiln loads not fired yet in the studios someone runs (owner or manager), firing ones first. */
export async function openFirings(userId: string): Promise<OpenFiring[]> {
  const supabase = await createClient();
  const [{ data: owned }, { data: edits }] = await Promise.all([
    supabase.from("collections").select("id").eq("owner_id", userId).eq("is_studio", true),
    supabase.from("collection_editors").select("collection_id").eq("user_id", userId),
  ]);
  const ids = [...new Set([...(owned ?? []).map((c) => c.id), ...(edits ?? []).map((e) => e.collection_id)])];
  if (!ids.length) return [];
  const { data: loads } = await supabase
    .from("kiln_loads")
    .select("id, name, collection_id, created_at, collections!inner(name, is_studio), kiln_load_items(count)")
    .in("collection_id", ids)
    .eq("status", "loading")
    .eq("collections.is_studio", true)
    .order("created_at", { ascending: false })
    .limit(20);
  type Row = { id: string; name: string; collection_id: string; created_at: string; collections: { name: string }; kiln_load_items: { count: number }[] };
  const rows = (loads ?? []) as unknown as Row[];
  if (!rows.length) return [];
  const { data: events } = await supabase
    .from("kiln_load_events").select("load_id, at").in("load_id", rows.map((r) => r.id)).order("at").limit(5000);
  const span = new Map<string, { first: string; last: string }>();
  for (const e of events ?? []) {
    const s = span.get(e.load_id);
    span.set(e.load_id, { first: s?.first ?? e.at, last: e.at });
  }
  return rows
    .map((r) => ({
      id: r.id, name: r.name, collection_id: r.collection_id, studio: r.collections.name,
      pieces: r.kiln_load_items[0]?.count ?? 0,
      startedAt: span.get(r.id)?.first ?? null, lastAt: span.get(r.id)?.last ?? null,
    }))
    .sort((a, b) => Number(!!b.startedAt) - Number(!!a.startedAt) || (b.lastAt ?? "").localeCompare(a.lastAt ?? ""));
}
