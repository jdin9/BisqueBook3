import type { Metadata } from "next";
import Link from "next/link";
import { allPhotos, heroPhoto, requireOwnProject } from "@/lib/projects";
import { CompleteForm } from "@/components/projects/project-forms";
import { formatDate } from "@/components/projects/timeline";

export const metadata: Metadata = { title: "Mark complete" };

const CAPTION = { start: "Start", glaze: "Before firing", firing: "After firing", note: "Note" } as const;

export default async function CompleteProject({ params }: PageProps<"/projects/[id]/complete">) {
  const { id } = await params;
  const { project } = await requireOwnProject(id, `/projects/${id}/complete`);
  const photos = allPhotos(project).reverse();
  const hero = heroPhoto(project);
  const done = project.status === "complete";

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href={`/projects/${project.id}`} className="text-sm text-muted hover:text-foreground">← {project.title}</Link>
      <div>
        <h1 className="font-display text-3xl font-bold">{done ? "Change the main photo" : "Mark complete"}</h1>
        {!done && (
          <p className="mt-1 text-muted">
            Pick the photo that shows how it turned out. It becomes the main photo, and the piece is shown as
            finished instead of a work in progress. You can still add to it afterwards, for example a reglaze.
          </p>
        )}
      </div>
      <div className="card">
        {photos.length === 0 ? (
          <div className="space-y-3">
            <p>Add a photo of the finished piece first, so people can see how it turned out.</p>
            <div className="flex flex-wrap gap-2">
              <Link href={`/projects/${project.id}/add/firing`} className="btn-primary text-sm">+ Firing with photos</Link>
              <Link href={`/projects/${project.id}/add/note`} className="btn-secondary text-sm">+ Note with photos</Link>
            </div>
          </div>
        ) : (
          <CompleteForm projectId={project.id} defaultHero={hero?.id ?? null}
            photos={photos.map((p) => ({ id: p.id, url: p.url, caption: `${CAPTION[p.step.kind]} · ${formatDate(p.step.happened_on)}` }))} />
        )}
      </div>
    </div>
  );
}
