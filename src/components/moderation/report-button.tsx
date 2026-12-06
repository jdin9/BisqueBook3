import Link from "next/link";
import { reportContent } from "@/app/report/actions";
import { SubmitButton } from "@/components/form-bits";
import { KIND_LABEL, REASONS, type ReportKind } from "@/lib/reports";

/**
 * "Report" under a project, profile, recipe or collection: a reason, a note,
 * and it goes to the admins. Signed-out visitors are asked to sign in.
 */
export function ReportButton({ kind, id, back, signedIn, error }: {
  kind: ReportKind; id: string; back: string; signedIn: boolean; error?: string | string[];
}) {
  const reasons = REASONS.filter((r) => !r.kinds || r.kinds.includes(kind));
  return (
    <details id="report" className="group text-sm" open={!!error} data-report>
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-muted hover:text-foreground [&::-webkit-details-marker]:hidden">
        <svg viewBox="0 0 20 20" className="size-3.5" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 18V3m0 0h10l-2 4 2 4H4" />
        </svg>
        Report this {KIND_LABEL[kind]}
      </summary>
      {signedIn ? (
        <form action={reportContent} className="mt-3 max-w-md space-y-3 rounded-xl border border-line bg-surface p-4">
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="back" value={back} />
          <fieldset className="space-y-2">
            <legend className="mb-1 font-semibold">What&apos;s wrong?</legend>
            {reasons.map((r) => (
              <label key={r.value} className="flex items-start gap-2.5">
                <input type="radio" name="reason" value={r.value} required className="mt-1" />
                <span><span className="font-medium">{r.label}</span><span className="block text-xs text-muted">{r.hint}</span></span>
              </label>
            ))}
          </fieldset>
          <div>
            <label htmlFor="report-note" className="field-label">Anything to add? <span className="font-normal text-muted">(optional, needed for &quot;Something else&quot;)</span></label>
            <textarea id="report-note" name="note" rows={2} maxLength={500} className="field-input" />
          </div>
          {error && <p role="alert" className="text-sm text-red-700">{error === "note" ? "Tell us what's wrong in a few words." : "Choose a reason."}</p>}
          <p className="text-xs text-muted">Reports are private. The {KIND_LABEL[kind] === "profile" ? "person" : "potter"} isn&apos;t told who reported.</p>
          <SubmitButton className="btn-primary px-4 py-1.5 text-sm" pendingText="Sending…">Send report</SubmitButton>
        </form>
      ) : (
        <p className="mt-2 text-muted">
          <Link href={`/sign-in?next=${encodeURIComponent(back)}`} className="text-brand underline">Sign in</Link> to report it.
        </p>
      )}
    </details>
  );
}
