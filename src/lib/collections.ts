import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export type Person = { id: string; username: string; display_name: string | null; avatar_url: string | null };

export type CollectionSummary = {
  id: string;
  name: string;
  description: string | null;
  owner: Person;
  members: number;
  glazes: number;
  clays: number;
  is_studio: boolean;
  members_only: boolean;
};

export type CollectionItem = {
  id: string;
  name: string;
  code: string | null;
  line: string | null;
  kind: string;
  brand: string;
  retired: boolean;
  discontinued: boolean;
  unverified: boolean;
};

export type CollectionDetail = CollectionSummary & {
  created_at: string;
  editors: Person[];
  glazeItems: CollectionItem[];
  clayItems: CollectionItem[];
};

const PERSON = "id, username, display_name, avatar_url";
const SUMMARY = `id, name, description, is_studio, members_only, owner:profiles!collections_owner_id_fkey(${PERSON}),
  collection_members(count), collection_glazes(count), collection_clays(count)`;

type SummaryRow = {
  id: string;
  name: string;
  description: string | null;
  is_studio: boolean;
  members_only: boolean;
  owner: Person;
  collection_members: { count: number }[];
  collection_glazes: { count: number }[];
  collection_clays: { count: number }[];
};

function toSummary(row: SummaryRow): CollectionSummary {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    owner: row.owner,
    members: row.collection_members[0]?.count ?? 0,
    glazes: row.collection_glazes[0]?.count ?? 0,
    clays: row.collection_clays[0]?.count ?? 0,
    is_studio: row.is_studio,
    members_only: row.members_only,
  };
}

/** Public collections, newest first, optionally filtered by name. */
export async function listCollections(q = "", limit = 60): Promise<CollectionSummary[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = await createClient();
  let query = supabase.from("collections").select(SUMMARY).order("created_at", { ascending: false }).limit(limit);
  const safe = q.replace(/[%_\\]/g, " ").trim();
  if (safe) query = query.ilike("name", `%${safe}%`);
  const { data } = await query;
  return ((data ?? []) as unknown as SummaryRow[]).map(toSummary);
}

/** Collections a person owns or has joined. */
export async function collectionsFor(userId: string): Promise<CollectionSummary[]> {
  const supabase = await createClient();
  const { data: memberships } = await supabase
    .from("collection_members")
    .select("collection_id")
    .eq("user_id", userId);
  const ids = (memberships ?? []).map((m) => m.collection_id);
  const { data: owned } = await supabase.from("collections").select("id").eq("owner_id", userId);
  const all = [...new Set([...ids, ...(owned ?? []).map((o) => o.id)])];
  if (all.length === 0) return [];
  const { data } = await supabase.from("collections").select(SUMMARY).in("id", all).order("name");
  return ((data ?? []) as unknown as SummaryRow[]).map(toSummary);
}

type ItemRow = {
  retired: boolean;
  item: { id: string; name: string; code: string | null; line: string | null; kind: string; retired: boolean; status: string; brands: { name: string } };
};

function toItems(rows: ItemRow[]): CollectionItem[] {
  return rows
    .filter((r) => r.item)
    .map((r) => ({
      id: r.item.id,
      name: r.item.name,
      code: r.item.code,
      line: r.item.line,
      kind: r.item.kind,
      brand: r.item.brands.name,
      retired: r.retired,
      discontinued: r.item.retired,
      unverified: r.item.status === "pending",
    }))
    .sort((a, b) =>
      a.brand.localeCompare(b.brand) ||
      (a.line ?? "").localeCompare(b.line ?? "") ||
      (a.code ?? "").localeCompare(b.code ?? "", undefined, { numeric: true }) ||
      a.name.localeCompare(b.name),
    );
}

const ITEM = "id, name, code, line, kind, retired, status, brands(name)";

