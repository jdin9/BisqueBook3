import { ReportButton } from "@/components/moderation/report-button";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { getCurrentProfile, getProfileByUsername } from "@/lib/profile";
import { collectionsFor } from "@/lib/collections";
import { CollectionCard } from "@/components/collections/collection-card";
import { ProjectCard } from "@/components/projects/project-card";
import { FollowButton } from "@/components/people/follow-button";
import { publicProjects } from "@/lib/projects";
import { recipesOwnedBy } from "@/lib/recipes";
import { followCounts, followingIds } from "@/lib/follows";
import { getSocials } from "@/lib/socials-server";
import { hasAnySocials } from "@/lib/socials";
import { isAdmin } from "@/lib/site";
import { SocialLinks } from "@/components/people/social-links";

export async function generateMetadata({ params }: PageProps<"/u/[username]">): Promise<Metadata> {
  const { username } = await params;
  const profile = await getProfileByUsername(username);
  if (!profile) return { title: "Potter not found" };
  return { title: profile.display_name ?? `@${profile.username}` };
}

const TABS = [
  { key: "projects", label: "Projects" },
  { key: "recipes", label: "Recipes" },
  { key: "collections", label: "Collections" },
] as const;
type Tab = (typeof TABS)[number]["key"];

export default async function ProfilePage({ params, searchParams }: PageProps<"/u/[username]">) {
  const [{ username }, sp] = await Promise.all([params, searchParams]);
  const [profile, viewer] = await Promise.all([getProfileByUsername(username), getCurrentProfile()]);
  if (!profile) notFound();
  const tab: Tab = TABS.some((t) => t.key === sp.tab) ? (sp.tab as Tab) : "projects";
  const isMe = viewer?.id === profile.id;
  const name = profile.display_name ?? `@${profile.username}`;

  const [counts, myFollows, projects, recipes, collections, socials, admin] = await Promise.all([
    followCounts(profile.id),
    followingIds(viewer?.id),
    publicProjects({ ownerId: profile.id, limit: 60 }),
    recipesOwnedBy(profile.id),
    collectionsFor(profile.id),
    getSocials(profile.id),
    viewer ? isAdmin() : false,
  ]);
  const joined = new Date(profile.created_at).toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const n: Record<Tab, number> = { projects: projects.length, recipes: recipes.length, collections: collections.length };

  return (
    <div className="space-y-8">
      <section className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-start sm:text-left">
        <Avatar url={profile.avatar_url} name={name} size={96} />
        <div className="flex-1 space-y-1">
          <h1 className="font-display text-3xl font-semibold">{name}</h1>
          {profile.display_name && <p className="text-muted">@{profile.username}</p>}
          <p className="flex flex-wrap justify-center gap-x-4 pt-1 text-sm sm:justify-start">
            <Link href={`/u/${profile.username}/followers`} className="hover:underline">
              <span className="font-semibold">{counts.followers}</span> {counts.followers === 1 ? "follower" : "followers"}
            </Link>
            <Link href={`/u/${profile.username}/following`} className="hover:underline">
              <span className="font-semibold">{counts.following}</span> following
            </Link>
          </p>
          {profile.bio && <p className="max-w-prose whitespace-pre-line pt-2">{profile.bio}</p>}
          {hasAnySocials(socials) && !profile.deleted_at && (
            <div className="space-y-0.5 pt-2">
              <SocialLinks socials={socials} className="justify-center sm:justify-start" />
              {!socials.public && (isMe || admin) && (
                <p className="text-xs text-muted" data-socials-private>
                  {isMe ? "Only you and 4 Pottery see these (for tagging). Show them to everyone in Settings." : "Private: for tagging only."}
                </p>
              )}
            </div>
          )}
          <p className="pt-1 text-xs text-muted">{profile.deleted_at ? "This account was deleted. Its posts were kept." : `Joined ${joined}`}</p>
        </div>
        {profile.deleted_at ? null : isMe ? (
          <Link href="/settings" className="btn-secondary text-sm">Edit profile</Link>
        ) : (
          <FollowButton userId={profile.id} name={name} following={myFollows.includes(profile.id)} signedIn={!!viewer} />
        )}
      </section>

      <nav aria-label="Profile" className="flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((t) => {
          const on = t.key === tab;
          return (
            <Link key={t.key} href={`/u/${profile.username}${t.key === "projects" ? "" : `?tab=${t.key}`}`} scroll={false}
              aria-current={on ? "page" : undefined}
              className={`-mb-px shrink-0 border-b-2 px-4 py-2.5 text-sm font-semibold sm:text-base ${on ? "border-brand text-brand-dark" : "border-transparent text-muted hover:text-foreground"}`}>
              {t.label} <span className="font-normal text-muted">{n[t.key] >= 1000 ? "1,000+" : n[t.key]}</span>
            </Link>
          );
        })}
      </nav>

      {tab === "projects" && (
        projects.length === 0 ? (
          <div className="card text-sm text-muted">
            {isMe ? <>Your projects show here. <Link href="/projects/new" className="text-brand underline">Start a project</Link>.</> : "No projects yet."}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {projects.map((p) => <ProjectCard key={p.id} p={p} showOwner={false} />)}
          </div>
        )
      )}

      {tab === "recipes" && (
        recipes.length === 0 ? (
          <div className="card text-sm text-muted">
            {isMe ? <>Glazes and clays you mix yourself show here. <Link href="/recipes/new" className="text-brand underline">Add a recipe</Link>.</> : "No recipes shared yet."}
          </div>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {recipes.map((r) => (
              <li key={r.id}>
                <Link href={`/recipes/${r.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-background">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{r.name}</span>
                    <span className="block truncate text-xs text-muted">
                      {[r.type === "clays" ? `Own clay · ${r.kind}` : r.kind === "underglaze" ? "Underglaze" : "Glaze", r.cones.map((c) => `Δ${c}`).join(" ")].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm text-brand">View →</span>
                </Link>
              </li>
            ))}
          </ul>
        )
      )}

      {tab === "collections" && (
        collections.length === 0 ? (
          <div className="card text-sm text-muted">
            {isMe ? <>No collections yet. <Link href="/collections" className="text-brand underline">Find your studio&apos;s</Link> or start one.</> : "No collections yet."}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {collections.map((c) => <CollectionCard key={c.id} c={c} badge={c.owner.id === profile.id ? "Owner" : "Member"} />)}
          </div>
        )
      )}

      {!isMe && !profile.deleted_at && <ReportButton kind="profile" id={profile.id} back={`/u/${profile.username}`} signedIn={!!viewer} error={sp.report} />}
    </div>
  );
}
