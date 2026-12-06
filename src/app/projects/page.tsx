import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { projectsOwnedBy } from "@/lib/projects";
import { ProjectCard } from "@/components/projects/project-card";

export const metadata: Metadata = { title: "My projects" };

export default async function MyProjects({ searchParams }: PageProps<"/projects">) {
  const viewer = await getCurrentProfile();
  if (!viewer) redirect("/sign-in?next=/projects");
  const [projects, { deleted }] = await Promise.all([projectsOwnedBy(viewer.id), searchParams]);
  const inProgress = projects.filter((p) => p.status === "in_progress");
  const done = projects.filter((p) => p.status === "complete");

  return (
    <div className="space-y-10">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">My projects</h1>
          <p className="mt-1 text-muted">Log each piece as you go: glaze layers, firings and how it turned out.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/recipes" className="text-sm font-semibold text-brand hover:underline">My recipes</Link>
          <Link href="/projects/new" className="btn-primary" data-tour="new-project">Start a project</Link>
        </div>
      </section>

      {deleted && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Project deleted.</p>}

      {projects.length === 0 ? (
        <div className="card space-y-2 text-center">
          <p className="font-display text-lg font-bold">Nothing on the wheel yet</p>
          <p className="text-sm text-muted">
            Start a project for a piece you&apos;re making now. Add a photo, then glaze layers and firings as
            they happen. When it comes out of the kiln, mark it complete.
          </p>
          <Link href="/projects/new" className="btn-primary mt-2">Start your first project</Link>
        </div>
      ) : (
        <>
          <ProjectGrid title="Work in progress" projects={inProgress} empty="Nothing in progress." />
          <ProjectGrid title="Completed" projects={done} empty="Pieces you mark complete show here." />
        </>
      )}
    </div>
  );
}

function ProjectGrid({ title, projects, empty }: { title: string; projects: Awaited<ReturnType<typeof projectsOwnedBy>>; empty: string }) {
  return (
    <section className="space-y-4">
      <h2 className="font-display text-2xl font-bold">
        {title} <span className="text-lg font-normal text-muted">{projects.length}</span>
      </h2>
      {projects.length === 0 ? (
        <p className="text-sm text-muted">{empty}</p>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {projects.map((p) => <ProjectCard key={p.id} p={p} showOwner={false} />)}
        </div>
      )}
    </section>
  );
}
