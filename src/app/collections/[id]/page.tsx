import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { getCurrentProfile } from "@/lib/profile";
import { collectionRole, getCollection } from "@/lib/collections";
import { joinCollection, leaveCollection } from "@/app/collections/actions";
import { ItemList } from "@/components/collections/item-list";
import { SubmitButton } from "@/components/form-bits";

export async function generateMetadata({ params }: PageProps<"/collections/[id]">): Promise<Metadata> {
  const c = await getCollection((await params).id);
  return { title: c ? c.name : "Collection not found" };
}

export default async function CollectionPage({ params }: PageProps<"/collections/[id]">) {
  const { id } = await params;
  const [c, profile] = await Promise.all([getCollection(id), getCurrentProfile()]);
  if (!c) notFound();
  const { isOwner, canEdit, isMember } = await collectionRole(c, profile?.id ?? null);
  const active = (list: typeof c.glazeItems) => list.filter((i) => !i.retired).length;

  return (
    <div className="space-y-8">
      <Link href="/collections" className="text-sm text-muted hover:text-foreground">← Collections</Link>

      <section className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-bold sm:text-4xl">{c.name}</h1>
          {c.description && <p className="max-w-prose whitespace-pre-line text-muted">{c.description}</p>}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-sm">
            <Link href={`/u/${c.owner.username}`} className="flex items-center gap-2 hover:underline">
              <Avatar url={c.owner.avatar_url} name={c.owner.display_name ?? c.owner.username} size={24} />
              {c.owner.display_name ?? `@${c.owner.username}`}
            </Link>
            <span className="text-muted">
              {c.members.toLocaleString()} {c.members === 1 ? "member" : "members"}
            </span>
            {c.editors.length > 0 && (
              <span className="text-muted">
                Editors: {c.editors.map((e) => `@${e.username}`).join(", ")}
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          {!profile ? (
            <Link href={`/sign-up`} className="btn-primary">Join the Mudroom to join</Link>
          ) : isMember && !isOwner ? (
            <form action={leaveCollection}>
              <input type="hidden" name="collection_id" value={c.id} />
              <SubmitButton className="btn-secondary" pendingText="Leaving…">Leave</SubmitButton>
            </form>
          ) : !isMember ? (
            <form action={joinCollection}>
              <input type="hidden" name="collection_id" value={c.id} />
              <SubmitButton className="btn-primary" pendingText="Joining…">Join collection</SubmitButton>
            </form>
          ) : null}
          {isOwner && <Link href={`/collections/${c.id}/settings`} className="btn-secondary">Settings</Link>}
        </div>
      </section>

      {isMember && !isOwner && (
        <p className="rounded-lg bg-brand-soft px-4 py-2.5 text-sm text-brand-dark">
          ✓ You&apos;ve joined. Its glazes and clay bodies count as &quot;what I have&quot; when you browse the catalogue.
        </p>
      )}

      {(["glazes", "clays"] as const).map((type) => {
        const items = type === "glazes" ? c.glazeItems : c.clayItems;
        const title = type === "glazes" ? "Glazes" : "Clay bodies";
        return (
          <section key={type} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-bold">
                {title} <span className="text-lg font-normal text-muted">{active(items)}</span>
              </h2>
              {canEdit && (
                <Link href={`/collections/${c.id}/add?type=${type}`} className="btn-primary text-sm">
                  Add {type === "glazes" ? "glazes" : "clay bodies"}
                </Link>
              )}
            </div>
            {items.length === 0 ? (
              <div className="card text-muted">
                {canEdit ? `No ${title.toLowerCase()} yet. Add some from the catalog.` : `No ${title.toLowerCase()} yet.`}
              </div>
            ) : (
              <ItemList collectionId={c.id} type={type} items={items} canEdit={canEdit} />
            )}
          </section>
        );
      })}
    </div>
  );
}
