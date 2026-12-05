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
};

export type CollectionDetail = CollectionSummary & {
  created_at: string;
  editors: Person[];
  glazeItems: CollectionItem[];
  clayItems: CollectionItem[];
};

const PERSON = "id, username, display_name, avatar_url";
const SUMMARY = `id, name, description, owner:profiles!collections_owner_id_fkey(${PERSON}),
  collection_members(count), collection_glazes(count), collection_clays(count)`;

type SummaryRow = {
  id: string;
  name: string;
  description: string | null;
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
  item: { id: string; name: string; code: string | null; line: string | null; kind: string; retired: boolean; brands: { name: string } };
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
    }))
    .sort((a, b) =>
      a.brand.localeCompare(b.brand) ||
      (a.line ?? "").localeCompare(b.line ?? "") ||
      (a.code ?? "").localeCompare(b.code ?? "", undefined, { numeric: true }) ||
      a.name.localeCompare(b.name),
    );
}

const ITEM = "id, name, code, line, kind, retired, brands(name)";

export async function getCollection(id: string): Promise<CollectionDetail | null> {
  if (!isSupabaseConfigured || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("collections")
    .select(`id, name, description, created_at, owner:profiles!collections_owner_id_fkey(${PERSON}),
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
};

const PRESET = "id, collection_id, name, firing_type, cone, temperature, temperature_unit, atmosphere, kiln_type, schedule_notes";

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
    .select(`${PRESET}, collections(name)`)
    .in("collection_id", ids)
    .order("firing_type")
    .order("created_at");
  type Row = FiringPreset & { collections: { name: string } | null };
  return ((data ?? []) as unknown as Row[]).map(({ collections, ...p }) => ({ ...p, collection: collections?.name ?? "" }));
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
