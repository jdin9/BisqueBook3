import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { FollowButton } from "@/components/people/follow-button";
import type { Person } from "@/lib/collections";

/** A potter in a list: avatar, name, an optional note, and a follow button (not for yourself). */
export function PersonRow({ p, note, following, viewerId }: { p: Person; note?: string; following: boolean; viewerId: string | null }) {
  const name = p.display_name ?? `@${p.username}`;
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <Link href={`/u/${p.username}`} className="shrink-0"><Avatar url={p.avatar_url} name={name} size={40} /></Link>
      <Link href={`/u/${p.username}`} className="min-w-0 flex-1">
        <span className="block truncate font-medium hover:underline">{name}</span>
        <span className="block truncate text-xs text-muted">@{p.username}{note && ` · ${note}`}</span>
      </Link>
      {viewerId !== p.id && <FollowButton userId={p.id} name={name} following={following} signedIn={!!viewerId} small />}
    </li>
  );
}
