import type { Metadata } from "next";
import { getCurrentProfile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { isFeedbackKind, KIND_LABEL, type FeedbackKind } from "@/lib/feedback";
import { formatDate } from "@/components/projects/timeline";
import { FeedbackForm } from "./feedback-form";
import { replyToFeedback } from "./actions";
import { ReplyBox, Thread, type ThreadMessage } from "@/components/feedback/thread";

export const metadata: Metadata = { title: "Feedback and contact" };

type Mine = { id: string; kind: FeedbackKind; message: string; status: string; created_at: string; messages: ThreadMessage[] };

const day = (iso: string) => formatDate(new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Toronto" }));

/** Ideas, settings people want, problems, questions, and contacting the 4 Pottery team. */
export default async function FeedbackPage({ searchParams }: PageProps<"/feedback">) {
  const [profile, sp] = await Promise.all([getCurrentProfile(), searchParams]);
  let mine: Mine[] = [];
  if (profile) {
    const supabase = await createClient();
    const { data } = await supabase.from("feedback")
      .select("id, kind, message, status, created_at, messages:feedback_messages(id, body, is_staff, created_at)")
      .eq("user_id", profile.id).order("created_at", { ascending: false })
      .order("created_at", { referencedTable: "feedback_messages", ascending: true }).limit(50);
    mine = (data ?? []) as unknown as Mine[];
  }
  const type = Array.isArray(sp.type) ? sp.type[0] : sp.type;
  const from = typeof sp.from === "string" && sp.from.startsWith("/") && !sp.from.startsWith("//") ? sp.from.slice(0, 300) : null;

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold">Feedback and contact</h1>
        <p className="mt-1 text-muted">
          The Mudroom is new, and it&apos;s shaped by the people using it. Tell us what you&apos;d like it to do, a setting you wish it had,
          anything that isn&apos;t working, or just get in touch with the 4 Pottery team.
        </p>
      </div>

      <div className="card">
        <FeedbackForm signedIn={!!profile} initialKind={isFeedbackKind(type) ? type : null} from={from} />
      </div>

      {mine.length > 0 && (
        <section id="my" className="scroll-mt-24 space-y-3" data-my-feedback>
          <h2 className="font-display text-xl font-bold">Your messages</h2>
          <ul className="space-y-3">
            {mine.map((f) => (
              <li key={f.id} id={`f-${f.id}`} className="card scroll-mt-24 space-y-3">
                <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  <span className="font-semibold uppercase tracking-wide">{KIND_LABEL[f.kind]}</span>
                  <span>· {day(f.created_at)}</span>
                  {f.status === "done" && <span className="rounded-full bg-brand-soft px-2 py-0.5 font-semibold text-brand-dark">Done</span>}
                </p>
                <Thread first={{ body: f.message, created_at: f.created_at }} messages={f.messages} side="member" senderName="You" />
                <ReplyBox action={replyToFeedback} feedbackId={f.id}
                  placeholder={f.messages.some((m) => m.is_staff) ? "Reply to the Mudroom team…" : "Add more…"} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
