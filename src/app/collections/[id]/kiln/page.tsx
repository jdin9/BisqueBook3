import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { collectionRole, firingPresets, getCollection, presetSummary } from "@/lib/collections";
import { kilnLoads } from "@/lib/studios";
import { fullnessLabel, studioKilns } from "@/lib/kilns";
import { formatDate } from "@/components/projects/timeline";
import { StartLoadForm } from "@/components/projects/project-forms";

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
      {sp.deleted && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
        Deleted.{Number(sp.kept) > 0 && ` ${sp.kept} ${sp.kept === "1" ? "piece keeps its" : "pieces keep their"} firing step, because the potter had already added photos, notes or results to it.`}
      </p>}

      <section className="card space-y-4">
        <h2 className="font-display text-xl font-bold">Start a kiln load</h2>
        {presets.length === 0 && (
          <p className="text-sm text-muted">
            Tip: add the firings your kilns usually run, like a cone 04 bisque and a cone 6 glaze, to start loads in one tap.{" "}
            <Link href={`/collections/${c.id}?tab=kilns`} className="font-semibold text-brand hover:underline">Add firings to your kilns</Link>
          </p>
        )}
        <StartLoadForm collectionId={c.id} presets={presets.map((p) => ({ id: p.id, name: p.name, summary: presetSummary(p), kiln_id: p.kiln_id }))}
          kilns={activeKilns.map((k) => ({ id: k.id, name: k.name }))} />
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
