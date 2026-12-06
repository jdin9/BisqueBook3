import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { KIND_LABEL, type FeedbackKind } from "@/lib/feedback";
import { Avatar } from "@/components/avatar";
import { SubmitButton } from "@/components/form-bits";
import { answerFeedback } from "@/app/admin/actions";
import type { Person } from "@/lib/collections";

type Row = {
  id: string; kind: FeedbackKind; message: string; email: string | null; page: string | null; user_agent: string | null;
  status: "open" | "done"; reply: string | null; replied_at: string | null; created_at: string; user: Person | null;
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
    .select("id, kind, message, email, page, user_agent, status, reply, replied_at, created_at, user:profiles!feedback_user_id_fkey(id, username, display_name, avatar_url)")
    .eq("status", tab)
    .order("created_at", { ascending: tab === "open" })
    .limit(200);
  const rows = (data ?? []) as unknown as Row[];
  // Emails, to answer by email (visitors left one; members' come from their account).
  const emails = new Map(await Promise.all(rows.map(async (r) =>
    [r.id, r.email ?? ((await supabase.rpc("feedback_sender_email", { p_feedback: r.id })).data as string | null)] as const)));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Feedback</h1>
        <p className="mt-1 text-sm text-muted">Ideas, problems, questions and contact messages. Reply here and the member gets a notification; visitors get an email from you.</p>
      </div>
      {sp.done && <p role="status" className="rounded-lg bg-brand-soft px-4 py-2.5 text-sm">Saved and marked done.</p>}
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
                <p className="whitespace-pre-line">{r.message}</p>
                <p className="text-xs text-muted">
                  {r.page && <>From <Link href={r.page} className="underline">{r.page}</Link> · </>}
                  {device(r.user_agent)}
                </p>
                <form action={answerFeedback} className="space-y-2 border-t border-line pt-3">
                  <input type="hidden" name="id" value={r.id} />
                  {r.user ? (
                    <textarea name="reply" rows={2} maxLength={4000} defaultValue={r.reply ?? ""} placeholder="Reply (optional). They'll get a notification."
                      className="field-input text-sm" aria-label="Reply" />
                  ) : null}
                  {r.reply && r.replied_at && <p className="text-xs text-muted">Replied {new Date(r.replied_at).toLocaleDateString("en-CA")}</p>}
                  <div className="flex flex-wrap items-center gap-2">
                    {r.status === "open" ? (
                      <SubmitButton className="btn-primary px-3 py-1.5 text-sm" pendingText="…">{r.user ? "Send reply and mark done" : "Mark done"}</SubmitButton>
                    ) : (
                      <>
                        <input type="hidden" name="status" value="open" />
                        <SubmitButton className="btn-secondary px-3 py-1.5 text-sm" pendingText="…">Move back to To do</SubmitButton>
                      </>
                    )}
                    {email && (
                      <a href={`mailto:${email}?subject=${encodeURIComponent("Your message to the Mudroom")}`} className="btn-secondary px-3 py-1.5 text-sm">
                        Email {r.user ? "them" : email}
                      </a>
                    )}
                  </div>
                </form>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
