import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { getBrands } from "@/lib/catalog-server";
import { collectionRole, getCollection, mySuggestions } from "@/lib/collections";
import { shortLabel } from "@/lib/catalog";
import { withdrawSuggestion } from "@/app/collections/actions";
import { SuggestForm } from "@/components/collections/suggest-form";
import { UnverifiedTag } from "@/components/projects/catalog-picker";

export const metadata: Metadata = { title: "Suggest for a collection" };

const STATUS = { open: "Waiting", added: "✓ Added", dismissed: "Not added" } as const;

export default async function SuggestPage({ params, searchParams }: PageProps<"/collections/[id]/suggest">) {
  const { id } = await params;
  const sp = await searchParams;
  const profile = await getCurrentProfile();
  if (!profile) redirect(`/sign-in?next=/collections/${id}/suggest`);
  const c = await getCollection(id);
  if (!c) notFound();
  const { canEdit, isMember } = await collectionRole(c, profile.id);
  if (canEdit) redirect(`/collections/${id}/add`);
  if (!isMember) redirect(`/collections/${id}?join_to_suggest=1`);
  const type = sp.type === "clays" ? "clays" : "glazes";
  const [brands, mine] = await Promise.all([getBrands(), mySuggestions(c.id, profile.id)]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href={`/collections/${c.id}${type === "clays" ? "?tab=clays" : ""}`} className="text-sm text-muted hover:text-foreground">← {c.name}</Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Suggest {type === "glazes" ? "a glaze" : "a clay body"}</h1>
          <p className="mt-1 text-muted">
            Something on the studio shelf that isn&apos;t in this collection? Suggest it and the owner and editors
            can add it. If it isn&apos;t in the Mudroom at all, use &ldquo;Can&apos;t find it?&rdquo; to add it first.
          </p>
        </div>
        <div className="flex gap-1 rounded-full border border-line bg-surface p-1 text-sm">
          {(["glazes", "clays"] as const).map((t) => (
            <Link key={t} href={`/collections/${c.id}/suggest?type=${t}`}
              className={`rounded-full px-4 py-1.5 ${t === type ? "bg-brand text-white" : "text-muted hover:text-foreground"}`}>
              {t === "glazes" ? "Glaze" : "Clay body"}
            </Link>
          ))}
        </div>
      </div>
      {sp.withdrawn && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Suggestion withdrawn.</p>}
      <div className="card">
        <SuggestForm key={type} collectionId={c.id} type={type} brands={brands} />
      </div>

      {mine.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold">Your suggestions</h2>
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {mine.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <div className="min-w-0">
                  <p className="truncate font-medium">{shortLabel(s.item)}{s.item.unverified && <UnverifiedTag />}</p>
                  {s.note && <p className="truncate text-xs text-muted">{s.note}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-3 text-sm">
                  <span className={s.status === "added" ? "font-medium text-brand" : "text-muted"}>{STATUS[s.status]}</span>
                  {s.status === "open" && (
                    <form action={withdrawSuggestion}>
                      <input type="hidden" name="collection_id" value={c.id} />
                      <input type="hidden" name="suggestion_id" value={s.id} />
                      <button className="text-muted hover:text-red-700">Withdraw</button>
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
