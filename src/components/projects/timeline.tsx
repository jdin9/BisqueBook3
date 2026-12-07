import Link from "next/link";
import type { Step } from "@/lib/projects";
import { glazeList, refLabel } from "@/lib/projects";
import { deleteStep, setMainPhoto } from "@/app/projects/actions";
import { SubmitButton } from "@/components/form-bits";
import { ConfirmButton } from "@/components/confirm-button";
import { UnverifiedTag } from "@/components/projects/catalog-picker";
import { catalogHref } from "@/lib/catalog";

const KIND_LABEL = { start: "Started", glaze: "Glaze layer", firing: "Firing", note: "Note" } as const;
const KIND_DOT = { start: "bg-brand", glaze: "bg-gold", firing: "bg-orange-700", note: "bg-muted" } as const;

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function formatDate(d: string) {
  return new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function firingTitle(step: Step) {
  const f = step.firing!;
  const heat = f.cone
    ? `cone ${f.cone}`
    : `${f.temperature}°${f.temperature_unit === "celsius" ? "C" : "F"}`;
  return `${cap(f.firing_type)} firing, ${heat}`;
}

export function Timeline({ steps, projectId, canEdit, mainPhotoId }: {
  steps: Step[]; projectId: string; canEdit: boolean; mainPhotoId?: string | null;
}) {
  const layerOf = (i: number) => steps.slice(0, i + 1).filter((s) => s.kind === "glaze").length;
  const isGlazeFiring = (s: Step) => s.kind === "firing" && s.firing?.firing_type === "glaze";
  // A layer after a glaze firing is a reglaze; a glaze firing's result is every layer before it.
  const firedBefore = (i: number) => steps.slice(0, i).filter(isGlazeFiring).length;
  const layersBefore = (i: number) => steps.slice(0, i).filter((s) => s.kind === "glaze" && s.glaze);
  return (
    <ol className="relative space-y-6 border-l-2 border-line pl-6 sm:pl-8">
      {steps.map((step, i) => {
        return (
          <li key={step.id} id={`step-${step.id}`} className="relative scroll-mt-24">
            <span className={`absolute -left-[33px] top-1.5 size-4 rounded-full ring-4 ring-background sm:-left-[41px] ${KIND_DOT[step.kind]}`} aria-hidden />
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                {step.kind === "glaze"
                  ? `Layer ${layerOf(i)}${firedBefore(i) ? " · reglaze" : ""}`
                  : isGlazeFiring(step) && firedBefore(i)
                    ? `Reglaze firing${firedBefore(i) > 1 ? ` ${firedBefore(i)}` : ""}`
                    : KIND_LABEL[step.kind]} · {formatDate(step.happened_on)}
              </p>
              {canEdit && (
                <div className="flex items-center gap-3 text-xs">
                  <Link href={`/projects/${projectId}/steps/${step.id}`} className="text-muted hover:text-foreground">Edit</Link>
                  {step.kind !== "start" && (
                    <form action={deleteStep}>
                      <input type="hidden" name="project_id" value={projectId} />
                      <input type="hidden" name="step_id" value={step.id} />
                      <ConfirmButton message="Delete this step and its photos?" className="text-muted hover:text-red-700">Delete</ConfirmButton>
                    </form>
                  )}
                </div>
              )}
            </div>

            {step.kind === "glaze" && step.glaze && (
              <div className="mt-1">
                <p className="font-display text-lg font-bold">
                  <Link href={catalogHref("glazes", step.glaze)} className="hover:underline">{refLabel(step.glaze)}</Link>
                  {step.glaze.status === "pending" && <UnverifiedTag />}
                  {step.glaze.kind === "underglaze" && <span className="ml-2 align-middle text-xs font-normal text-muted">underglaze</span>}
                </p>
                <p className="text-sm text-muted">
                  {[
                    step.method && cap(step.method),
                    step.amount && `${step.amount} ${step.amount_unit === "seconds" ? (step.amount === 1 ? "second" : "seconds") : step.amount === 1 ? "coat" : "coats"}`,
                    step.where_applied.join(", "),
                  ].filter(Boolean).join(" · ")}
                </p>
                {step.techniques.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {step.techniques.map((t) => (
                      <span key={t} className="rounded-full bg-brand-soft px-2 py-0.5 text-xs text-brand-dark">{t}</span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {step.kind === "firing" && step.firing && (
              <div className="mt-1">
                <p className="font-display text-lg font-bold">{firingTitle(step)}</p>
                {isGlazeFiring(step) && (
                  <p className="text-sm">
                    <span className="text-muted">On the piece: </span>
                    {layersBefore(i).length
                      ? glazeList(layersBefore(i).map((l) => l.glaze!))
                      : <span className="text-muted">no glaze layers logged before this firing</span>}
                  </p>
                )}
                <p className="text-sm text-muted">
                  {[
                    step.firing.atmosphere && cap(step.firing.atmosphere),
                    step.firing.kiln_type && `${step.firing.kiln_type} kiln`,
                    step.firing.schedule_notes,
                    step.kiln_position,
                  ].filter(Boolean).join(" · ")}
                </p>
                {(step.result_colours.length > 0 || step.result_finishes.length > 0) && (
                  <p className="mt-1 text-sm">
                    <span className="text-muted">Came out: </span>
                    {[
                      step.result_colours.join(", "),
                      step.result_finishes.join(", "),
                    ].filter(Boolean).join(" · ")}
                  </p>
                )}
                {step.outcome_tags.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {step.outcome_tags.map((t) => (
                      <span key={t} className={`rounded-full px-2 py-0.5 text-xs ${t === "looks great" ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"}`}>
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {step.notes && <p className="mt-2 max-w-prose whitespace-pre-line text-sm">{step.notes}</p>}

            {step.photos.length > 0 && (
              <div className="mt-3 grid max-w-xl grid-cols-2 gap-2 sm:grid-cols-3">
                {step.photos.map((ph) => (
                  <div key={ph.id} id={`photo-${ph.id}`} className="relative scroll-mt-24" data-photo={ph.id}>
                    <a href={ph.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl">
                      {/* eslint-disable-next-line @next/next/no-img-element -- storage URLs */}
                      <img src={ph.url} alt="" loading="lazy" className="aspect-square w-full object-cover" />
                    </a>
                    {ph.id === mainPhotoId ? (
                      <span className="absolute left-1.5 top-1.5 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white" data-main-photo>
                        ★ Main photo
                      </span>
                    ) : canEdit && (
                      <form action={setMainPhoto} className="absolute left-1.5 top-1.5">
                        <input type="hidden" name="project_id" value={projectId} />
                        <input type="hidden" name="photo_id" value={ph.id} />
                        <SubmitButton className="rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-black/80" pendingText="…">
                          Make main photo
                        </SubmitButton>
                      </form>
                    )}
                  </div>
                ))}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export { formatDate };
