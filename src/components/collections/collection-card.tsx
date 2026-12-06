import Link from "next/link";
import { Avatar } from "@/components/avatar";
import type { CollectionSummary } from "@/lib/collections";

function plural(n: number, one: string, many: string) {
  return `${n.toLocaleString()} ${n === 1 ? one : many}`;
}

export function CollectionCard({ c, badge }: { c: CollectionSummary; badge?: string }) {
  return (
    <Link href={`/collections/${c.id}`} className="card flex flex-col gap-3 transition hover:border-brand">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-display text-lg font-bold leading-snug">
          {c.name}
          {c.is_studio && <span className="ml-2 align-middle rounded-full bg-gold/30 px-2 py-0.5 font-sans text-xs font-semibold text-brand-dark">Studio</span>}
        </h3>
        {badge && <span className="shrink-0 rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-medium text-brand-dark">{badge}</span>}
      </div>
      {c.description && <p className="line-clamp-2 text-sm text-muted">{c.description}</p>}
      <p className="mt-auto text-sm text-muted">
        {plural(c.glazes, "glaze", "glazes")} · {plural(c.clays, "clay body", "clay bodies")} ·{" "}
        {plural(c.members, "member", "members")}
      </p>
      <div className="flex items-center gap-2 text-sm">
        <Avatar url={c.owner.avatar_url} name={c.owner.display_name ?? c.owner.username} size={24} />
        <span className="text-muted">by {c.owner.display_name ?? `@${c.owner.username}`}</span>
      </div>
    </Link>
  );
}
