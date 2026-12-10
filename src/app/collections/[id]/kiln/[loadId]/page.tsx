import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { collectionRole, getCollection, presetSummary } from "@/lib/collections";
import { getKilnLoad, loadCandidates, studioPeople, type LoadPiece } from "@/lib/studios";
import { formatDate } from "@/components/projects/timeline";
import { addToKilnLoad, deleteKilnLoad, removeFromKilnLoad, reportProblems } from "@/app/studios/actions";
import { KILN_PROBLEMS, problemList } from "@/lib/kiln-problems";
import { ConfirmButton } from "@/components/confirm-button";
import { PhotoField } from "@/components/projects/photo-field";
import { FiringChart } from "@/components/studios/kiln-charts";
import { SubmitButton } from "@/components/form-bits";
import { type Unit, unitSign, CONE_RESULTS, EVENT_LABELS, FULLNESS, firingLog, formatDay, formatDuration, formatTime, fullnessLabel, studioKilns, switchSettings } from "@/lib/kilns";
import { deleteCone, deleteFiringPhoto, deleteLogEntry, setLoadKiln, setLoadStats } from "@/app/studios/kiln-actions";
import { ConeForm, FiringPhotoForm, LogEntryForm } from "@/components/studios/firing-log-forms";

export const metadata: Metadata = { title: "Kiln load" };

function Thumb({ p }: { p: LoadPiece }) {
  return (
    <div className="relative aspect-square overflow-hidden rounded-xl bg-brand-soft">
      {p.photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- storage URLs
        <img src={p.photo} alt="" loading="lazy" className="size-full object-cover" />
      ) : (
        <span className="flex size-full items-center justify-center text-xs text-muted">No photo</span>
      )}
    </div>
  );
}

function Caption({ p }: { p: LoadPiece }) {
  return (
    <>
      <span className="mt-1.5 block truncate text-sm font-medium">{p.title}</span>
      <span className="block truncate text-xs text-muted">{p.owner.display_name ?? `@${p.owner.username}`} · {p.stage}</span>
    </>
  );
}

