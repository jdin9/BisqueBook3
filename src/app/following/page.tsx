import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { catalogueResults } from "@/lib/projects";
import { saveInfo } from "@/lib/saved";
import { followingIds, pottersToFollow, studioMateIds } from "@/lib/follows";
import { ResultCard } from "@/components/projects/result-card";
import { PersonRow } from "@/components/people/person-row";

export const metadata: Metadata = { title: "Following" };

const PAGE = 24;

/** New pieces from the potters you follow, or from your studios (the collections you've joined). */
export default async function Following({ searchParams }: PageProps<"/following">) {
  const viewer = await getCurrentProfile();
  if (!viewer) redirect("/sign-in?next=/following");
  const sp = await searchParams;
  const tab = sp.tab === "studios" ? "studios" : "people";
  const page = Math.min(40, Math.max(1, Number(sp.page) || 1));

  const [follows, mates] = await Promise.all([followingIds(viewer.id), studioMateIds(viewer.id)]);
  const who = tab === "people" ? follows : mates;
  const results = who.length ? await catalogueResults({ potters: who }, { limit: PAGE * page + 1 }) : [];
  const shown = results.slice(0, PAGE * page);
  const [save, suggested] = await Promise.all([
    saveInfo(viewer.id, shown.map((r) => r.stepId)),
    shown.length < 8 ? pottersToFollow(viewer.id, follows, 6) : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold sm:text-4xl">Following</h1>
        <p className="mt-1 text-muted">The newest pieces from potters you follow and from your studios.</p>
      </div>

      <nav aria-label="Feed" className="flex gap-1 border-b border-line">
        {([["people", `People you follow`, follows.length], ["studios", "Your studios", mates.length]] as const).map(([k, l, n]) => (
          <Link key={k} href={k === "people" ? "/following" : "/following?tab=studios"} scroll={false}
            aria-current={k === tab ? "page" : undefined}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold sm:text-base ${k === tab ? "border-brand text-brand-dark" : "border-transparent text-muted hover:text-foreground"}`}>
            {l} <span className="font-normal text-muted">{n}</span>
          </Link>
        ))}
      </nav>

      {shown.length === 0 ? (
        <div className="card space-y-2 text-center">
          <p className="font-display text-lg font-bold">
            {tab === "people" ? (follows.length ? "Nothing new yet" : "You're not following anyone yet") : mates.length ? "Nothing new yet" : "No studios yet"}
          </p>
          <p className="text-sm text-muted">
            {tab === "people"
              ? "Follow potters from their profile, and their new pieces show up here."
              : <>Join your studio&apos;s collection and new pieces from everyone in it show up here. <Link href="/collections" className="text-brand underline">Find your studio</Link>.</>}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {shown.map((r) => <ResultCard key={r.stepId} r={r} save={save} />)}
          </div>
          {results.length > shown.length && (
            <div className="text-center">
              <Link href={`/following?${new URLSearchParams({ ...(tab === "studios" && { tab }), page: String(page + 1) })}`} scroll={false} className="btn-secondary">Show more</Link>
            </div>
          )}
        </>
      )}

      {suggested.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold">Potters to follow</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {suggested.map((p) => (
              <PersonRow key={p.id} p={p} note={`${p.pieces} ${p.pieces === 1 ? "piece" : "pieces"} lately`} following={false} viewerId={viewer.id} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
