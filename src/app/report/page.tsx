import type { Metadata } from "next";
import Link from "next/link";
import { KIND_LABEL, REPORT_KINDS, type ReportKind } from "@/lib/reports";
import { safeNextPath } from "@/lib/validation";

export const metadata: Metadata = { title: "Report", robots: { index: false } };

/** After reporting something. */
export default async function ReportDone({ searchParams }: PageProps<"/report">) {
  const sp = await searchParams;
  const kind = REPORT_KINDS.includes(sp.kind as ReportKind) ? KIND_LABEL[sp.kind as ReportKind] : "post";
  const back = safeNextPath(sp.back);
  const text: Record<string, [string, string]> = {
    sent: ["Thanks for letting us know", `An admin will look at this ${kind}. If enough people report it, it's tagged 18+ or hidden straight away while we check.`],
    already: ["You've already reported this", `An admin will look at this ${kind}. Thanks for your patience.`],
    own: ["That's yours", `You can't report your own ${kind}. You can edit or delete it instead.`],
    failed: ["That didn't go through", "Something went wrong. Please try again."],
  };
  const [title, body] = text[String(sp.outcome)] ?? text.failed;
  return (
    <div className="mx-auto max-w-lg">
      <div className="card space-y-3 text-center" data-report-outcome={String(sp.outcome)}>
        <h1 className="font-display text-2xl font-bold">{title}</h1>
        <p className="text-muted">{body}</p>
        <div className="flex flex-wrap justify-center gap-2 pt-2">
          <Link href={back} className="btn-secondary">Go back</Link>
          <Link href="/guidelines" className="btn-secondary">Community guidelines</Link>
        </div>
      </div>
    </div>
  );
}
