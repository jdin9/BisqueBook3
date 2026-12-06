import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { listNotifications, type NotificationKind } from "@/lib/notifications";
import { Avatar } from "@/components/avatar";
import { clearNotifications } from "./actions";
import { MarkRead } from "./mark-read";

export const metadata: Metadata = { title: "Notifications" };

const ICON: Record<NotificationKind, string> = {
  kiln_loaded: "🧱", fired: "🔥", problem: "⚠️", follow: "👋", saved: "♥", suggestion: "💡",
  tagged_mature: "🔞", hidden: "🚩", profile_held: "🚩", feedback_reply: "💬",
};

function ago(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  const days = Math.round(hrs / 24);
  if (days < 7) return `${days} ${days === 1 ? "day" : "days"} ago`;
  return new Date(iso).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: days > 300 ? "numeric" : undefined });
}

/** What happened to your pieces and collections. */
export default async function NotificationsPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/sign-in?next=/notifications");
  const list = await listNotifications(profile.id);
  const unread = list.some((n) => !n.read);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {unread && <MarkRead />}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Notifications</h1>
          <p className="mt-1 text-muted">Your pieces going into the kiln and coming out, problems, new followers, saves and suggestions.</p>
        </div>
        {list.length > 0 && (
          <form action={clearNotifications}>
            <button type="submit" className="text-sm text-muted hover:text-foreground">Clear all</button>
          </form>
        )}
      </div>

      {list.length === 0 ? (
        <div className="card text-center">
          <p className="font-semibold">Nothing yet.</p>
          <p className="mt-1 text-sm text-muted">When your studio loads or fires your pieces, or someone follows you or saves your work, it shows up here.</p>
        </div>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface" data-notifications>
          {list.map((n) => (
            <li key={n.id} data-kind={n.kind} data-unread={n.read ? undefined : ""}>
              <Link href={n.href} className={`flex items-start gap-3 px-4 py-3 hover:bg-brand-soft/50 ${n.read ? "" : "bg-gold/10"}`}>
                <span className="relative shrink-0">
                  {n.actor && (n.kind === "follow" || n.kind === "saved" || n.kind === "suggestion")
                    ? <Avatar url={n.actor.avatar_url} name={n.actor.display_name ?? n.actor.username} size={36} />
                    : <span className="flex size-9 items-center justify-center rounded-full bg-brand-soft text-lg" aria-hidden>{ICON[n.kind]}</span>}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block">
                    {n.text.map((t, i) => t.bold ? <strong key={i} className="font-semibold">{t.s}</strong> : <span key={i}>{t.s}</span>)}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">{ago(n.created_at)}</span>
                </span>
                {!n.read && <span className="mt-2 size-2.5 shrink-0 rounded-full bg-gold" aria-label="New" />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
