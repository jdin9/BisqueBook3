import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { getCurrentProfile, getProfileByUsername } from "@/lib/profile";
import { collectionsFor } from "@/lib/collections";
import { CollectionCard } from "@/components/collections/collection-card";
import { ProjectCard } from "@/components/projects/project-card";
import { completedProjects } from "@/lib/projects";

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
  const [collections, projects] = await Promise.all([
    collectionsFor(profile.id),
    completedProjects({ ownerId: profile.id, limit: 60 }),
  ]);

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

      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="font-display text-2xl font-bold">
            Projects <span className="text-lg font-normal text-muted">{projects.length}</span>
          </h2>
          {isMe && <Link href="/projects" className="text-sm font-semibold text-brand hover:underline">My projects, including in progress →</Link>}
        </div>
        {projects.length === 0 ? (
          <div className="card text-sm text-muted">
            {isMe ? (
              <>Finished pieces show here. <Link href="/projects/new" className="text-brand underline">Start a project</Link> to log one.</>
            ) : (
              "No finished pieces yet."
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {projects.map((p) => <ProjectCard key={p.id} p={p} showOwner={false} />)}
          </div>
        )}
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