export async function getCollection(id: string): Promise<CollectionDetail | null> {
  if (!isSupabaseConfigured || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("collections")
    .select(`id, name, description, is_studio, members_only, created_at, owner:profiles!collections_owner_id_fkey(${PERSON}),
      collection_members(count),
      collection_editors(profiles(${PERSON})),
      collection_glazes(retired, item:glazes(${ITEM})),
      collection_clays(retired, item:clay_bodies(${ITEM}))`)
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;

  const row = data as unknown as SummaryRow & {
    created_at: string;
    collection_editors: { profiles: Person }[];
    collection_glazes: ItemRow[];
    collection_clays: ItemRow[];
  };
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    owner: row.owner,
    is_studio: row.is_studio,
    members_only: row.members_only,
    created_at: row.created_at,
    members: (row.collection_members as unknown as { count: number }[])[0]?.count ?? 0,
    glazes: row.collection_glazes.length,
    clays: row.collection_clays.length,
    editors: row.collection_editors.map((e) => e.profiles).filter(Boolean),
    glazeItems: toItems(row.collection_glazes),
    clayItems: toItems(row.collection_clays),
  };
}

/** The signed-in user's relationship to a collection. */
export async function collectionRole(
  collection: Pick<CollectionDetail, "id" | "owner" | "editors">,
  userId: string | null,
): Promise<{ isOwner: boolean; canEdit: boolean; isMember: boolean }> {
  if (!userId) return { isOwner: false, canEdit: false, isMember: false };
  const isOwner = collection.owner.id === userId;
  const canEdit = isOwner || collection.editors.some((e) => e.id === userId);
  const supabase = await createClient();
  const { count } = await supabase
    .from("collection_members")
    .select("user_id", { count: "exact", head: true })
    .eq("collection_id", collection.id)
    .eq("user_id", userId);
  return { isOwner, canEdit, isMember: (count ?? 0) > 0 };
}

export type FiringPreset = {
  id: string;
  collection_id: string;
  name: string;
  firing_type: "bisque" | "glaze";
  cone: string | null;
  temperature: number | null;
  temperature_unit: "fahrenheit" | "celsius" | null;
  atmosphere: string | null;
  kiln_type: string | null;
  schedule_notes: string | null;
  /** The studio kiln it runs in (null: any kiln). */
  kiln_id: string | null;
};

const PRESET = "id, collection_id, name, firing_type, cone, temperature, temperature_unit, atmosphere, kiln_type, schedule_notes, kiln_id";

/** A collection's studio firings, bisque first. */
export async function firingPresets(collectionId: string): Promise<FiringPreset[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("collection_firings")
    .select(PRESET)
    .eq("collection_id", collectionId)
    .order("firing_type")
    .order("created_at");
  return (data ?? []) as FiringPreset[];
}

/** Studio firings from every collection a member belongs to, with the collection's name. */
export async function presetsForMember(userId: string): Promise<(FiringPreset & { collection: string })[]> {
  const supabase = await createClient();
  const { data: memberships } = await supabase.from("collection_members").select("collection_id").eq("user_id", userId);
  const ids = (memberships ?? []).map((m) => m.collection_id);
  if (!ids.length) return [];
  const { data } = await supabase
    .from("collection_firings")
    .select(`${PRESET}, collections(name), kiln:studio_kilns(name)`)
    .in("collection_id", ids)
    .order("firing_type")
    .order("created_at");
  type Row = FiringPreset & { collections: { name: string } | null; kiln: { name: string } | null };
  // "Studio · Kiln", so members with two kilns know which firing is which.
  return ((data ?? []) as unknown as Row[]).map(({ collections, kiln, ...p }) => ({
    ...p, collection: [collections?.name, kiln?.name].filter(Boolean).join(" · "),
  }));
}

