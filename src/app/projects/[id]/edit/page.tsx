import type { Metadata } from "next";
import Link from "next/link";
import { getBrands } from "@/lib/catalog-server";
import { quickPicks, requireOwnProject, toPickerItem } from "@/lib/projects";
import { ProjectEditForm } from "@/components/projects/project-forms";
import { deleteProject } from "@/app/projects/actions";
import { SubmitButton } from "@/components/form-bits";

export const metadata: Metadata = { title: "Edit project" };

export default async function EditProject({ params, searchParams }: PageProps<"/projects/[id]/edit">) {
  const { id } = await params;
  const { viewer, project } = await requireOwnProject(id, `/projects/${id}/edit`);
  const [brands, clayPicks, sp] = await Promise.all([getBrands(), quickPicks(viewer.id, "clays"), searchParams]);
  const confirming = sp.confirm === "1";

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href={`/projects/${project.id}`} className="text-sm text-muted hover:text-foreground">← {project.title}</Link>
      <h1 className="font-display text-3xl font-bold">Edit project</h1>
      <div className="card">
        <ProjectEditForm project={{ id: project.id, title: project.title, clay: toPickerItem(project.clay), mature: project.mature,
          matureLocked: project.mature && project.mature_source !== null && project.mature_source !== "owner" }}
          brands={brands} clayPicks={clayPicks} />
      </div>

      <form action={deleteProject} className="card space-y-3">
        <input type="hidden" name="project_id" value={project.id} />
        <h2 className="font-semibold">Delete project</h2>
        {confirming ? (
          <>
            <p className="text-sm text-red-800">
              This deletes &ldquo;{project.title}&rdquo;, every step and every photo. It can&apos;t be undone.
            </p>
            <input type="hidden" name="confirm" value="delete" />
            <div className="flex flex-wrap gap-3">
              <SubmitButton className="rounded-full bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800" pendingText="Deleting…">
                Yes, delete it
              </SubmitButton>
              <Link href={`/projects/${project.id}/edit`} className="btn-secondary text-sm">Keep it</Link>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-muted">Removes the project, its steps and its photos.</p>
            <button className="rounded-full border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50">
              Delete project
            </button>
          </>
        )}
      </form>
    </div>
  );
}
