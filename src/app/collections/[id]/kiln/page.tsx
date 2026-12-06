import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { collectionRole, firingPresets, getCollection, presetSummary } from "@/lib/collections";
import { kilnLoads } from "@/lib/studios";
import { fullnessLabel, studioKilns } from "@/lib/kilns";
import { formatDate } from "@/components/projects/timeline";
import { createKilnLoad } from "@/app/studios/actions";
import { SubmitButton } from "@/components/form-bits";

export const metadata: Metadata = { title: "Kiln loads" };

/** A studio's kiln loads, and starting a new one. Owner and managers only. */
function loadSize(l: { pieces: number; fullness: number | null }) {
  const pieces = `${l.pieces} ${l.pieces === 1 ? "piece" : "pieces"}`;
  if (l.fullness === null) return pieces;
  return l.pieces ? `${pieces} · ${l.fullness}% full` : fullnessLabel(l.fullness);
}

export default async function KilnLoads({ params, searchParams }: PageProps<"/collections/[id]/kiln">) {
  const { id } = await params;
  const sp = await searchParams;
  const profile = await getCurrentProfile();
  if (!profile) redirect(`/sign-in?next=/collections/${id}/kiln`);
  const c = await getCollection(id);
  if (!c) notFound();
  const { canEdit } = await collectionRole(c, profile.id);
  if (!c.is_studio || !canEdit) redirect(`/collections/${id}`);
  const [loads, presets, kilns] = await Promise.all([kilnLoads(c.id), firingPresets(c.id), studioKilns(c.id)]);
  const activeKilns = kilns.filter((k) => !k.retired);
  const loading = loads.filter((l) => l.status === "loading");
  const fired = loads.filter((l) => l.status === "fired");

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <Link href={`/collections/${c.id}`} className="text-sm text-muted hover:text-foreground">← {c.name}</Link>
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="font-display text-3xl font-bold">Kiln loads</h1>
          <Link href={`/collections/${c.id}/kilns`} className="text-sm font-semibold text-brand hover:underline">
            {kilns.length ? `Kilns (${kilns.length})` : "Add your kilns"} →
          </Link>
        </div>
        <p className="mt-1 text-muted">
          Start a load, add your members&apos; pieces as they go in, and keep the firing log. Logging the shut-off marks it fired. Every piece gets the firing on its timeline,
          and each potter adds their photos and how it came out.
        </p>
      </div>
      {sp.deleted && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">Load deleted.</p>}
      {(sp.pick || sp.load_error) && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {sp.pick ? "Choose which firing it is." : "Couldn't start the load. Please try again."}
        </p>
      )}

      <section className="card space-y-4">
        <h2 className="font-display text-xl font-bold">Start a kiln load</h2>
        {presets.length === 0 ? (
          <p className="text-sm text-muted">
            First add the firings your kilns run, like a cone 04 bisque and a cone 6 glaze.{" "}
            <Link href={`/collections/${c.id}/firings/new`} className="font-semibold text-brand hover:underline">Add a studio firing</Link>
          </p>
        ) : (
          <form action={createKilnLoad} className="space-y-4">
            <input type="hidden" name="collection_id" value={c.id} />
            <fieldset className="space-y-2">
              <legend className="field-label">Which firing?</legend>
              {presets.map((p, i) => (
                <label key={p.id} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line px-3 py-2.5 has-[:checked]:border-brand has-[:checked]:bg-brand-soft">
                  <input type="radio" name="preset_id" value={p.id} defaultChecked={i === 0} className="mt-1 accent-[var(--color-brand)]" />
                  <span>
                    <span className="block font-medium">{p.name}</span>
                    <span className="block text-sm text-muted">{presetSummary(p)}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            {activeKilns.length > 0 && (
              <div>
                <label htmlFor="kiln_id" className="field-label">Kiln</label>
                <select id="kiln_id" name="kiln_id" defaultValue={activeKilns.length === 1 ? activeKilns[0].id : ""} className="field-input max-w-xs">
                  <option value="">Not set</option>
                  {activeKilns.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                </select>
              </div>
            )}
            <div>
              <label htmlFor="name" className="field-label">Name (optional)</label>
              <input id="name" name="name" maxLength={80} className="field-input" placeholder="e.g. Big kiln, Friday" />
              <p className="field-hint">Leave blank to use the firing&apos;s name.</p>
            </div>
            <SubmitButton className="btn-primary" pendingText="Starting…">Start loading</SubmitButton>
          </form>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">Being loaded <span className="text-base font-normal text-muted">{loading.length}</span></h2>
        {loading.length === 0 ? (
          <p className="text-sm text-muted">Nothing being loaded right now.</p>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {loading.map((l) => (
              <li key={l.id}>
                <Link href={`/collections/${c.id}/kiln/${l.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-brand-soft/50">
                  <span className="min-w-0">
                    <span className="block font-semibold">{l.name}</span>
                    <span className="block truncate text-sm text-muted">{presetSummary(l)}</span>
                  </span>
                  <span className="shrink-0 text-sm font-medium">{loadSize(l)} →</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {fired.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold">Fired</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {fired.map((l) => (
              <li key={l.id}>
                <Link href={`/collections/${c.id}/kiln/${l.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-brand-soft/50">
                  <span className="min-w-0">
                    <span className="block font-semibold">{l.name}</span>
                    <span className="block truncate text-sm text-muted">Fired {formatDate(l.fired_on!)} · {presetSummary(l)}</span>
                  </span>
                  <span className="shrink-0 text-sm text-muted">{loadSize(l)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
