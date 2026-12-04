import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { getCurrentProfile, getProfileByUsername } from "@/lib/profile";
import { collectionsFor } from "@/lib/collections";
import { CollectionCard } from "@/components/collections/collection-card";

export async function generateMetadata({ params }: PageProps<"/u/[username]">): Promise<Metadata> {
  const { username } = await params;
  const profile = await getProfileByUsername(username);
  if (!profile) return { title: "Potter not found" };
  return { title: profile.display_name ?? `@${profile.username}` };
}

export default async function ProfilePage({ params }: PageProps<"/u/[username]">) {
  const { username } = await params;
  const [profile, viewer] = await Promise.all([getProfileByUsername(username), getCurrentProfile()]);
  if (!profile) notFound();
  const collections = await collectionsFor(profile.id);

  const isMe = viewer?.id === profile.id;
  const joined = new Date(profile.created_at).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="space-y-8">
      <section className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-start sm:text-left">
        <Avatar url={profile.avatar_url} name={profile.display_name ?? profile.username} size={96} />
        <div className="flex-1 space-y-1">
          <h1 className="font-display text-3xl font-semibold">
            {profile.display_name ?? `@${profile.username}`}
          </h1>
          {profile.display_name && <p className="text-muted">@{profile.username}</p>}
          {profile.bio && <p className="max-w-prose whitespace-pre-line pt-2">{profile.bio}</p>}
          <p className="pt-1 text-xs text-muted">Joined {joined}</p>
        </div>
        {isMe && (
          <Link href="/settings" className="btn-secondary text-sm">Edit profile</Link>
        )}
      </section>

      <section className="card">
        <h2 className="font-semibold">Projects</h2>
        <p className="mt-1 text-sm text-muted">Completed pieces will show here.</p>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold">Collections</h2>
        {collections.length === 0 ? (
          <div className="card text-sm text-muted">
            {isMe ? (
              <>No collections yet. <Link href="/collections" className="text-brand underline">Find your studio&apos;s</Link> or start one.</>
            ) : (
              "No collections yet."
            )}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {collections.map((c) => (
              <CollectionCard key={c.id} c={c} badge={c.owner.id === profile.id ? "Owner" : "Member"} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
