import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Person } from "@/lib/collections";
import type { ReportKind, ReportReason } from "@/lib/reports";

/** How many things are waiting for an admin (each reported thing counts once). */
export async function openReportCount(): Promise<number> {
  const supabase = await createClient();
  const { data } = await supabase.from("reports").select("target_kind, target_id").is("resolved_at", null).limit(2000);
  return new Set((data ?? []).map((r) => `${r.target_kind}:${r.target_id}`)).size;
}

export type ReportedThing = {
  kind: ReportKind;
  id: string;
  /** What it's called, where it is, and whose it is (null when it's been deleted). */
  title: string | null;
  href: string | null;
  owner: Person | null;
  photo: string | null;
  /** What reports already did: tagged 18+, hidden, profile held back. */
  state: { mature: boolean; matureSource: string | null; hidden: boolean; held: boolean };
  reports: { reason: ReportReason; note: string | null; created_at: string; reporter: Person | null }[];
  first: string;
};

const PERSON = "id, username, display_name, avatar_url";

/** Feedback nobody has dealt with yet. */
export async function openFeedbackCount(): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase.from("feedback").select("id", { count: "exact", head: true }).eq("status", "open");
  return count ?? 0;
}

/** Everything reported and not settled yet, most reported first. */
export async function openReports(): Promise<ReportedThing[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("reports")
    .select(`target_kind, target_id, reason, note, created_at, reporter:profiles!reports_reporter_id_fkey(${PERSON})`)
    .is("resolved_at", null)
    .order("created_at")
    .limit(1000);
  const rows = (data ?? []) as unknown as { target_kind: ReportKind; target_id: string; reason: ReportReason; note: string | null; created_at: string; reporter: Person | null }[];
  const groups = new Map<string, ReportedThing>();
  for (const r of rows) {
    const key = `${r.target_kind}:${r.target_id}`;
    if (!groups.has(key)) {
      groups.set(key, {
        kind: r.target_kind, id: r.target_id, title: null, href: null, owner: null, photo: null, first: r.created_at,
        state: { mature: false, matureSource: null, hidden: false, held: false }, reports: [],
      });
    }
    groups.get(key)!.reports.push({ reason: r.reason, note: r.note, created_at: r.created_at, reporter: r.reporter });
  }
  const list = [...groups.values()];
  const ids = (k: ReportKind) => list.filter((g) => g.kind === k).map((g) => g.id);

  const [projects, profiles, holds, recipes, collections] = await Promise.all([
    ids("project").length
      ? supabase.from("projects").select(`id, title, mature, mature_source, hidden_at, owner:profiles!projects_owner_id_fkey(${PERSON}),
          photos:step_photos!step_photos_project_id_fkey(url, created_at)`).in("id", ids("project"))
          .order("created_at", { referencedTable: "photos", ascending: false }).limit(1, { referencedTable: "photos" })
      : { data: [] },
    ids("profile").length ? supabase.from("profiles").select(`${PERSON}, bio`).in("id", ids("profile")) : { data: [] },
    ids("profile").length ? supabase.from("profile_holds").select("user_id, display_name, bio, avatar_url").in("user_id", ids("profile")) : { data: [] },
    ids("recipe").length ? supabase.from("glazes").select(`id, name, owner:profiles!glazes_recipe_owner_fkey(${PERSON})`).in("id", ids("recipe")) : { data: [] },
    ids("collection").length ? supabase.from("collections").select(`id, name, owner:profiles!collections_owner_id_fkey(${PERSON})`).in("id", ids("collection")) : { data: [] },
  ]);
  type P = { id: string; title: string; mature: boolean; mature_source: string | null; hidden_at: string | null; owner: Person; photos: { url: string }[] };
  const byProject = new Map(((projects.data ?? []) as unknown as P[]).map((p) => [p.id, p]));
  const byProfile = new Map(((profiles.data ?? []) as unknown as (Person & { bio: string | null })[]).map((p) => [p.id, p]));
  const byHold = new Map(((holds.data ?? []) as { user_id: string; display_name: string | null; bio: string | null; avatar_url: string | null }[]).map((h) => [h.user_id, h]));
  const byRecipe = new Map(((recipes.data ?? []) as unknown as { id: string; name: string; owner: Person | null }[]).map((r) => [r.id, r]));
  const byCollection = new Map(((collections.data ?? []) as unknown as { id: string; name: string; owner: Person }[]).map((c) => [c.id, c]));

  for (const g of list) {
    if (g.kind === "project") {
      const p = byProject.get(g.id);
      if (p) Object.assign(g, { title: p.title, href: `/projects/${p.id}`, owner: p.owner, photo: p.photos[0]?.url ?? null,
        state: { ...g.state, mature: p.mature, matureSource: p.mature_source, hidden: !!p.hidden_at } });
    } else if (g.kind === "profile") {
      const p = byProfile.get(g.id), h = byHold.get(g.id);
      if (p) Object.assign(g, {
        title: `${h?.display_name ?? p.display_name ?? ""} @${p.username}${(h?.bio ?? p.bio) ? `: “${h?.bio ?? p.bio}”` : ""}`.trim(),
        href: `/u/${p.username}`, owner: p, photo: h?.avatar_url ?? p.avatar_url, state: { ...g.state, held: !!h },
      });
    } else if (g.kind === "recipe") {
      const r = byRecipe.get(g.id);
      if (r) Object.assign(g, { title: r.name, href: `/recipes/${r.id}`, owner: r.owner });
    } else {
      const c = byCollection.get(g.id);
      if (c) Object.assign(g, { title: c.name, href: `/collections/${c.id}`, owner: c.owner });
    }
  }
  return list.sort((a, b) => b.reports.length - a.reports.length || a.first.localeCompare(b.first));
}
