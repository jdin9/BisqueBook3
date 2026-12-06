import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { firingOverview, type KilnLoad } from "@/lib/studios";
import { presetSummary } from "@/lib/collections";
import { fullnessLabel } from "@/lib/kilns";
import { formatDate } from "@/components/projects/timeline";

export const metadata: Metadata = { title: "Firing" };

function size(l: KilnLoad) {
  const pieces = `${l.pieces} ${l.pieces === 1 ? "piece" : "pieces"}`;
  if (l.fullness === null) return pieces;
  return l.pieces ? `${pieces} · ${l.fullness}% full` : fullnessLabel(l.fullness);
}

/** Everything about firing in one place: your studios' kiln loads and your pieces waiting in a kiln. */
export default async function FiringPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/sign-in?next=/firing");
  const { studios, inKiln } = await firingOverview(profile.id);
  const managed = studios.filter((s) => s.manages);
  const memberOf = studios.filter((s) => !s.manages);

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold">Firing</h1>
        <p className="mt-1 text-muted">Kiln loads, firing logs and your pieces waiting to be fired.</p>
      </div>

      {inKiln.length > 0 && (
        <section className="space-y-3" data-in-kiln>
          <h2 className="font-display text-xl font-bold">Your pieces in the kiln</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {inKiln.map((p) => (
              <li key={`${p.project_id}-${p.load}`}>
                <Link href={`/projects/${p.project_id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-brand-soft/50">
                  <span className="min-w-0 truncate font-semibold">{p.title}</span>
                  <span className="shrink-0 text-sm text-muted">{p.load} · {p.studio}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {managed.map((s) => (
        <section key={s.id} className="space-y-3" data-studio={s.name}>
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="font-display text-xl font-bold">{s.name}</h2>
            <div className="flex gap-4 text-sm font-semibold">
              <Link href={`/collections/${s.id}/kilns`} className="text-brand hover:underline">Kilns</Link>
              <Link href={`/collections/${s.id}/kiln`} className="text-brand hover:underline">All loads →</Link>
            </div>
          </div>
          {s.loading.length === 0 ? (
            <div className="card flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted">Nothing being loaded right now.</p>
              <Link href={`/collections/${s.id}/kiln`} className="btn-primary text-sm">Start a load</Link>
            </div>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
              {s.loading.map((l) => (
                <li key={l.id}>
                  <Link href={`/collections/${s.id}/kiln/${l.id}?tab=log`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-brand-soft/50">
                    <span className="min-w-0">
                      <span className="block font-semibold">{l.name} <span className="ml-1 rounded-full bg-gold/30 px-2 py-0.5 text-xs font-semibold text-brand-dark">Being loaded</span></span>
                      <span className="block truncate text-sm text-muted">{presetSummary(l)}</span>
                    </span>
                    <span className="shrink-0 text-sm font-medium">{size(l)} →</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {s.recent.length > 0 && (
            <ul className="space-y-1 text-sm">
              {s.recent.map((l) => (
                <li key={l.id}>
                  <Link href={`/collections/${s.id}/kiln/${l.id}`} className="text-muted hover:text-foreground">
                    Fired {formatDate(l.fired_on!)}: <span className="font-medium text-foreground">{l.name}</span> · {size(l)}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}

      {memberOf.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-display text-xl font-bold">{managed.length ? "Other studios" : "Your studios"}</h2>
          <p className="text-sm text-muted">
            The owner and managers of these studios load and log the kilns. When they fire your pieces, the firing shows up on each piece.
          </p>
          <ul className="flex flex-wrap gap-2">
            {memberOf.map((s) => (
              <li key={s.id}><Link href={`/collections/${s.id}`} className="inline-block rounded-full border border-line bg-surface px-3 py-1.5 text-sm font-medium hover:border-brand">{s.name}</Link></li>
            ))}
          </ul>
        </section>
      )}

      {studios.length === 0 && (
        <div className="card space-y-3">
          <p className="font-semibold">Firing is done through a studio.</p>
          <p className="text-sm text-muted">
            Join your studio with its code, or turn one of your collections into a studio (in its settings) to keep kiln loads and firing logs.
            Firings of your own pieces go on each piece&apos;s timeline under Projects.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link href="/join" className="btn-primary text-sm">Join a studio</Link>
            <Link href="/collections" className="btn-secondary text-sm">Your collections</Link>
          </div>
        </div>
      )}
    </div>
  );
}