export function presetSummary(p: Pick<FiringPreset, "firing_type" | "cone" | "temperature" | "temperature_unit" | "atmosphere" | "kiln_type" | "schedule_notes">) {
  const heat = p.cone ? `cone ${p.cone}` : `${p.temperature}°${p.temperature_unit === "celsius" ? "C" : "F"}`;
  return [
    `${p.firing_type === "bisque" ? "Bisque" : "Glaze"}, ${heat}`,
    p.atmosphere,
    p.kiln_type && `${p.kiln_type} kiln`,
    p.schedule_notes,
  ].filter(Boolean).join(" · ");
}

// ---------------------------------------------------------------------------
// Suggestions: members ask editors to put something on the shelf
// ---------------------------------------------------------------------------

export type SuggestionItem = {
  type: "glazes" | "clays";
  id: string;
  name: string;
  code: string | null;
  line: string | null;
  brand: string;
  unverified: boolean;
};

export type SuggestionGroup = {
  item: SuggestionItem;
  people: { username: string; note: string | null; created_at: string }[];
};

export type MySuggestion = {
  id: string;
  item: SuggestionItem;
  note: string | null;
  status: "open" | "added" | "dismissed";
  created_at: string;
};

type RawSuggestion = {
  id: string;
  note: string | null;
  status: "open" | "added" | "dismissed";
  created_at: string;
  person: { username: string } | null;
  glaze: (Omit<SuggestionItem, "type" | "brand" | "unverified"> & { status: string; brands: { name: string } }) | null;
  clay: (Omit<SuggestionItem, "type" | "brand" | "unverified"> & { status: string; brands: { name: string } }) | null;
};

const SUGGESTION = `id, note, status, created_at,
  person:profiles!collection_suggestions_suggested_by_fkey(username),
  glaze:glazes(id, name, code, line, status, brands(name)),
  clay:clay_bodies(id, name, code, line, status, brands(name))`;

function suggestionItem(r: RawSuggestion): SuggestionItem | null {
  const raw = r.glaze ?? r.clay;
  if (!raw) return null;
  return {
    type: r.glaze ? "glazes" : "clays",
    id: raw.id,
    name: raw.name,
    code: raw.code,
    line: raw.line,
    brand: raw.brands?.name ?? "",
    unverified: raw.status === "pending",
  };
}

/** Open suggestions for editors, one entry per item with everyone who asked for it, oldest first. */
export async function openSuggestions(collectionId: string): Promise<SuggestionGroup[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("collection_suggestions")
    .select(SUGGESTION)
    .eq("collection_id", collectionId)
    .eq("status", "open")
    .order("created_at")
    .limit(500);
  const groups = new Map<string, SuggestionGroup>();
  for (const r of (data ?? []) as unknown as RawSuggestion[]) {
    const item = suggestionItem(r);
    if (!item) continue;
    const key = `${item.type}:${item.id}`;
    const g = groups.get(key) ?? { item, people: [] };
    g.people.push({ username: r.person?.username ?? "someone", note: r.note, created_at: r.created_at });
    groups.set(key, g);
  }
  return [...groups.values()];
}

/** A member's own suggestions to a collection, newest first. */
export async function mySuggestions(collectionId: string, userId: string): Promise<MySuggestion[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("collection_suggestions")
    .select(SUGGESTION)
    .eq("collection_id", collectionId)
    .eq("suggested_by", userId)
    .order("created_at", { ascending: false })
    .limit(100);
  return ((data ?? []) as unknown as RawSuggestion[]).flatMap((r) => {
    const item = suggestionItem(r);
    return item ? [{ id: r.id, item, note: r.note, status: r.status, created_at: r.created_at }] : [];
  });
}

/** Open suggestions waiting for this member as an owner or editor (others' suggestions only). */
export async function suggestionsWaiting(userId: string): Promise<{ count: number; collectionId: string | null }> {
  const supabase = await createClient();
  const { data, count } = await supabase
    .from("collection_suggestions")
    .select("collection_id", { count: "exact" })
    .eq("status", "open")
    .neq("suggested_by", userId)
    .limit(1);
  return { count: count ?? 0, collectionId: data?.[0]?.collection_id ?? null };
}
