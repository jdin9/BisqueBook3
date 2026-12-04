import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { SubmitButton } from "@/components/form-bits";
import { Timeline, formatDate } from "@/components/projects/timeline";
import { getCurrentProfile } from "@/lib/profile";
import { getProject, heroPhoto, refLabel } from "@/lib/projects";
import { reopenProject } from "@/app/projects/actions";

export async function generateMetadata({ params }: PageProps<"/projects/[id]">): Promise<Metadata> {
  const p = await getProject((await params).id);
  if (!p) return { title: "Project not found" };
  const hero = heroPhoto(p);
  return {
    title: p.title,
    openGraph: hero && p.status === "complete" ? { images: [hero.url] } : undefined,
  };
}

export default async function ProjectPage({ params, searchParams }: PageProps<"/projects/[id]">) {
  const { id } = await params;
  const [project, viewer, sp] = await Promise.all([getProject(id), getCurrentProfile(), searchParams]);
  if (!project) notFound();
  const isOwner = viewer?.id === project.owner.id;
  const complete = project.status === "complete";
  const hero = heroPhoto(project);
  const glazes = [...new Map(project.steps.flatMap((s) => (s.glaze ? [[s.glaze.id, s.glaze] as const] : []))).values()];
  const owner = project.owner;

  return (
    <div className="space-y-8">
      {isOwner && <Link href="/projects" className="text-sm text-muted hover:text-foreground">← My projects</Link>}

      {sp.new && (
        <p role="status" className="rounded-lg bg-brand-soft px-4 py-2.5 text-sm text-brand-dark">
          Project started. Add glaze layers and firings as they happen, in any order. Only you can see it until it&apos;s complete.
        </p>
      )}
      {sp.completed && (
        <p role="status" className="rounded-lg bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          🎉 It&apos;s complete and shared. It shows on your profile, and others can find it in the catalogue.
        </p>
      )}

      <section className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-start">
        {hero ? (
          // eslint-disable-next-line @next/next/no-img-element -- storage URLs
          <img src={hero.url} alt={project.title} className="aspect-square w-full rounded-2xl object-cover" />
        ) : (
          <div className="flex aspect-[3/1] w-full flex-col items-center justify-center gap-1 rounded-2xl bg-brand-soft text-center text-sm text-muted md:aspect-square">
            <span className="text-4xl text-brand/30" aria-hidden>◍</span>
            No photos yet
          </div>
        )}

        <div className="space-y-4">
          <div className="space-y-2">
            {!complete && (
              <span className="inline-block rounded-full bg-gold/30 px-2.5 py-0.5 text-xs font-semibold text-brand-dark">
                In progress · only you can see this
              </span>
            )}
            <h1 className="font-display text-3xl font-bold sm:text-4xl">{project.title}</h1>
            <Link href={`/u/${owner.username}`} className="inline-flex items-center gap-2 text-sm hover:underline">
              <Avatar url={owner.avatar_url} name={owner.display_name ?? owner.username} size={24} />
              {owner.display_name ?? `@${owner.username}`}
            </Link>
            {complete && project.completed_at && (
              <p className="text-xs text-muted">Completed {formatDate(project.completed_at.slice(0, 10))}</p>
            )}
          </div>

          <dl className="space-y-3 text-sm">
            <div>
              <dt className="font-semibold">Clay body</dt>
              <dd className="text-muted">{project.clay ? refLabel(project.clay) : "Not recorded"}</dd>
            </div>
            <div>
              <dt className="font-semibold">Glazes</dt>
              <dd className="text-muted">
                {glazes.length ? (
                  <ul className="space-y-0.5">{glazes.map((g) => <li key={g.id}>{refLabel(g)}</li>)}</ul>
                ) : (
                  "None yet"
                )}
              </dd>
            </div>
          </dl>

          {isOwner && (
            <div className="space-y-3 border-t border-line pt-4">
              <div className="flex flex-wrap gap-2">
                <Link href={`/projects/${project.id}/add/glaze`} className="btn-primary text-sm">+ Glaze layer</Link>
                <Link href={`/projects/${project.id}/add/firing`} className="btn-primary text-sm">+ Firing</Link>
                <Link href={`/projects/${project.id}/add/note`} className="btn-secondary text-sm">+ Note</Link>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                {!complete ? (
                  <Link href={`/projects/${project.id}/complete`} className="font-semibold text-brand hover:underline">
                    ✓ Mark complete
                  </Link>
                ) : (
                  <>
                    <Link href={`/projects/${project.id}/complete`} className="text-muted hover:text-foreground">Change main photo</Link>
                    <form action={reopenProject}>
                      <input type="hidden" name="project_id" value={project.id} />
                      <SubmitButton className="text-muted hover:text-foreground" pendingText="…">Back to in progress</SubmitButton>
                    </form>
                  </>
                )}
                <Link href={`/projects/${project.id}/edit`} className="text-muted hover:text-foreground">Edit title or clay</Link>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="space-y-5">
        <h2 className="font-display text-2xl font-bold">The log</h2>
        <Timeline steps={project.steps} projectId={project.id} canEdit={isOwner} />
      </section>

      <p className="border-t border-line pt-4 text-xs text-muted">
        The Mudroom never certifies a glaze combination as food safe. Check the manufacturer&apos;s guidance and test your own work.
      </p>
    </div>
  );
}
