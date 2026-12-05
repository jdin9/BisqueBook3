import Link from "next/link";
import { glazeList, type ResultCard as Result } from "@/lib/projects";

/** A glaze firing in the gallery: the photo, and the glazes on the piece at that firing. */
export function ResultCard({ r }: { r: Result }) {
  return (
    <Link href={`/projects/${r.project.id}#step-${r.stepId}`} className="group block">
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-brand-soft">
        {/* eslint-disable-next-line @next/next/no-img-element -- storage URLs */}
        <img src={r.photo} alt="" loading="lazy" className="size-full object-cover transition group-hover:scale-[1.02]" />
        <div className="absolute left-2 top-2 flex flex-wrap gap-1">
          {r.reglaze && (
            <span className="rounded-full bg-surface/90 px-2 py-0.5 text-xs font-semibold text-brand-dark">Reglaze</span>
          )}
          {r.project.status === "in_progress" && (
            <span className="rounded-full bg-surface/90 px-2 py-0.5 text-xs font-semibold text-brand-dark">Work in progress</span>
          )}
        </div>
      </div>
      <p className="mt-2 line-clamp-2 text-sm font-medium group-hover:underline">
        {r.glazes.length ? glazeList(r.glazes) : "Glazes not logged"}
      </p>
      <p className="truncate text-xs text-muted">
        {r.project.title} · {r.owner.display_name ?? `@${r.owner.username}`}
      </p>
    </Link>
  );
}
