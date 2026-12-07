import { InstallBanner } from "@/components/app/install";
import Link from "next/link";
import { getCurrentProfile } from "@/lib/profile";
import { getCommunitySnapshot } from "@/lib/community";
import { Avatar } from "@/components/avatar";
import { ResultCard } from "@/components/projects/result-card";
import { catalogueResults, recentResults } from "@/lib/projects";
import { followingIds } from "@/lib/follows";
import { saveInfo } from "@/lib/saved";

export default async function Home() {
  const [profile, { memberCount, recentMembers }, fresh] = await Promise.all([
    getCurrentProfile(),
    getCommunitySnapshot(),
    recentResults(12),
  ]);
  const follows = await followingIds(profile?.id);
  const followed = follows.length ? await catalogueResults({ potters: follows }, { limit: 4 }) : [];
  const save = await saveInfo(profile?.id, [...fresh, ...followed].map((r) => r.stepId));

  return (
    <div className="space-y-12">
      {profile && <InstallBanner />}
      {/* Welcome */}
      <section className="pt-4 text-center sm:pt-10">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-hover">4 Pottery</p>
        <h1 className="mt-2 font-display text-4xl font-bold leading-tight sm:text-5xl">
          Welcome to the Mudroom
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-muted">
          Where potters share what they make, glaze layer by glaze layer. Come see what others did
          with the glazes you have.
        </p>

        <div className="mt-7 flex flex-wrap justify-center gap-3">
          {profile ? (
            <Link href="/projects/new" className="btn-primary">Log a piece</Link>
          ) : (
            <Link href="/sign-up" className="btn-primary">Get started, it&apos;s free</Link>
          )}
          <Link href="/tutorial" className="btn-secondary">Tutorial</Link>
        </div>

        {memberCount > 0 && (
          <div className="mt-8 flex flex-col items-center gap-2">
            <div className="flex -space-x-2">
              {recentMembers.map((m) => (
                <Link key={m.username} href={`/u/${m.username}`} title={m.display_name ?? m.username}
                  className="rounded-full ring-2 ring-background">
                  <Avatar url={m.avatar_url} name={m.display_name ?? m.username} size={36} />
                </Link>
              ))}
            </div>
            <p className="text-sm text-muted">
              <span className="font-semibold text-foreground">{memberCount.toLocaleString()}</span>{" "}
              {memberCount === 1 ? "potter" : "potters"} and counting
            </p>
          </div>
        )}
      </section>

      {/* From people you follow (members) */}
      {profile && (
        <section>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-2xl font-bold">From people you follow</h2>
            <Link href="/following" className="shrink-0 text-sm font-semibold text-brand hover:underline">See all →</Link>
          </div>
          {followed.length > 0 ? (
            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {followed.map((r) => <ResultCard key={r.stepId} r={r} save={save} />)}
            </div>
          ) : (
            <p className="mt-2 text-sm text-muted">
              {follows.length
                ? "Nothing new from them yet."
                : <>Follow potters whose work you like, and their new pieces show up here. <Link href="/following" className="text-brand underline">Find potters to follow</Link>.</>}
            </p>
          )}
        </section>
      )}

      {/* The gallery */}
      <section>
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-2xl font-bold">Fresh from the studio</h2>
          <Link href="/catalogue" className="text-sm font-semibold text-brand hover:underline">Browse the catalogue →</Link>
        </div>

        {fresh.length > 0 ? (
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {fresh.map((r) => <ResultCard key={r.stepId} r={r} save={save} />)}
          </div>
        ) : (
          <div className="relative mt-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-hidden>
              {Array.from({ length: 8 }, (_, i) => (
                <div key={i} className={`aspect-square rounded-2xl bg-brand-soft/70 ${i >= 4 ? "hidden sm:block" : ""}`} />
              ))}
            </div>
            <div className="absolute inset-0 flex items-center justify-center p-4">
              <div className="max-w-sm rounded-2xl bg-surface/95 p-6 text-center shadow-sm ring-1 ring-line">
                <p className="font-display text-lg font-bold">The shelves are empty, for now</p>
                <p className="mt-1 text-sm text-muted">
                  Log a piece from greenware to glaze firing, and yours can be among the first pots in the Mudroom.
                </p>
                <Link href={profile ? "/projects/new" : "/sign-up"} className="btn-primary mt-4 text-sm">
                  {profile ? "Start a project" : "Join and log a piece"}
                </Link>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