/** One kiln load: what's in it, adding members' pieces, and firing it. */
export default async function KilnLoadPage({ params, searchParams }: PageProps<"/collections/[id]/kiln/[loadId]">) {
  const { id, loadId } = await params;
  const sp = await searchParams;
  const here = `/collections/${id}/kiln/${loadId}`;
  const profile = await getCurrentProfile();
  if (!profile) redirect(`/sign-in?next=${here}`);
  const c = await getCollection(id);
  if (!c) notFound();
  const { canEdit } = await collectionRole(c, profile.id);
  if (!canEdit) redirect(`/collections/${id}`);
  const load = await getKilnLoad(loadId);
  if (!load || load.collection_id !== c.id) notFound();

  const loading = load.status === "loading";
  const tab = sp.tab === "log" ? "log" : "pieces";
  const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  const q = str(sp.q).slice(0, 80);
  const potter = /^[0-9a-f-]{36}$/i.test(str(sp.potter)) ? str(sp.potter) : "";
  const finished = sp.finished === "1";
  const [log, kilns] = tab === "log" ? await Promise.all([firingLog(load.id), studioKilns(c.id)]) : [null, []];
  const kiln = kilns.find((k) => k.id === load.kiln_id) ?? null;
  // The temperature chart: timed readings in the log's usual unit, other entries on the time line.
  const chart = (() => {
    if (!log) return null;
    const timed = log.events.filter((e) => e.elapsed !== null);
    const temps = timed.filter((e) => e.temperature !== null);
    if (temps.length < 2) return null;
    const unit: Unit = temps.filter((e) => e.temperature_unit === "celsius").length > temps.length / 2 ? "celsius" : "fahrenheit";
    const conv = (v: number, u: string | null) => Math.round(u === unit || (!u && unit === "fahrenheit") ? v : u === "celsius" ? (v * 9) / 5 + 32 : ((v - 32) * 5) / 9);
    const label = (e: (typeof timed)[number]) =>
      e.kind === "switch" ? `Switch: ${e.switch_name && e.switch_name !== "All" ? `${e.switch_name} → ` : "All → "}${e.switch_setting}`
      : e.kind === "temperature" ? "Reading" : `${EVENT_LABELS[e.kind]}${e.note ? `: ${e.note}` : ""}`;
    return {
      unit: unitSign(unit),
      readings: temps.map((e) => ({ t: e.elapsed!, v: conv(e.temperature!, e.temperature_unit), time: formatTime(e.at) })),
      events: timed.filter((e) => e.temperature === null || e.kind === "shutoff").filter((e) => e.kind !== "note" && e.kind !== "temperature")
        .map((e) => ({ t: e.elapsed!, label: label(e), time: formatTime(e.at) })),
    };
  })();
  const adding = loading || sp.add === "1";
  const [candidates, people] = adding && tab === "pieces"
    ? await Promise.all([loadCandidates(load, { q, potter, finished }), studioPeople(c.id, c.owner.id, c.editors.map((e) => e.id))])
    : [[], []];
  // Once fired, "ready" says nothing (pieces have moved on), so they're all listed together.
  const marked = candidates.filter((p) => p.markedReady);
  const unmarked = candidates.filter((p) => !p.markedReady);
  const ready = loading ? unmarked.filter((p) => p.ready[load.firing_type]) : [];
  const others = loading ? unmarked.filter((p) => !p.ready[load.firing_type]) : unmarked;
  const filterQs = new URLSearchParams({ ...(q && { q }), ...(potter && { potter }), ...(finished && { finished: "1" }) }).toString();
  const kind = load.firing_type === "bisque" ? "bisque" : "glaze";
  const problemCounts = new Map<string, number>();
  for (const p of load.items) for (const x of problemList(p.problems ?? [])) problemCounts.set(x, (problemCounts.get(x) ?? 0) + 1);
  const problemSummary = [...problemCounts].map(([x, n]) => `${x.toLowerCase()} (${n})`).join(", ");

  const pickGrid = (list: LoadPiece[]) => (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
      {list.map((p) => (
        <li key={p.id}>
          <label className="block cursor-pointer" data-candidate={p.title}>
            <input type="checkbox" name="project_id" value={p.id} className="peer sr-only" />
            <span className="block rounded-xl ring-brand ring-offset-2 transition peer-checked:ring-4 peer-focus-visible:ring-2">
              <Thumb p={p} />
            </span>
            <Caption p={p} />
            {p.inLoad && <span className="block truncate text-xs font-medium text-amber-700">Already in {p.inLoad.name}</span>}
          </label>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-8">
      <Link href={`/collections/${c.id}/kiln`} className="text-sm text-muted hover:text-foreground">← Kiln loads</Link>

      <section className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">{load.name}</h1>
          <p className="mt-1 text-muted">{presetSummary(load)}</p>
          <p className="mt-1 text-sm">
            {loading ? (
              <span className="rounded-full bg-gold/30 px-2.5 py-0.5 font-semibold text-brand-dark">Being loaded</span>
            ) : (
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-800">Fired {formatDate(load.fired_on!)}</span>
            )}
            <span className="ml-2 text-muted">
              {load.items.length} {load.items.length === 1 ? "piece" : "pieces"} on the site
              {load.fullness !== null && <> · {fullnessLabel(load.fullness).toLowerCase()}</>}
            </span>
          </p>
          {!loading && (
            <form action={setLoadStats} className="mt-3 flex flex-wrap items-center gap-2 text-sm" data-load-stats={load.stats_excluded ?? "counted"}>
              <input type="hidden" name="collection_id" value={c.id} />
              <input type="hidden" name="load_id" value={load.id} />
              <label htmlFor="stats_excluded" className="text-muted">Kiln stats:</label>
              <select id="stats_excluded" name="stats_excluded" defaultValue={load.stats_excluded ?? ""} className="field-input w-auto py-1.5 text-sm">
                <option value="">Count this firing</option>
                <option value="ended_early">Leave out: ended early</option>
                <option value="not_real">Leave out: not a real firing</option>
              </select>
              <SubmitButton className="btn-secondary px-3 py-1.5 text-sm" pendingText="Saving…">Save</SubmitButton>
            </form>
          )}
          {sp.stats_saved && (
            <p role="status" className="mt-2 text-sm text-emerald-800">
              {load.stats_excluded === "ended_early"
                ? "Saved. Left out of Kiln health (it still counts as a firing for the elements)."
                : load.stats_excluded === "not_real"
                  ? "Saved. Left out of Kiln health and the firing counts. The pieces keep the firing on their timelines."
                  : "Saved. This firing counts in the kiln stats."}
            </p>
          )}
          {sp.stats_error && <p role="alert" className="mt-2 text-sm text-red-700">Couldn&apos;t save that. Please try again.</p>}
        </div>
        <form action={deleteKilnLoad}>
          <input type="hidden" name="collection_id" value={c.id} />
          <input type="hidden" name="load_id" value={load.id} />
          <ConfirmButton
            message={loading
              ? "Delete this load? Nothing has been fired; the pieces stay as they are."
              : "Delete this firing? It comes off every piece's timeline, along with its firing log, cones and photos. Pieces whose potter already added photos, notes or results keep their firing step. This can't be undone."}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-red-300 bg-red-50 px-5 py-2.5 text-sm font-semibold text-red-700 transition hover:border-red-500 hover:bg-red-100 disabled:opacity-60">
            <span aria-hidden>🗑</span>
            {loading ? "Delete this load" : "Delete this firing"}
          </ConfirmButton>
        </form>
      </section>

      <nav aria-label="Kiln load" className="flex gap-1 border-b border-line">
        {([["pieces", `Pieces ${load.items.length}`], ["log", "Firing log"]] as const).map(([k, l]) => (
          <Link key={k} href={k === "pieces" ? here : `${here}?tab=log`} scroll={false} aria-current={tab === k ? "page" : undefined}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold sm:text-base ${tab === k ? "border-brand text-brand-dark" : "border-transparent text-muted hover:text-foreground"}`}>
            {l}
          </Link>
        ))}
      </nav>

      {sp.fired && (
        <p role="status" className="rounded-lg bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          🔥 Fired.{" "}
          {sp.fired === "0" ? "None of its pieces are on the site, so no one's timeline changed." : <>The firing is now on {sp.fired === "1" ? "that piece's" : `all ${sp.fired} pieces'`} timelines, and each potter can add their photos and how it came out. Anything go wrong? Use &ldquo;Report a problem&rdquo; under a piece below.</>}
        </p>
      )}
      {sp.added && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">{loading ? "Added to the load." : `Added to this firing: ${sp.added} ${sp.added === "1" ? "piece" : "pieces"}, each with the firing on its timeline.`}</p>}
      {sp.delete_error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-800">Couldn&apos;t delete this firing. Please try again.</p>}
      {sp.add_error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-800">Couldn&apos;t add those. Only pieces by studio members can go in.</p>}

      {tab === "pieces" && (
        <>
      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">In this load <span className="text-base font-normal text-muted">{load.items.length}</span></h2>
        {sp.reported && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">Saved. The potter sees it on their piece.</p>}
        {sp.problem_error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-800">{sp.problem_error === "uploading" ? "Wait for the photos to finish uploading, then save." : "Couldn't save that. Please try again."}</p>}
        {loading && load.items.length > 0 && (
          <p className="text-sm text-muted">
            When the kiln&apos;s done, log the shut-off on the <Link href={`${here}?tab=log`} className="font-semibold text-brand hover:underline">Firing log</Link>.
            That marks the load fired, puts the firing on every piece&apos;s timeline, and lets you report problems (glaze ran, stuck to a shelf…) here.
          </p>
        )}
        {!loading && (problemSummary ? (
          <p className="rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-800" data-problem-summary>Problems: {problemSummary}</p>
        ) : (
          <p className="text-sm text-muted">Anything go wrong? Tap &ldquo;Report a problem&rdquo; under a piece: glaze ran, stuck to a shelf or cookie, and so on.</p>
        ))}
        {load.items.length === 0 ? (
          <p className="card text-sm text-muted">Nothing in it yet. Pick pieces below as they go into the kiln, or skip it: you can just log how full the kiln was on the Firing log.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4" id="in-load">
            {load.items.map((p) => (
              <li key={p.id} id={`piece-${p.id}`} data-in-load={p.title} className="scroll-mt-24">
                <Link href={`/projects/${p.id}`} className="block hover:opacity-90"><Thumb p={p} /></Link>
                <Caption p={p} />
                {loading && (
                  <form action={removeFromKilnLoad}>
                    <input type="hidden" name="load_id" value={load.id} />
                    <input type="hidden" name="project_id" value={p.id} />
                    <input type="hidden" name="next" value={`${here}${filterQs ? `?${filterQs}` : ""}`} />
                    <SubmitButton className="text-xs text-muted hover:text-red-700" pendingText="…">Take out</SubmitButton>
                  </form>
                )}
                {!loading && (p.problems?.length || p.problem_note || p.problem_photos?.length) ? (
                  <div className="mt-1 space-y-0.5" data-problems>
                    {problemList(p.problems ?? []).map((x) => (
                      <span key={x} className="mr-1 inline-block rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-800">{x}</span>
                    ))}
                    {p.problem_note && <p className="text-xs text-muted">{p.problem_note}</p>}
                    {!!p.problem_photos?.length && (
                      <div className="flex flex-wrap gap-1 pt-0.5" data-problem-photos>
                        {p.problem_photos.map((ph) => (
                          <a key={ph.id} href={ph.url} target="_blank" rel="noopener noreferrer">
                            {/* eslint-disable-next-line @next/next/no-img-element -- storage URLs */}
                            <img src={ph.url} alt="Problem photo" loading="lazy" className="size-12 rounded-lg object-cover" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                ) : null}
                {!loading && (
                  <details key={`${(p.problems ?? []).join()}|${p.problem_note ?? ""}|${(p.problem_photos ?? []).map((x) => x.id).join()}`} className="mt-1 text-sm">
                    <summary className="cursor-pointer text-xs font-semibold text-brand">
                      {p.problems?.length || p.problem_note || p.problem_photos?.length ? "Change problems" : "Report a problem"}
                    </summary>
                    <form action={reportProblems} className="mt-2 space-y-1.5 rounded-xl border border-line bg-surface p-3" aria-label={`Problems with ${p.title}`}>
                      <input type="hidden" name="collection_id" value={c.id} />
                      <input type="hidden" name="load_id" value={load.id} />
                      <input type="hidden" name="project_id" value={p.id} />
                      {Object.entries(KILN_PROBLEMS).map(([k, label]) => (
                        <label key={k} className="flex items-center gap-2 text-xs">
                          <input type="checkbox" name="problem" value={k} defaultChecked={p.problems?.includes(k)} className="size-4 accent-[var(--color-brand)]" />
                          {label}
                        </label>
                      ))}
                      <input name="problem_note" maxLength={300} defaultValue={p.problem_note ?? ""} aria-label="What happened"
                        placeholder="What happened (optional)" className="field-input px-2 py-1 text-xs" />
                      <PhotoField userId={profile.id} existing={p.problem_photos ?? []} label="Photos (optional)" hint="Show what happened." />
                      <SubmitButton className="btn-secondary px-3 py-1 text-xs" pendingText="Saving…">Save</SubmitButton>
                    </form>
                  </details>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {!loading && !adding && (
        <div className="card flex flex-wrap items-center justify-between gap-3" id="add">
          <p className="text-sm text-muted">Forgot some? Pieces added now get this firing on their timeline, dated {formatDate(load.fired_on!)}.</p>
          <Link href={`${here}?add=1#add`} className="btn-secondary text-sm">Add pieces to this firing</Link>
        </div>
      )}

      {adding && (
        <section className="space-y-4" id="add">
          <div>
            <h2 className="font-display text-xl font-bold">{loading ? "Add pieces" : "Add pieces to this firing"}</h2>
            <p className="text-sm text-muted">
              {loading
                ? <>Only pieces by people in {c.name}. Tap the ones going in, then add them.</>
                : <>Only pieces by people in {c.name}. Each one you add gets this firing on its timeline, dated {formatDate(load.fired_on!)}. Its potter can remove the step if it&apos;s wrong.</>}
            </p>
          </div>
          <form method="get" action={`${here}#add`} className="flex flex-wrap items-end gap-3">
            {!loading && <input type="hidden" name="add" value="1" />}
            <div className="min-w-40 flex-1">
              <label htmlFor="q" className="field-label">Search titles</label>
              <input id="q" name="q" type="search" defaultValue={q} className="field-input" placeholder="Mug, bowl…" />
            </div>
            <div>
              <label htmlFor="potter" className="field-label">Potter</label>
              <select id="potter" name="potter" defaultValue={potter} className="field-input">
                <option value="">Everyone</option>
                {people.map((p) => <option key={p.id} value={p.id}>{p.display_name ?? `@${p.username}`}</option>)}
              </select>
            </div>
            <label className="flex items-center gap-2 pb-2.5 text-sm">
              <input type="checkbox" name="finished" value="1" defaultChecked={finished} className="size-4 accent-[var(--color-brand)]" />
              Include finished pieces
            </label>
            <button className="btn-secondary text-sm">Show</button>
          </form>

          {candidates.length === 0 ? (
            <p className="card text-sm text-muted">
              {q || potter ? "No pieces match." : "No pieces in progress from your members yet. They show up here once members start projects."}
            </p>
          ) : (
            <form action={addToKilnLoad} className="space-y-6">
              <input type="hidden" name="collection_id" value={c.id} />
              <input type="hidden" name="load_id" value={load.id} />
              <input type="hidden" name="back" value={filterQs ? `?${filterQs}` : ""} />
              {marked.length > 0 && (
                <div className="space-y-2" data-group="marked">
                  <h3 className="font-semibold">🔥 Marked ready to fire <span className="font-normal text-muted">{marked.length}</span></h3>
                  <p className="text-sm text-muted">Their potters say these are ready to go in.</p>
                  {pickGrid(marked)}
                </div>
              )}
              {ready.length > 0 && (
                <div className="space-y-2" data-group="ready">
                  <h3 className="font-semibold">{marked.length ? "Also looks ready" : "Ready"} for a {kind} firing <span className="font-normal text-muted">{ready.length}</span></h3>
                  {pickGrid(ready)}
                </div>
              )}
              {others.length > 0 && (
                <details open={ready.length === 0 && marked.length === 0} className="space-y-2">
                  <summary className="cursor-pointer font-semibold">{loading ? "Other pieces" : "Members' pieces"} <span className="font-normal text-muted">{others.length}</span></summary>
                  <div className="pt-2">{pickGrid(others)}</div>
                </details>
              )}
              <div className="sticky bottom-3 z-10">
                <SubmitButton className="btn-primary shadow-lg" pendingText="Adding…">{loading ? "Add selected to the load" : "Add selected to this firing"}</SubmitButton>
              </div>
            </form>
          )}
        </section>
      )}

        </>
      )}

      {tab === "log" && log && (
        <div className="space-y-8">
          <section className="card space-y-3">
            <div className="flex flex-wrap items-end gap-3">
              <form action={setLoadKiln} className="flex flex-wrap items-end gap-2">
                <input type="hidden" name="collection_id" value={c.id} />
                <input type="hidden" name="load_id" value={load.id} />
                <div>
                  <label htmlFor="kiln_id" className="field-label">Kiln</label>
                  <select id="kiln_id" name="kiln_id" defaultValue={load.kiln_id ?? ""} className="field-input">
                    <option value="">Not set</option>
                    {kilns.filter((k) => !k.retired || k.id === load.kiln_id).map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="fullness" className="field-label">How full</label>
                  <select id="fullness" name="fullness" defaultValue={load.fullness ?? ""} className="field-input">
                    <option value="">Not set</option>
                    {FULLNESS.map((n) => <option key={n} value={n}>{fullnessLabel(n)}</option>)}
                  </select>
                </div>
                <SubmitButton className="btn-secondary text-sm" pendingText="…">Save</SubmitButton>
              </form>
              <Link href={`/collections/${c.id}/kilns`} className="pb-2.5 text-sm text-muted hover:text-foreground">
                {kilns.length ? "Manage kilns" : "Add your kilns"}
              </Link>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4" data-log-summary>
              <div><dt className="text-muted">Started</dt><dd className="font-semibold">{log.started ? formatTime(log.started, true) : "Not yet"}</dd></div>
              <div><dt className="text-muted">Shut off</dt><dd className="font-semibold">{log.shutoff ? (log.shutoffTimeUnknown ? `${formatDay(log.shutoff)}, time unknown` : formatTime(log.shutoff, true)) : "Not yet"}</dd></div>
              <div><dt className="text-muted">{log.shutoff ? "Firing time" : "So far"}</dt><dd className="font-semibold">{log.minutes !== null && !(log.minutesAtLeast && log.minutes === 0) ? `${log.minutesAtLeast ? "At least " : ""}${formatDuration(log.minutes)}` : "–"}</dd></div>
              <div><dt className="text-muted">Highest reading</dt><dd className="font-semibold">{log.peak ? `${log.peak.temperature}°${log.peak.unit === "celsius" ? "C" : "F"}` : "–"}</dd></div>
            </dl>
            {problemSummary && (
              <p className="text-sm text-red-800">
                Problems found: {problemSummary}. <Link href={here} className="font-semibold underline">See the pieces</Link>
              </p>
            )}
          </section>

          <section className="card space-y-3">
            <h2 className="font-display text-xl font-bold">Add to the log</h2>
            {loading && (
              <p className="text-sm text-muted">Logging the shut-off marks the load fired: the {load.firing_type === "bisque" ? "bisque" : "glaze"} firing goes on every piece&apos;s timeline.</p>
            )}
            <LogEntryForm collectionId={c.id} loadId={load.id} switches={kiln?.switches ?? []} switchKind={kiln?.switch_kind ?? null}
              settings={switchSettings(kiln)} started={!!log.started} />
          </section>

          {chart && (
            <section className="card space-y-2" id="chart">
              <h2 className="font-display text-xl font-bold">Temperature</h2>
              <p className="text-xs text-muted">Diamonds on the time line are switch changes, venting and the shut-off. Hover or tap for details.</p>
              <FiringChart {...chart} type={load.firing_type} />
            </section>
          )}

          <section id="log" className="scroll-mt-24 space-y-3">
            <h2 className="font-display text-xl font-bold">Log <span className="text-base font-normal text-muted">{log.events.length}</span></h2>
            {log.events.length === 0 ? (
              <p className="text-sm text-muted">Nothing logged yet. Start with &ldquo;Started&rdquo; when you turn the kiln on.</p>
            ) : (
              <ol className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
                {log.events.map((e) => (
                  <li key={e.id} className="flex items-start gap-3 px-4 py-2.5" data-event={e.kind}>
                    <div className="w-24 shrink-0 text-sm">
                      {e.time_unknown ? (
                        <span className="block font-semibold">{formatDay(e.at)}<span className="block text-xs font-normal text-muted">time unknown</span></span>
                      ) : (
                        <span className="block font-semibold tabular-nums">{formatTime(e.at)}</span>
                      )}
                      {e.elapsed !== null && e.elapsed > 0 && <span className="block text-xs text-muted">+{formatDuration(e.elapsed)}</span>}
                    </div>
                    <div className="min-w-0 flex-1 text-sm">
                      <span className="font-medium">{EVENT_LABELS[e.kind]}</span>
                      {e.kind === "switch" && <span>: {e.switch_name && e.switch_name !== "All" ? `${e.switch_name} → ` : e.switch_name === "All" ? "All → " : ""}{e.switch_setting}</span>}
                      {e.temperature !== null && <span>: {e.temperature}°{e.temperature_unit === "celsius" ? "C" : "F"}</span>}
                      {e.rate !== null && (
                        <span className="ml-2 text-xs text-muted" title="Change since the previous reading">
                          {e.rate >= 0 ? "+" : ""}{e.rate}°/h
                        </span>
                      )}
                      {e.note && <span className="block text-muted">{e.note}</span>}
                    </div>
                    <form action={deleteLogEntry}>
                      <input type="hidden" name="collection_id" value={c.id} />
                      <input type="hidden" name="load_id" value={load.id} />
                      <input type="hidden" name="event_id" value={e.id} />
                      <ConfirmButton message="Delete this entry?" className="text-xs text-muted hover:text-red-700">Delete</ConfirmButton>
                    </form>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section id="cones" className="scroll-mt-24 space-y-3">
            <h2 className="font-display text-xl font-bold">Witness cones</h2>
            {log.cones.length > 0 && (
              <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
                {log.cones.map((w) => (
                  <li key={w.id} className="flex items-start justify-between gap-3 px-4 py-2.5 text-sm" data-cone={w.cone}>
                    <span>
                      <span className="font-semibold">{w.position ? `${w.position}: ` : ""}cone {w.cone}</span> · {CONE_RESULTS[w.result]}
                      {w.note && <span className="block text-muted">{w.note}</span>}
                    </span>
                    <form action={deleteCone}>
                      <input type="hidden" name="collection_id" value={c.id} />
                      <input type="hidden" name="load_id" value={load.id} />
                      <input type="hidden" name="cone_id" value={w.id} />
                      <ConfirmButton message="Delete this cone result?" className="text-xs text-muted hover:text-red-700">Delete</ConfirmButton>
                    </form>
                  </li>
                ))}
              </ul>
            )}
            <div className="card"><ConeForm collectionId={c.id} loadId={load.id} defaultCone={load.cone ?? ""} /></div>
          </section>

          <section id="photos" className="scroll-mt-24 space-y-3">
            <h2 className="font-display text-xl font-bold">Photos</h2>
            {log.photos.length > 0 && (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {log.photos.map((ph) => (
                  <li key={ph.id} className="space-y-1">
                    <a href={ph.url} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element -- storage URLs */}
                      <img src={ph.url} alt={ph.caption ?? "Firing photo"} loading="lazy" className="aspect-square w-full rounded-xl object-cover" />
                    </a>
                    {ph.caption && <p className="text-xs text-muted">{ph.caption}</p>}
                    <form action={deleteFiringPhoto}>
                      <input type="hidden" name="collection_id" value={c.id} />
                      <input type="hidden" name="load_id" value={load.id} />
                      <input type="hidden" name="photo_id" value={ph.id} />
                      <ConfirmButton message="Delete this photo?" className="text-xs text-muted hover:text-red-700">Delete</ConfirmButton>
                    </form>
                  </li>
                ))}
              </ul>
            )}
            <div className="card"><FiringPhotoForm collectionId={c.id} loadId={load.id} userId={profile.id} /></div>
          </section>
        </div>
      )}
    </div>
  );
}
