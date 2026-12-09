import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { collectionRole, getCollection } from "@/lib/collections";
import { STATS_EXCLUDED } from "@/lib/studios";
import { formatDuration, fromF, kilnFiringCounts, rateIn, kilnHealth, kilnSummary, studioKilns, unitSign } from "@/lib/kilns";
import { KilnHealthChart } from "@/components/studios/kiln-charts";
import { formatDate } from "@/components/projects/timeline";
import { deleteKiln } from "@/app/studios/kiln-actions";
import { ConfirmButton } from "@/components/confirm-button";
import { KilnForm } from "@/components/studios/kiln-form";

export const metadata: Metadata = { title: "Kilns" };

/** A studio's kilns. Owner and managers only. */
export default async function Kilns({ params, searchParams }: PageProps<"/collections/[id]/kilns">) {
  const { id } = await params;
  const sp = await searchParams;
  const profile = await getCurrentProfile();
  if (!profile) redirect(`/sign-in?next=/collections/${id}/kilns`);
  const c = await getCollection(id);
  if (!c) notFound();
  const { canEdit } = await collectionRole(c, profile.id);
  if (!c.is_studio || !canEdit) redirect(`/collections/${id}`);
  const kilns = await studioKilns(c.id);
  const [counts, health] = await Promise.all([kilnFiringCounts(kilns), kilnHealth(kilns)]);
  const editing = kilns.find((k) => k.id === sp.edit);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <Link href={`/collections/${c.id}?tab=kilns`} className="text-muted hover:text-foreground">← Kilns and their firings</Link>
        <Link href={`/collections/${c.id}/kiln`} className="text-muted hover:text-foreground">Kiln loads</Link>
      </div>
      <h1 className="font-display text-3xl font-bold">Kilns</h1>
      {sp.saved && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">Kiln saved.</p>}
      {sp.deleted && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">Kiln removed. Loads fired in it keep their logs.</p>}

      {kilns.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {kilns.map((k) => (
            <li key={k.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3" data-kiln={k.name}>
              <div className="min-w-0">
                <p className="font-semibold">{k.name}{k.retired && <span className="ml-2 text-xs font-normal text-muted">Retired</span>}</p>
                <p className="text-sm text-muted">{kilnSummary(k)}</p>
                <p className="text-sm text-muted">
                  {counts[k.id]?.total ?? 0} {counts[k.id]?.total === 1 ? "firing" : "firings"} logged
                  {k.elements_replaced_on && ` · ${counts[k.id]?.sinceElements ?? 0} since new elements (${formatDate(k.elements_replaced_on)})`}
                </p>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <Link href={`/collections/${c.id}/kilns?edit=${k.id}#edit`} className="text-muted hover:text-foreground">Edit</Link>
                <form action={deleteKiln}>
                  <input type="hidden" name="collection_id" value={c.id} />
                  <input type="hidden" name="kiln_id" value={k.id} />
                  <ConfirmButton message={`Remove ${k.name}? Loads fired in it keep their logs, but won't say which kiln. To keep that, mark it retired instead.`}
                    className="text-muted hover:text-red-700">Remove</ConfirmButton>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}

      {kilns.some((k) => health[k.id]?.firings.length) && (
        <section className="space-y-6" id="health">
          <div>
            <h2 className="font-display text-2xl font-bold">Kiln health</h2>
            <p className="mt-1 text-sm text-muted">
              How fast each firing climbed, from the first temperature reading to the peak. Elements wear out slowly, and the first sign is
              firings that heat more slowly than they used to.
            </p>
          </div>
          {kilns.filter((k) => health[k.id]?.firings.length).map((k) => {
            const h = health[k.id];
            const u = unitSign(h.unit);
            const deg = (f: number | null) => (f === null ? null : `${Math.round(fromF(f, h.unit))}${u}`);
            const rated = h.firings.filter((f) => f.rateF !== null && !f.excluded);
            const tone = h.verdict.level === "watch" ? "bg-amber-50 text-amber-900" : h.verdict.level === "ok" ? "bg-emerald-50 text-emerald-900" : "bg-brand-soft/60 text-muted";
            return (
              <div key={k.id} className="card space-y-4" data-health={k.name}>
                <h3 className="font-display text-lg font-bold">{k.name}</h3>
                <p className={`flex gap-2 rounded-lg px-3 py-2 text-sm ${tone}`} data-verdict={h.verdict.level}>
                  <span aria-hidden>{h.verdict.level === "watch" ? "⚠" : h.verdict.level === "ok" ? "✓" : "ℹ"}</span>
                  <span>
                    <strong className="font-semibold">{h.verdict.level === "watch" ? "Check the elements. " : h.verdict.level === "ok" ? "Heating normally. " : "Not enough data yet. "}</strong>
                    {h.verdict.text}
                  </span>
                </p>
                {rated.length >= 2 ? (
                  <KilnHealthChart unit={u}
                    elements={k.elements_replaced_on} elementsLabel={k.elements_replaced_on ? "New elements" : null}
                    points={rated.map((f) => ({
                      id: f.id, href: `/collections/${c.id}/kiln/${f.id}?tab=log`, date: f.fired_on, dateLabel: formatDate(f.fired_on), name: f.name,
                      type: f.firing_type, rate: Math.round(rateIn(f.rateF!, h.unit)),
                      peak: deg(f.peakF), time: f.minutes !== null ? formatDuration(f.minutes) : null,
                    }))} />
                ) : (
                  <p className="text-sm text-muted">Log at least two temperature readings in each firing to chart how fast it heats.</p>
                )}
                <details className="text-sm">
                  <summary className="cursor-pointer font-semibold text-brand">Every firing ({h.firings.length})</summary>
                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full min-w-[520px] text-left" data-health-table>
                      <thead className="text-xs text-muted">
                        <tr><th className="py-1.5 pr-3 font-medium">Fired</th><th className="pr-3 font-medium">Load</th><th className="pr-3 font-medium">Heating rate</th>
                          <th className="pr-3 font-medium">Peak</th><th className="pr-3 font-medium">To peak</th><th className="font-medium">Firing time</th></tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {[...h.firings].reverse().map((f) => (
                          <tr key={f.id}>
                            <td className="py-1.5 pr-3 whitespace-nowrap">{formatDate(f.fired_on)}</td>
                            <td className="pr-3"><Link href={`/collections/${c.id}/kiln/${f.id}?tab=log`} className="hover:underline">{f.name}</Link>
                              <span className="text-muted"> · {f.firing_type}{f.cone ? `, cone ${f.cone}` : ""}</span>
                              {f.excluded && (
                                <span className="ml-1.5 rounded-full bg-brand-soft px-2 py-0.5 text-xs text-muted" data-excluded={f.excluded}>
                                  Left out: {STATS_EXCLUDED[f.excluded].toLowerCase()}
                                </span>
                              )}</td>
                            <td className="pr-3 tabular-nums">{f.rateF !== null ? `${Math.round(rateIn(f.rateF, h.unit))}${u}/h` : "–"}</td>
                            <td className="pr-3 tabular-nums">{deg(f.peakF) ?? "–"}</td>
                            <td className="pr-3 tabular-nums">{f.toPeak !== null ? formatDuration(f.toPeak) : "–"}</td>
                            <td className="tabular-nums">{f.minutes !== null ? formatDuration(f.minutes) : "–"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </div>
            );
          })}
        </section>
      )}

      <section id="edit" className="card scroll-mt-24 space-y-3">
        <h2 className="font-display text-xl font-bold">{editing ? `Edit ${editing.name}` : "Add a kiln"}</h2>
        <KilnForm key={editing?.id ?? "new"} collectionId={c.id} kiln={editing} />
        {editing && <Link href={`/collections/${c.id}/kilns`} className="text-sm text-muted hover:text-foreground">Cancel</Link>}
      </section>
    </div>
  );
}
