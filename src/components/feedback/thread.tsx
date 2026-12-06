import { SubmitButton } from "@/components/form-bits";

export type ThreadMessage = { id: string; body: string; is_staff: boolean; created_at: string };

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-CA", { timeZone: "America/Toronto", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/**
 * A feedback conversation as a chat: the first message, then replies back and
 * forth. `side` is who's looking: their own messages sit on the right.
 */
export function Thread({ first, messages, side, senderName }: {
  first: { body: string; created_at: string };
  messages: ThreadMessage[];
  side: "member" | "staff";
  senderName: string;
}) {
  const all = [{ id: "first", body: first.body, is_staff: false, created_at: first.created_at }, ...messages];
  return (
    <ol className="space-y-2" data-thread>
      {all.map((m) => {
        const mine = (side === "staff") === m.is_staff;
        return (
          <li key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`} data-message={m.is_staff ? "staff" : "member"}>
            <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${mine ? "rounded-br-md bg-brand text-white" : "rounded-bl-md bg-brand-soft text-foreground"}`}>
              <p className={`text-xs font-semibold ${mine ? "text-white/75" : "text-brand-dark"}`}>
                {m.is_staff ? "The Mudroom team" : side === "member" ? "You" : senderName} · {when(m.created_at)}
              </p>
              <p className="mt-0.5 whitespace-pre-line">{m.body}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** The reply box under a conversation. */
export function ReplyBox({ action, feedbackId, placeholder, extra }: {
  action: (fd: FormData) => Promise<void>; feedbackId: string; placeholder: string; extra?: Record<string, string>;
}) {
  return (
    <form action={action} className="flex items-end gap-2" data-reply-form>
      <input type="hidden" name="id" value={feedbackId} />
      {Object.entries(extra ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <textarea name="body" rows={2} maxLength={4000} required placeholder={placeholder} aria-label="Reply" className="field-input flex-1 text-sm" />
      <SubmitButton className="btn-primary shrink-0 px-4 py-2 text-sm" pendingText="…">Send</SubmitButton>
    </form>
  );
}
