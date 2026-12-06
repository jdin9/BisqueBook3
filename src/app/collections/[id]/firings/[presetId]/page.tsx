import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { collectionRole, firingPresets, getCollection } from "@/lib/collections";
import { FiringPresetForm } from "@/components/projects/project-forms";
import { studioKilns } from "@/lib/kilns";

export const metadata: Metadata = { title: "Edit studio firing" };

export default async function EditFiringPreset({ params }: PageProps<"/collections/[id]/firings/[presetId]">) {
  const { id, presetId } = await params;
  const profile = await getCurrentProfile();
  if (!profile) redirect(`/sign-in?next=/collections/${id}/firings/${presetId}`);
  const c = await getCollection(id);
  if (!c) notFound();
  const { canEdit } = await collectionRole(c, profile.id);
  if (!canEdit) redirect(`/collections/${id}`);
  const preset = (await firingPresets(c.id)).find((p) => p.id === presetId);
  if (!preset) notFound();
  const kilns = c.is_studio ? (await studioKilns(c.id)).filter((k) => !k.retired || k.id === preset.kiln_id) : [];

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href={`/collections/${c.id}?tab=firings`} className="text-sm text-muted hover:text-foreground">← {c.name}</Link>
      <h1 className="font-display text-3xl font-bold">Edit studio firing</h1>
      <div className="card">
        <FiringPresetForm collectionId={c.id} preset={preset} kilns={kilns.map((k) => ({ id: k.id, name: k.name }))} kilnId={preset.kiln_id} />
      </div>
    </div>
  );
}
