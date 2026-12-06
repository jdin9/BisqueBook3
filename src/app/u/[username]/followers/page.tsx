import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentProfile, getProfileByUsername } from "@/lib/profile";
import { followList, followingIds } from "@/lib/follows";
import { PersonRow } from "@/components/people/person-row";

export const metadata: Metadata = { title: "Followers" };

export default async function Page({ params }: PageProps<"/u/[username]/followers">) {
  const { username } = await params;
  const [profile, viewer] = await Promise.all([getProfileByUsername(username), getCurrentProfile()]);
  if (!profile) notFound();
  const [people, mine] = await Promise.all([followList(profile.id, "followers"), followingIds(viewer?.id)]);
  const name = profile.display_name ?? `@${profile.username}`;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href={`/u/${profile.username}`} className="text-sm text-muted hover:text-foreground">← {name}</Link>
      <h1 className="font-display text-3xl font-bold">{name}&apos;s followers</h1>
      {people.length === 0 ? (
        <div className="card text-sm text-muted">No followers yet.</div>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {people.map((p) => <PersonRow key={p.id} p={p} following={mine.includes(p.id)} viewerId={viewer?.id ?? null} />)}
        </ul>
      )}
    </div>
  );
}
