import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { collectionRole, getCollection } from "@/lib/collections";
import { FiringPresetForm } from "@/components/projects/project-forms";
import { studioKilns } from "@/lib/kilns";

export const metadata: Metadata = { title: "Add a firing" };

export default async function NewFiringPreset({ params, searchParams }: PageProps<"/collections/[id]/firings/new">) {
  const { id } = await params;
  const sp = await searchParams;
  const profile = await getCurrentProfile();
  if (!profile) redirect(`/sign-in?next=/collections/${id}/firings/new`);
  const c = await getCollection(id);
  if (!c) notFound();
  const { canEdit } = await collectionRole(c, profile.id);
  if (!canEdit) redirect(`/collections/${id}`);
  const kilns = c.is_studio ? (await studioKilns(c.id)).filter((k) => !k.retired) : [];
  const kiln = kilns.find((k) => k.id === sp.kiln);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href={`/collections/${c.id}?tab=firings`} className="text-sm text-muted hover:text-foreground">← {c.name}</Link>
      <h1 className="font-display text-3xl font-bold">Add a firing{kiln ? ` for ${kiln.name}` : ""}</h1>
      <div className="card">
        <FiringPresetForm collectionId={c.id} kilns={kilns.map((k) => ({ id: k.id, name: k.name }))}
          kilnId={kiln?.id ?? (kilns.length === 1 ? kilns[0].id : null)} />
      </div>
    </div>
  );
}
