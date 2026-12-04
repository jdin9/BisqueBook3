import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { getCollection } from "@/lib/collections";
import { deleteCollection, removeEditor } from "@/app/collections/actions";
import { AddEditorForm, CollectionForm } from "@/components/collections/collection-forms";
import { Avatar } from "@/components/avatar";

export const metadata: Metadata = { title: "Collection settings" };

export default async function CollectionSettings({ params, searchParams }: PageProps<"/collections/[id]/settings">) {
  const { id } = await params;
  const sp = await searchParams;
  const profile = await getCurrentProfile();
  if (!profile) redirect(`/sign-in?next=/collections/${id}/settings`);
  const c = await getCollection(id);
  if (!c) notFound();
  if (c.owner.id !== profile.id) redirect(`/collections/${id}`);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href={`/collections/${c.id}`} className="text-sm text-muted hover:text-foreground">← {c.name}</Link>
      <h1 className="font-display text-3xl font-bold">Collection settings</h1>

      <section className="card">
        <CollectionForm collection={c} />
      </section>

      <section className="card space-y-4">
        <div>
          <h2 className="font-display text-xl font-bold">Editors</h2>
          <p className="mt-1 text-sm text-muted">
            Editors can add, retire and remove glazes and clay bodies. Only you can rename or delete the
            collection, or change who the editors are.
          </p>
        </div>
        {c.editors.length > 0 && (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {c.editors.map((e) => (
              <li key={e.id} className="flex items-center gap-3 px-4 py-2.5">
                <Avatar url={e.avatar_url} name={e.display_name ?? e.username} size={28} />
                <span className="flex-1">{e.display_name ?? e.username} <span className="text-muted">@{e.username}</span></span>
                <form action={removeEditor}>
                  <input type="hidden" name="collection_id" value={c.id} />
                  <input type="hidden" name="user_id" value={e.id} />
                  <button className="text-sm text-muted hover:text-red-700">Remove</button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <AddEditorForm collectionId={c.id} />
      </section>

      <section className="card space-y-3 border-red-200">
        <h2 className="font-display text-xl font-bold">Delete collection</h2>
        <p className="text-sm text-muted">
          Members lose it from their collections. Projects already logged keep the glazes they used.
        </p>
        <form action={deleteCollection} className="flex flex-wrap items-center gap-3">
          <input type="hidden" name="collection_id" value={c.id} />
          {sp.confirm ? (
            <>
              <input type="hidden" name="confirm" value="delete" />
              <span className="text-sm font-medium text-red-800">Delete &quot;{c.name}&quot; for good?</span>
              <button className="rounded-full bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800">
                Yes, delete it
              </button>
              <Link href={`/collections/${c.id}/settings`} className="text-sm text-muted">Cancel</Link>
            </>
          ) : (
            <button className="rounded-full border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">
              Delete collection
            </button>
          )}
        </form>
      </section>
    </div>
  );
}
