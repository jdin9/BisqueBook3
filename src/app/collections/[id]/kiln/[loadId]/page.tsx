import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { collectionRole, getCollection, presetSummary } from "@/lib/collections";
import { getKilnLoad, loadCandidates, studioPeople, type LoadPiece } from "@/lib/studios";
import { formatDate } from "@/components/projects/timeline";
import { addToKilnLoad, deleteKilnLoad, fireKilnLoad, removeFromKilnLoad } from "@/app/studios/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { SubmitButton } from "@/components/form-bits";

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
  const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  const q = str(sp.q).slice(0, 80);
  const potter = /^[0-9a-f-]{36}$/i.test(str(sp.potter)) ? str(sp.potter) : "";
  const finished = sp.finished === "1";
  const [candidates, people] = loading
    ? await Promise.all([loadCandidates(load, { q, potter, finished }), studioPeople(c.id, c.owner.id, c.editors.map((e) => e.id))])
    : [[], []];
  const ready = candidates.filter((p) => p.ready[load.firing_type]);
  const others = candidates.filter((p) => !p.ready[load.firing_type]);
  const filterQs = new URLSearchParams({ ...(q && { q }), ...(potter && { potter }), ...(finished && { finished: "1" }) }).toString();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Toronto" });
  const kind = load.firing_type === "bisque" ? "bisque" : "glaze";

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
            <span className="ml-2 text-muted">{load.items.length} {load.items.length === 1 ? "piece" : "pieces"}</span>
          </p>
        </div>
      </section>

      {sp.fired && (
        <p role="status" className="rounded-lg bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          🔥 Fired. The firing is now on {sp.fired === "1" ? "that piece's" : `all ${sp.fired} pieces'`} timelines, and each potter can add their photos and how it came out.
        </p>
      )}
      {sp.added && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">Added to the load.</p>}
      {sp.add_error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-800">Couldn&apos;t add those. Only pieces by studio members can go in.</p>}
      {sp.fire_error && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {sp.fire_error === "date" ? "Choose the day it was fired (not in the future)." : "Couldn't fire the load. Please try again."}
        </p>
      )}

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">In this load <span className="text-base font-normal text-muted">{load.items.length}</span></h2>
        {load.items.length === 0 ? (
          <p className="card text-sm text-muted">Nothing in it yet. Pick pieces below as they go into the kiln.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4" id="in-load">
            {load.items.map((p) => (
              <li key={p.id} data-in-load={p.title}>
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
              </li>
            ))}
          </ul>
        )}
      </section>

      {loading && load.items.length > 0 && (
        <section className="card space-y-3 border-brand">
          <h2 className="font-display text-xl font-bold">Fire it</h2>
          <p className="text-sm text-muted">
            When the kiln&apos;s done, fire the load: a {kind} firing goes on all {load.items.length} pieces&apos; timelines.
            You can&apos;t undo this here; potters can remove the step from their own piece.
          </p>
          <form action={fireKilnLoad} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="collection_id" value={c.id} />
            <input type="hidden" name="load_id" value={load.id} />
            <div>
              <label htmlFor="fired_on" className="field-label">Fired on</label>
              <input id="fired_on" type="date" name="fired_on" defaultValue={today} max={today} required className="field-input" />
            </div>
            <ConfirmButton message={`Fire ${load.items.length} ${load.items.length === 1 ? "piece" : "pieces"}? The firing goes on each piece's timeline.`}
              className="btn-primary">🔥 Fire {load.items.length} {load.items.length === 1 ? "piece" : "pieces"}</ConfirmButton>
          </form>
        </section>
      )}

      {loading && (
        <section className="space-y-4" id="add">
          <div>
            <h2 className="font-display text-xl font-bold">Add pieces</h2>
            <p className="text-sm text-muted">Only pieces by people in {c.name}. Tap the ones going in, then add them.</p>
          </div>
          <form method="get" action={`${here}#add`} className="flex flex-wrap items-end gap-3">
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
              {ready.length > 0 && (
                <div className="space-y-2">
                  <h3 className="font-semibold">Ready for a {kind} firing <span className="font-normal text-muted">{ready.length}</span></h3>
                  {pickGrid(ready)}
                </div>
              )}
              {others.length > 0 && (
                <details open={ready.length === 0} className="space-y-2">
                  <summary className="cursor-pointer font-semibold">Other pieces <span className="font-normal text-muted">{others.length}</span></summary>
                  <div className="pt-2">{pickGrid(others)}</div>
                </details>
              )}
              <div className="sticky bottom-3 z-10">
                <SubmitButton className="btn-primary shadow-lg" pendingText="Adding…">Add selected to the load</SubmitButton>
              </div>
            </form>
          )}
        </section>
      )}

      {loading && (
        <form action={deleteKilnLoad} className="border-t border-line pt-4">
          <input type="hidden" name="collection_id" value={c.id} />
          <input type="hidden" name="load_id" value={load.id} />
          <ConfirmButton message="Delete this load? Nothing has been fired; the pieces stay as they are." className="text-sm text-muted hover:text-red-700">
            Delete this load
          </ConfirmButton>
        </form>
      )}
    </div>
  );
}
