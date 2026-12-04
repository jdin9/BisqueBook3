import Link from "next/link";
import type { ProjectSummary } from "@/lib/projects";

export function ProjectCard({ p, showOwner = true, showStatus = false }: { p: ProjectSummary; showOwner?: boolean; showStatus?: boolean }) {
  return (
    <Link href={`/projects/${p.id}`} className="group block">
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-brand-soft">
        {p.photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- storage URLs
          <img src={p.photo} alt="" loading="lazy" className="size-full object-cover transition group-hover:scale-[1.02]" />
        ) : (
          <div className="flex size-full items-center justify-center text-4xl text-brand/30" aria-hidden>◍</div>
        )}
        {showStatus && p.status === "in_progress" && (
          <span className="absolute left-2 top-2 rounded-full bg-surface/90 px-2 py-0.5 text-xs font-semibold text-brand-dark">
            In progress
          </span>
        )}
      </div>
      <p className="mt-2 truncate font-medium group-hover:underline">{p.title}</p>
      {showOwner && <p className="truncate text-xs text-muted">{p.owner.display_name ?? `@${p.owner.username}`}</p>}
    </Link>
  );
}
