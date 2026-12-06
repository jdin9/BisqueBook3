import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getBrands } from "@/lib/catalog-server";
import { clayWithoutColour, quickPicks, requireOwnProject } from "@/lib/projects";
import { StepForm } from "@/components/projects/project-forms";
import { presetsForMember, presetSummary } from "@/lib/collections";

const TITLES = { glaze: "Add a glaze layer", firing: "Add a firing", note: "Add a note" } as const;

export const metadata: Metadata = { title: "Add to project" };

export default async function AddStep({ params }: PageProps<"/projects/[id]/add/[kind]">) {
  const { id, kind } = await params;
  if (kind !== "glaze" && kind !== "firing" && kind !== "note") notFound();
  const { viewer, project } = await requireOwnProject(id, `/projects/${id}/add/${kind}`);
  const [brands, glazePicks] = kind === "glaze"
    ? await Promise.all([getBrands(), quickPicks(viewer.id, "glazes")])
    : [[], []];

  // Firing defaults: the member's kiln setup, and bisque until a glaze layer has been logged.
  const lastFiring = project.steps.filter((s) => s.firing).at(-1)?.firing;
  const saved = kind === "firing"
    ? {
        firing_type: project.steps.some((s) => s.kind === "glaze") ? "glaze" : "bisque",
        cone: project.steps.some((s) => s.kind === "glaze") ? viewer.default_cone : lastFiring?.cone ?? null,
        temperature_unit: viewer.temperature_unit,
        atmosphere: lastFiring?.atmosphere ?? viewer.default_atmosphere,
        kiln_type: lastFiring?.kiln_type ?? viewer.default_kiln_type,
      }
    : {};

  const reglaze = project.steps.some((s) => s.kind === "firing" && s.firing?.firing_type === "glaze");
  const presets = kind === "firing"
    ? (await presetsForMember(viewer.id)).map((p) => ({ ...p, summary: presetSummary(p) }))
    : [];
  const clayToColour = kind === "firing" ? await clayWithoutColour(project) : null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href={`/projects/${project.id}`} className="text-sm text-muted hover:text-foreground">← {project.title}</Link>
      <h1 className="font-display text-3xl font-bold">{TITLES[kind]}</h1>
      {kind === "glaze" && reglaze && (
        <p className="rounded-lg bg-brand-soft px-4 py-2.5 text-sm text-brand-dark">
          This piece has already been glaze fired, so this layer is a reglaze. It goes on top of the earlier
          layers, and the earlier firing keeps its own result and photos.
        </p>
      )}
      <div className="card">
        <StepForm kind={kind} projectId={project.id} userId={viewer.id} brands={brands} glazePicks={glazePicks} presets={presets} saved={saved} clayToColour={clayToColour} />
      </div>
    </div>
  );
}
