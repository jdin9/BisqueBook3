import Link from "next/link";
import { openReports, type ReportedThing } from "@/lib/moderation-server";
import { REASONS, type ReportReason } from "@/lib/reports";
import { Avatar } from "@/components/avatar";
import { ConfirmButton } from "@/components/confirm-button";
import { deleteReportedProject, resolveReports } from "@/app/admin/actions";

const LABEL = Object.fromEntries(REASONS.map((r) => [r.value, r.label])) as Record<ReportReason, string>;
const DONE: Record<string, string> = {
  dismiss: "Dismissed: it's back to how it was.",
  mature: "Tagged 18+ and shown again.",
  hide: "Kept hidden.",
  handled: "Marked as dealt with.",
  deleted: "Project deleted.",
  failed: "That didn't work. Please try again.",
};

function Action({ t, action, children, primary }: { t: ReportedThing; action: string; children: React.ReactNode; primary?: boolean }) {
  return (
    <form action={resolveReports}>
      <input type="hidden" name="kind" value={t.kind} />
      <input type="hidden" name="id" value={t.id} />
      <input type="hidden" name="action" value={action} />
      <button type="submit" className={`${primary ? "btn-primary" : "btn-secondary"} px-3 py-1.5 text-sm`}>{children}</button>
    </form>
  );
}

function Status({ t }: { t: ReportedThing }) {
  const bits = [
    t.state.hidden && "Hidden",
    t.state.mature && `Tagged 18+${t.state.matureSource === "reports" ? " by reports" : t.state.matureSource === "owner" ? " by its potter" : ""}`,
    t.state.held && "Photo, name and bio held back",
  ].filter(Boolean);
  return bits.length ? <p className="text-xs font-semibold text-amber-800">{bits.join(" · ")}</p> : null;
}

/** Reported projects, profiles, recipes and collections, most reported first. */
export default async function Reports({ searchParams }: PageProps<"/admin/reports">) {
  const sp = await searchParams;
  const list = await openReports();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Reports</h1>
        <p className="mt-1 text-sm text-muted">
          Two reports act straight away: a project reported 18+ is tagged 18+, one reported for anything else is hidden, and a profile&apos;s photo,
          name and bio are held back. Recipes and collections just wait here. Settle each one below.
        </p>
      </div>
      {typeof sp.done === "string" && DONE[sp.done] && <p role="status" className="rounded-lg bg-brand-soft px-4 py-2.5 text-sm">{DONE[sp.done]}</p>}

      {list.length === 0 ? (
        <div className="card text-center text-muted">Nothing reported. 🎉</div>
      ) : (
        <ul className="space-y-4" data-reports>
          {list.map((t) => (
            <li key={`${t.kind}:${t.id}`} className="card space-y-3" data-report-target={t.id}>
              <div className="flex items-start gap-3">
                {t.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- storage URLs
                  <img src={t.photo} alt="" className="size-16 shrink-0 rounded-lg object-cover" />
                ) : null}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t.kind}</p>
                  {t.title ? (
                    <Link href={t.href!} className="font-semibold text-brand hover:underline">{t.title}</Link>
                  ) : (
                    <p className="font-semibold text-muted">Already deleted</p>
                  )}
                  {t.owner && t.kind !== "profile" && (
                    <p className="text-sm text-muted">by <Link href={`/u/${t.owner.username}`} className="hover:underline">@{t.owner.username}</Link></p>
                  )}
                  <Status t={t} />
                </div>
                <span className="shrink-0 rounded-full bg-red-100 px-2.5 py-0.5 text-sm font-semibold text-red-800">{t.reports.length}</span>
              </div>
              <ul className="space-y-2 border-t border-line pt-3 text-sm">
                {t.reports.map((r, i) => (
                  <li key={i} className="flex items-start gap-2">
                    {r.reporter && <Avatar url={r.reporter.avatar_url} name={r.reporter.username} size={22} />}
                    <span>
                      <span className="font-medium">{LABEL[r.reason]}</span>
                      {r.reporter && <span className="text-muted"> · @{r.reporter.username}</span>}
                      {r.note && <span className="block text-muted">“{r.note}”</span>}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                {!t.title ? (
                  <Action t={t} action="handled" primary>Clear</Action>
                ) : t.kind === "project" ? (
                  <>
                    <Action t={t} action="mature" primary>Tag 18+ and show</Action>
                    <Action t={t} action="hide">Keep hidden</Action>
                    <Action t={t} action="dismiss">It&apos;s fine</Action>
                    <form action={deleteReportedProject}>
                      <input type="hidden" name="id" value={t.id} />
                      <ConfirmButton message="Delete this project and all its photos and steps? This can't be undone." className="btn-secondary px-3 py-1.5 text-sm text-red-700">
                        Delete project
                      </ConfirmButton>
                    </form>
                  </>
                ) : t.kind === "profile" ? (
                  <>
                    <Action t={t} action="hide" primary>Remove photo, name and bio</Action>
                    <Action t={t} action="dismiss">It&apos;s fine</Action>
                  </>
                ) : (
                  <>
                    <Action t={t} action="dismiss">It&apos;s fine</Action>
                    <Action t={t} action="handled">I&apos;ve dealt with it</Action>
                    <span className="self-center text-xs text-muted">Edit or delete it from its page{t.kind === "recipe" ? " or the Glazes list" : ""}, then mark it dealt with.</span>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
