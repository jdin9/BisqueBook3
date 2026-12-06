import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { Person } from "@/lib/collections";

export type NotificationKind = "kiln_loaded" | "fired" | "problem" | "follow" | "saved" | "suggestion" | "tagged_mature" | "hidden" | "profile_held" | "feedback_reply";

export type Notification = {
  id: string;
  kind: NotificationKind;
  created_at: string;
  read: boolean;
  actor: Person | null;
  /** What it says, in parts: the bold bits are names. */
  text: { bold?: boolean; s: string }[];
  href: string;
};

type Row = {
  id: string;
  kind: NotificationKind;
  created_at: string;
  read_at: string | null;
  project_id: string | null;
  collection_id: string | null;
  load_id: string | null;
  actor: Person | null;
  project: { title: string } | null;
  collection: { name: string } | null;
  load: { name: string } | null;
};

/** Unread notifications, for the bell. */
export async function unreadCount(userId: string): Promise<number> {
  if (!isSupabaseConfigured) return 0;
  const supabase = await createClient();
  const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true })
    .eq("user_id", userId).is("read_at", null);
  return count ?? 0;
}

function describe(r: Row): Pick<Notification, "text" | "href"> {
  const who = r.actor?.display_name || (r.actor ? `@${r.actor.username}` : "Someone");
  const piece = r.project?.title || "your piece";
  const studio = r.collection?.name;
  const load = r.load?.name;
  const where = [load, studio].filter(Boolean).join(", ");
  const project = r.project_id ? `/projects/${r.project_id}` : "/projects";
  switch (r.kind) {
    case "kiln_loaded":
      return { href: project, text: [{ bold: true, s: piece }, { s: " went into the kiln" }, ...(where ? [{ s: ` (${where})` }] : []), { s: "." }] };
    case "fired":
      return { href: project, text: [{ bold: true, s: piece }, { s: " was fired" }, ...(where ? [{ s: ` (${where})` }] : []), { s: ". Add how it came out." }] };
    case "problem":
      return { href: project, text: [{ bold: true, s: studio ?? who }, { s: " reported a problem with " }, { bold: true, s: piece }, { s: "." }] };
    case "follow":
      return { href: r.actor ? `/u/${r.actor.username}` : "/following", text: [{ bold: true, s: who }, { s: " followed you." }] };
    case "saved":
      return { href: project, text: [{ bold: true, s: who }, { s: " saved " }, { bold: true, s: piece }, { s: "." }] };
    case "tagged_mature":
      return { href: project, text: [{ bold: true, s: piece }, { s: " was reported as not suitable for kids, so it's now tagged 18+. Members under 18 won't see it." }] };
    case "hidden":
      return { href: project, text: [{ bold: true, s: piece }, { s: " was reported and is hidden while an admin reviews it." }] };
    case "profile_held":
      return { href: "/settings", text: [{ s: "Your profile was reported. Your photo, display name and bio are hidden while an admin reviews it." }] };
    case "feedback_reply":
      return { href: "/feedback#my", text: [{ s: "The Mudroom team replied to your " }, { bold: true, s: "feedback" }, { s: "." }] };
    case "suggestion":
      return {
        href: r.collection_id ? `/collections/${r.collection_id}#suggestions` : "/collections",
        text: [{ bold: true, s: who }, { s: " suggested something for " }, { bold: true, s: studio ?? "your collection" }, { s: "." }],
      };
  }
}

/** The member's notifications, newest first. */
export async function listNotifications(userId: string, limit = 100): Promise<Notification[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select(`id, kind, created_at, read_at, project_id, collection_id, load_id,
      actor:profiles!notifications_actor_id_fkey(id, username, display_name, avatar_url),
      project:projects(title), collection:collections(name), load:kiln_loads(name)`)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return ((data ?? []) as unknown as Row[]).map((r) => ({
    id: r.id, kind: r.kind, created_at: r.created_at, read: r.read_at !== null, actor: r.actor, ...describe(r),
  }));
}
