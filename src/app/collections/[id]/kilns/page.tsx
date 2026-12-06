import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { collectionRole, getCollection } from "@/lib/collections";
import { kilnFiringCounts, kilnSummary, studioKilns } from "@/lib/kilns";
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
  const counts = await kilnFiringCounts(kilns);
  const editing = kilns.find((k) => k.id === sp.edit);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href={`/collections/${c.id}/kiln`} className="text-sm text-muted hover:text-foreground">← Kiln loads</Link>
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

      <section id="edit" className="card scroll-mt-24 space-y-3">
        <h2 className="font-display text-xl font-bold">{editing ? `Edit ${editing.name}` : "Add a kiln"}</h2>
        <KilnForm key={editing?.id ?? "new"} collectionId={c.id} kiln={editing} />
        {editing && <Link href={`/collections/${c.id}/kilns`} className="text-sm text-muted hover:text-foreground">Cancel</Link>}
      </section>
    </div>
  );
}
