import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { getCollection } from "@/lib/collections";
import { deleteCollection, removeEditor } from "@/app/collections/actions";
import { saveStudioSettings } from "@/app/studios/actions";
import { SubmitButton } from "@/components/form-bits";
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

      <section id="studio" className="card space-y-4">
        <div>
          <h2 className="font-display text-xl font-bold">Studio</h2>
          <p className="mt-1 text-sm text-muted">
            Make this collection your studio to load kilns: pick members&apos; pieces for a firing, and when it&apos;s fired the
            firing goes on every piece&apos;s timeline. Potters join a studio only with its invite link or code.
          </p>
        </div>
        {sp.studio_saved && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Saved.</p>}
        {sp.studio_error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">Couldn&apos;t save. Please try again.</p>}
        <form action={saveStudioSettings} className="space-y-3">
          <input type="hidden" name="collection_id" value={c.id} />
          <label className="flex items-start gap-3">
            <input type="checkbox" name="is_studio" defaultChecked={c.is_studio} className="mt-1 size-4 accent-[var(--color-brand)]" />
            <span>
              <span className="font-medium">This is a studio</span>
              <span className="block text-sm text-muted">Joining is by invite only. Members already in it stay.</span>
            </span>
          </label>
          <label className="flex items-start gap-3">
            <input type="checkbox" name="members_only" defaultChecked={c.members_only} className="mt-1 size-4 accent-[var(--color-brand)]" />
            <span>
              <span className="font-medium">Members only</span>
              <span className="block text-sm text-muted">
                Hide the studio&apos;s page, shelf, firings and members from anyone who isn&apos;t in it. Members&apos; projects stay public.
              </span>
            </span>
          </label>
          <SubmitButton className="btn-primary text-sm" pendingText="Saving…">Save</SubmitButton>
        </form>
        {c.is_studio && (
          <p className="text-sm">
            <Link href={`/collections/${c.id}/people`} className="font-semibold text-brand hover:underline">Invite link and people →</Link>
          </p>
        )}
      </section>

      <section className="card space-y-4">
        <div>
          <h2 className="font-display text-xl font-bold">{c.is_studio ? "Managers" : "Editors"}</h2>
          <p className="mt-1 text-sm text-muted">
            {c.is_studio
              ? "Managers look after the shelf and studio firings, load and fire kilns, share the invite link and remove members. Only you can rename or delete the studio, or change who the managers are."
              : "Editors can add, retire and remove glazes and clay bodies. Only you can rename or delete the collection, or change who the editors are."}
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
        {c.is_studio ? (
          <p className="text-sm text-muted">
            To add a manager, find them under <Link href={`/collections/${c.id}/people`} className="font-semibold text-brand hover:underline">People</Link> and tap &ldquo;Make manager&rdquo;.
          </p>
        ) : (
          <AddEditorForm collectionId={c.id} />
        )}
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
