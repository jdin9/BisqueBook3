import { ReportButton } from "@/components/moderation/report-button";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { getCurrentProfile } from "@/lib/profile";
import { collectionRole, firingPresets, getCollection, openSuggestions, presetSummary } from "@/lib/collections";
import { shortLabel } from "@/lib/catalog";
import { UnverifiedTag } from "@/components/projects/catalog-picker";
import { deleteFiringPreset, joinCollection, leaveCollection, resolveSuggestion } from "@/app/collections/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { ItemList } from "@/components/collections/item-list";
import { SubmitButton } from "@/components/form-bits";

const TABS = [
  { key: "glazes", label: "Glazes" },
  { key: "clays", label: "Clay bodies" },
  { key: "firings", label: "Firings" },
] as const;

export async function generateMetadata({ params }: PageProps<"/collections/[id]">): Promise<Metadata> {
  const c = await getCollection((await params).id);
  return { title: c ? c.name : "Collection not found" };
}

export default async function CollectionPage({ params, searchParams }: PageProps<"/collections/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const tab = sp.tab === "clays" || sp.tab === "firings" ? sp.tab : "glazes";
  const [c, profile] = await Promise.all([getCollection(id), getCurrentProfile()]);
  if (!c) notFound();
  const [{ isOwner, canEdit, isMember }, presets] = await Promise.all([
    collectionRole(c, profile?.id ?? null),
    firingPresets(c.id),
  ]);
  const active = (list: typeof c.glazeItems) => list.filter((i) => !i.retired).length;
  const suggestions = canEdit ? await openSuggestions(c.id) : [];
  const canSuggest = isMember && !canEdit;

  return (
    <div className="space-y-8">
      <Link href="/collections" className="text-sm text-muted hover:text-foreground">← Collections</Link>

      <section className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-bold sm:text-4xl">
            {c.name}
            {c.is_studio && <span className="ml-3 align-middle rounded-full bg-gold/30 px-2.5 py-0.5 font-sans text-sm font-semibold text-brand-dark">Studio{c.members_only ? " · members only" : ""}</span>}
          </h1>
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
                {c.is_studio ? "Managers" : "Editors"}: {c.editors.map((e) => `@${e.username}`).join(", ")}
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
          ) : !isMember && c.is_studio ? (
            <Link href="/join" className="btn-secondary">Have the studio&apos;s code?</Link>
          ) : !isMember ? (
            <form action={joinCollection}>
              <input type="hidden" name="collection_id" value={c.id} />
              <SubmitButton className="btn-primary" pendingText="Joining…">Join collection</SubmitButton>
            </form>
          ) : null}
          {c.is_studio && canEdit && (
            <>
              <Link href={`/collections/${c.id}/kiln`} className="btn-primary">Kiln loads</Link>
              <Link href={`/collections/${c.id}/people`} className="btn-secondary">People</Link>
            </>
          )}
          {isOwner && <Link href={`/collections/${c.id}/settings`} className="btn-secondary">Settings</Link>}
        </div>
      </section>

      {sp.joined && isMember && (
        <p role="status" className="rounded-lg bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          Welcome to {c.name}! Its managers can now put your pieces in kiln loads.
        </p>
      )}
      {c.is_studio && !isMember && profile && (
        <p className="rounded-lg bg-brand-soft px-4 py-2.5 text-sm text-brand-dark">
          This is a studio: you join with its invite link or code. Ask the studio for it.
        </p>
      )}

      {sp.join_to_suggest && !isMember && (
        <p role="status" className="rounded-lg bg-gold/20 px-4 py-2.5 text-sm">
          Join the collection first, then you can suggest glazes and clay bodies for it.
        </p>
      )}

      {suggestions.length > 0 && (
        <section id="suggestions" className="scroll-mt-24 space-y-3 rounded-2xl border border-gold bg-gold/10 p-4 sm:p-5">
          <div>
            <h2 className="font-display text-2xl font-bold">
              Suggestions <span className="text-lg font-normal text-muted">{suggestions.length}</span>
            </h2>
            <p className="text-sm text-muted">Members asked for these to be added to the collection.</p>
          </div>
          {sp.suggestion_error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">Couldn&apos;t add it. Please try again.</p>}
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {suggestions.map((g) => (
              <li key={`${g.item.type}:${g.item.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="font-medium">
                    {shortLabel(g.item)}
                    {g.item.unverified && <UnverifiedTag />}
                    <span className="ml-2 text-xs text-muted">{g.item.type === "glazes" ? "glaze" : "clay body"}</span>
                  </p>
                  <p className="text-xs text-muted">
                    Suggested by {g.people.map((p) => `@${p.username}`).join(", ")}
                  </p>
                  {g.people.filter((p) => p.note).map((p) => (
                    <p key={p.username} className="text-sm">&ldquo;{p.note}&rdquo; <span className="text-xs text-muted">@{p.username}</span></p>
                  ))}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {(["add", "dismiss"] as const).map((d) => (
                    <form key={d} action={resolveSuggestion}>
                      <input type="hidden" name="collection_id" value={c.id} />
                      <input type="hidden" name="type" value={g.item.type} />
                      <input type="hidden" name="item_id" value={g.item.id} />
                      <input type="hidden" name="decision" value={d} />
                      <SubmitButton className={d === "add" ? "btn-primary text-sm" : "btn-secondary text-sm"} pendingText="…">
                        {d === "add" ? "Add to collection" : "Dismiss"}
                      </SubmitButton>
                    </form>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {isMember && !isOwner && (
        <p className="rounded-lg bg-brand-soft px-4 py-2.5 text-sm text-brand-dark">
          ✓ You&apos;ve joined. Its glazes and clay bodies count as &quot;what I have&quot; when you browse the catalogue.
        </p>
      )}

      <nav aria-label="Collection" className="flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((t) => {
          const n = t.key === "glazes" ? active(c.glazeItems) : t.key === "clays" ? active(c.clayItems) : presets.length;
          const on = t.key === tab;
          return (
            <Link key={t.key} href={`/collections/${c.id}${t.key === "glazes" ? "" : `?tab=${t.key}`}`} scroll={false}
              aria-current={on ? "page" : undefined}
              className={`-mb-px shrink-0 border-b-2 px-4 py-2.5 text-sm font-semibold sm:text-base ${on ? "border-brand text-brand-dark" : "border-transparent text-muted hover:text-foreground"}`}>
              {t.label} <span className="font-normal text-muted">{n}</span>
            </Link>
          );
        })}
      </nav>

      {tab !== "firings" && (() => {
        const type = tab;
        const items = type === "glazes" ? c.glazeItems : c.clayItems;
        const title = type === "glazes" ? "Glazes" : "Clay bodies";
        return (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-bold">
                {title} <span className="text-lg font-normal text-muted">{active(items)}</span>
              </h2>
              {canEdit && (
                <Link href={`/collections/${c.id}/add?type=${type}`} className="btn-primary text-sm">
                  Add {type === "glazes" ? "glazes" : "clay bodies"}
                </Link>
              )}
              {canSuggest && (
                <Link href={`/collections/${c.id}/suggest?type=${type}`} className="btn-secondary text-sm">
                  Suggest {type === "glazes" ? "a glaze" : "a clay body"}
                </Link>
              )}
            </div>
            {type === "glazes" && active(items) > 0 && (
              <Link href={`/catalogue?collections=${c.id}`} className="inline-block text-sm font-semibold text-brand hover:underline">
                See pieces made with these glazes →
              </Link>
            )}
            {items.length === 0 ? (
              <div className="card text-muted">
                {canEdit ? `No ${title.toLowerCase()} yet. Add some from the catalog.` : `No ${title.toLowerCase()} yet.`}
              </div>
            ) : (
              <ItemList collectionId={c.id} type={type} items={items} canEdit={canEdit} />
            )}
          </section>
        );
      })()}

      {tab === "firings" && <section id="firings" className="scroll-mt-24 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold">
              Studio firings <span className="text-lg font-normal text-muted">{presets.length}</span>
            </h2>
            <p className="text-sm text-muted">Members pick one of these when they log a firing, and the cone, atmosphere and kiln fill in.</p>
          </div>
          {canEdit && <Link href={`/collections/${c.id}/firings/new`} className="btn-primary text-sm">Add studio firing</Link>}
        </div>
        {presets.length === 0 ? (
          <div className="card text-muted">
            {canEdit
              ? "No studio firings yet. Add the ones your kilns run, like a cone 04 bisque and a cone 6 glaze firing."
              : "No studio firings yet."}
          </div>
        ) : (
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {presets.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="font-semibold">{p.name}</p>
                  <p className="text-sm text-muted">{presetSummary(p)}</p>
                </div>
                {canEdit && (
                  <div className="flex items-center gap-3 text-sm">
                    <Link href={`/collections/${c.id}/firings/${p.id}`} className="text-muted hover:text-foreground">Edit</Link>
                    <form action={deleteFiringPreset}>
                      <input type="hidden" name="collection_id" value={c.id} />
                      <input type="hidden" name="preset_id" value={p.id} />
                      <ConfirmButton message={`Remove “${p.name}”? Firings already logged with it stay as they are.`}
                        className="text-muted hover:text-red-700">Remove</ConfirmButton>
                    </form>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>}

      {!isOwner && <ReportButton kind="collection" id={c.id} back={`/collections/${c.id}`} signedIn={!!profile} error={sp.report} />}
    </div>
  );
}
