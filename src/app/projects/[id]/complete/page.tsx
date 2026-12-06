import type { Metadata } from "next";
import Link from "next/link";
import { heroPhoto, requireOwnProject } from "@/lib/projects";
import { CompleteForm } from "@/components/projects/project-forms";
import { formatDate } from "@/components/projects/timeline";

export const metadata: Metadata = { title: "Mark complete" };

const CAPTION = { start: "Start", glaze: "Before firing", firing: "After firing", note: "Note" } as const;

export default async function CompleteProject({ params }: PageProps<"/projects/[id]/complete">) {
  const { id } = await params;
  const { project } = await requireOwnProject(id, `/projects/${id}/complete`);
  const hero = heroPhoto(project);
  const done = project.status === "complete";

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href={`/projects/${project.id}`} className="text-sm text-muted hover:text-foreground">← {project.title}</Link>
      <div>
        <h1 className="font-display text-3xl font-bold">Mark complete</h1>
        <p className="mt-1 text-muted">
          {done
            ? "This piece is already marked complete."
            : "The piece is shown as finished instead of a work in progress. You can still add to it afterwards, for example a reglaze."}
        </p>
      </div>
      <div className="card">
        {!hero ? (
          <div className="space-y-3">
            <p>Add a photo of the finished piece first, so people can see how it turned out.</p>
            <div className="flex flex-wrap gap-2">
              <Link href={`/projects/${project.id}/add/firing`} className="btn-primary text-sm">+ Firing with photos</Link>
              <Link href={`/projects/${project.id}/add/note`} className="btn-secondary text-sm">+ Note with photos</Link>
            </div>
          </div>
        ) : (
          <CompleteForm projectId={project.id}
            photo={{ url: hero.url, caption: `${CAPTION[hero.step.kind]} · ${formatDate(hero.step.happened_on)}` }} />
        )}
      </div>
    </div>
  );
}
