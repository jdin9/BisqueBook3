import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getBrands } from "@/lib/catalog-server";
import { clayWithoutColour, quickPicks, requireOwnProject, toPickerItem } from "@/lib/projects";
import { StepForm } from "@/components/projects/project-forms";

const TITLES = { start: "Edit the start", glaze: "Edit glaze layer", firing: "Edit firing", note: "Edit note" } as const;

export const metadata: Metadata = { title: "Edit step" };

export default async function EditStep({ params }: PageProps<"/projects/[id]/steps/[stepId]">) {
  const { id, stepId } = await params;
  const { viewer, project } = await requireOwnProject(id, `/projects/${id}/steps/${stepId}`);
  const step = project.steps.find((s) => s.id === stepId);
  if (!step) notFound();
  const [brands, glazePicks] = step.kind === "glaze"
    ? await Promise.all([getBrands(), quickPicks(viewer.id, "glazes")])
    : [[], []];
  const f = step.firing;
  const clayToColour = step.kind === "firing" ? await clayWithoutColour(project) : null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href={`/projects/${project.id}#step-${step.id}`} className="text-sm text-muted hover:text-foreground">← {project.title}</Link>
      <h1 className="font-display text-3xl font-bold">{TITLES[step.kind]}</h1>
      <div className="card">
        <StepForm kind={step.kind} projectId={project.id} stepId={step.id} userId={viewer.id} brands={brands} glazePicks={glazePicks} clayToColour={clayToColour}
          saved={{
            happened_on: step.happened_on,
            notes: step.notes,
            glaze: toPickerItem(step.glaze),
            method: step.method,
            amount: step.amount,
            amount_unit: step.amount_unit,
            where_applied: step.where_applied,
            techniques: step.techniques,
            firing_type: f?.firing_type,
            cone: f?.cone,
            temperature: f?.temperature,
            temperature_unit: f?.temperature_unit ?? viewer.temperature_unit,
            atmosphere: f?.atmosphere,
            kiln_type: f?.kiln_type,
            schedule_notes: f?.schedule_notes,
            kiln_position: step.kiln_position,
            outcome_tags: step.outcome_tags,
            result_colours: step.result_colours,
            result_finishes: step.result_finishes,
            photos: step.photos.map((p) => ({ id: p.id, url: p.url })),
          }} />
      </div>
    </div>
  );
}
