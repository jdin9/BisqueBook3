import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { KIND_LABEL, type FeedbackKind } from "@/lib/feedback";
import { Avatar } from "@/components/avatar";
import { SubmitButton } from "@/components/form-bits";
import { replyFeedback, setFeedbackStatus } from "@/app/admin/actions";
import { ReplyBox, Thread, type ThreadMessage } from "@/components/feedback/thread";
import type { Person } from "@/lib/collections";

type Row = {
  id: string; kind: FeedbackKind; message: string; email: string | null; page: string | null; user_agent: string | null;
  status: "open" | "done"; created_at: string; user: Person | null; messages: ThreadMessage[];
};

/** The phone or browser, briefly, from the user agent. */
function device(ua: string | null) {
  if (!ua) return null;
  const os = /iPhone|iPad/.test(ua) ? (/iPad/.test(ua) ? "iPad" : "iPhone") : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "";
  const browser = /Edg\//.test(ua) ? "Edge" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /FxiOS|Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "";
  return [os, browser].filter(Boolean).join(", ") || ua.slice(0, 60);
}

export default async function AdminFeedback({ searchParams }: PageProps<"/admin/feedback">) {
  const sp = await searchParams;
  const tab = sp.tab === "done" ? "done" : "open";
  const supabase = await createClient();
  const { data } = await supabase
    .from("feedback")
    .select(`id, kind, message, email, page, user_agent, status, created_at, user:profiles!feedback_user_id_fkey(id, username, display_name, avatar_url),
      messages:feedback_messages(id, body, is_staff, created_at)`)
    .eq("status", tab)
    .order("created_at", { ascending: tab === "open" })
    .order("created_at", { referencedTable: "feedback_messages", ascending: true })
    .limit(200);
  const rows = (data ?? []) as unknown as Row[];
  // Emails, to answer by email (visitors left one; members' come from their account).
  const emails = new Map(await Promise.all(rows.map(async (r) =>
    [r.id, r.email ?? ((await supabase.rpc("feedback_sender_email", { p_feedback: r.id })).data as string | null)] as const)));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Feedback</h1>
        <p className="mt-1 text-sm text-muted">
          Ideas, problems, questions and contact messages. Reply as many times as you like (members get a notification and can answer back),
          and mark it done when it&apos;s settled. If a member replies to one that&apos;s done, it comes back to To do. Visitors get an email from you.
        </p>
      </div>
      {sp.done && <p role="status" className="rounded-lg bg-brand-soft px-4 py-2.5 text-sm">Marked done.</p>}
      {sp.reopened && <p role="status" className="rounded-lg bg-brand-soft px-4 py-2.5 text-sm">Moved back to To do.</p>}
      <nav className="flex gap-1 border-b border-line">
        {(["open", "done"] as const).map((t) => (
          <Link key={t} href={t === "open" ? "/admin/feedback" : "/admin/feedback?tab=done"} aria-current={t === tab ? "page" : undefined}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${t === tab ? "border-brand text-brand-dark" : "border-transparent text-muted hover:text-foreground"}`}>
            {t === "open" ? "To do" : "Done"}
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <div className="card text-center text-muted">{tab === "open" ? "All caught up. 🎉" : "Nothing here yet."}</div>
      ) : (
        <ul className="space-y-4" data-admin-feedback>
          {rows.map((r) => {
            const email = emails.get(r.id);
            return (
              <li key={r.id} id={`f-${r.id}`} className="card space-y-3" data-feedback-id={r.id}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="rounded-full bg-gold/30 px-2.5 py-0.5 text-xs font-semibold text-brand-dark">{KIND_LABEL[r.kind]}</span>
                  {r.user ? (
                    <Link href={`/u/${r.user.username}`} className="inline-flex items-center gap-1.5 font-medium hover:underline">
                      <Avatar url={r.user.avatar_url} name={r.user.username} size={20} />@{r.user.username}
                    </Link>
                  ) : (
                    <span className="font-medium">Visitor</span>
                  )}
                  <span className="text-muted">{new Date(r.created_at).toLocaleString("en-CA", { timeZone: "America/Toronto", dateStyle: "medium", timeStyle: "short" })}</span>
                </div>
                <Thread first={{ body: r.message, created_at: r.created_at }} messages={r.messages} side="staff"
                  senderName={r.user ? `@${r.user.username}` : email ?? "Visitor"} />
                <p className="text-xs text-muted">
                  {r.page && <>From <Link href={r.page} className="underline">{r.page}</Link> · </>}
                  {device(r.user_agent)}
                </p>
                <div className="space-y-2 border-t border-line pt-3">
                  {r.user && (
                    <ReplyBox action={replyFeedback} feedbackId={r.id} extra={{ tab }}
                      placeholder={`Reply to @${r.user.username}. They'll get a notification.`} />
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <form action={setFeedbackStatus}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="status" value={r.status === "open" ? "done" : "open"} />
                      <SubmitButton className="btn-secondary px-3 py-1.5 text-sm" pendingText="…">
                        {r.status === "open" ? "✓ Mark done" : "Move back to To do"}
                      </SubmitButton>
                    </form>
                    {email && (
                      <a href={`mailto:${email}?subject=${encodeURIComponent("Your message to the Mudroom")}`} className="btn-secondary px-3 py-1.5 text-sm">
                        Email {r.user ? "them" : email}
                      </a>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
