import type { Metadata } from "next";
import Link from "next/link";
import { glazeList, shareCaption, type ShareCard } from "@/lib/projects";
import { socialCounts, socialPicks, socialSuggestions } from "@/lib/socials";
import { siteOrigin } from "@/lib/origin";
import { setSocialPick } from "@/app/admin/actions";
import { ShareImage } from "@/components/projects/share-image";
import { SubmitButton } from "@/components/form-bits";

export const metadata: Metadata = { title: "Socials" };

const PAGE = 24;
const TABS = [
  { key: "suggested", label: "Suggested" },
  { key: "shared", label: "Shared" },
  { key: "rejected", label: "Rejected" },
] as const;

/**
 * Pieces to post on 4 Pottery's social media. Only from potters who allowed
 * their photos to be used. Marking one shared or rejected takes it out of the
 * suggestions (undo from its tab).
 */
export default async function Socials({ searchParams }: PageProps<"/admin/socials">) {
  const sp = await searchParams;
  const tab = sp.tab === "shared" || sp.tab === "rejected" ? sp.tab : "suggested";
  const page = Math.min(Math.max(Number(sp.page) || 1, 1), 20);
  const [counts, origin] = await Promise.all([socialCounts(), siteOrigin()]);
  const suggested = tab === "suggested" ? await socialSuggestions(PAGE * page + 1) : [];
  const picked = tab !== "suggested" ? await socialPicks(tab) : [];
  const cards: (ShareCard & { decidedAt?: string })[] = tab === "suggested" ? suggested.slice(0, PAGE * page) : picked;
  const more = tab === "suggested" && suggested.length > PAGE * page;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-bold">Socials</h1>
        <p className="max-w-prose text-muted">
          Pieces to share on 4 Pottery&apos;s social media, glaze fired ones first. Only from members who said yes to their photos
          being used (never under-18s or 18+ pieces). Make the picture, post it, then mark it shared so it isn&apos;t suggested again.
          Reject the ones that won&apos;t do.
        </p>
      </div>

      <nav className="flex gap-2" aria-label="Socials">
        {TABS.map((t) => (
          <Link key={t.key} href={t.key === "suggested" ? "/admin/socials" : `/admin/socials?tab=${t.key}`}
            aria-current={tab === t.key ? "page" : undefined}
            className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${tab === t.key ? "bg-brand text-white" : "bg-brand-soft text-brand-dark hover:bg-brand-soft/70"}`}>
            {t.label}{t.key !== "suggested" && <span className="ml-1 font-normal opacity-80">{counts[t.key]}</span>}
          </Link>
        ))}
      </nav>

      {cards.length === 0 ? (
        <div className="card text-muted">
          {tab === "suggested"
            ? "Nothing to suggest right now. New pieces show up here as members who allow it add photos."
            : tab === "shared" ? "Nothing marked shared yet." : "Nothing rejected."}
        </div>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" data-socials={tab}>
          {cards.map((c) => (
            <li key={c.id} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3" data-social={c.id}>
              <Link href={`/projects/${c.id}`} className="group block">
                <div className="aspect-square overflow-hidden rounded-xl bg-brand-soft">
                  {c.photo && (
                    // eslint-disable-next-line @next/next/no-img-element -- storage URLs
                    <img src={c.photo} alt="" loading="lazy" className="size-full object-cover transition group-hover:scale-[1.02]" />
                  )}
                </div>
                <p className="mt-2 line-clamp-2 text-sm font-medium group-hover:underline">
                  {c.glazes.length ? glazeList(c.glazes) : "Glazes not logged"}
                </p>
              </Link>
              <p className="-mt-2 truncate text-xs text-muted">
                {c.title} · <Link href={`/u/${c.owner.username}`} className="hover:underline">@{c.owner.username}</Link>
                {c.decidedAt && ` · ${tab === "shared" ? "shared" : "rejected"} ${new Date(c.decidedAt).toLocaleDateString("en-CA", { month: "short", day: "numeric" })}`}
              </p>
              <div className="mt-auto flex flex-wrap items-center gap-2">
                <ShareImage projectId={c.id} fileName={`mudroom-${c.id.slice(0, 8)}.png`}
                  caption={shareCaption({ id: c.id, title: c.title, glazes: c.glazes, username: c.owner.username }, origin)} />
                {tab === "suggested" ? (
                  <>
                    <PickForm id={c.id} status="shared" tab={tab} className="btn-primary text-sm">Mark shared</PickForm>
                    <PickForm id={c.id} status="rejected" tab={tab} className="text-sm text-muted hover:text-red-700">Reject</PickForm>
                  </>
                ) : (
                  <>
                    {tab === "rejected" && <PickForm id={c.id} status="shared" tab={tab} className="btn-secondary text-sm">Mark shared</PickForm>}
                    <PickForm id={c.id} status="undo" tab={tab} className="text-sm text-muted hover:text-foreground">
                      Undo (suggest again)
                    </PickForm>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {more && (
        <div className="text-center">
          <Link href={`/admin/socials?page=${page + 1}`} scroll={false} className="btn-secondary">Show more</Link>
        </div>
      )}
    </div>
  );
}

function PickForm({ id, status, tab, className, children }: {
  id: string; status: "shared" | "rejected" | "undo"; tab: string; className: string; children: React.ReactNode;
}) {
  return (
    <form action={setSocialPick}>
      <input type="hidden" name="project_id" value={id} />
      <input type="hidden" name="status" value={status} />
      <input type="hidden" name="tab" value={tab} />
      <SubmitButton className={className} pendingText="…">{children}</SubmitButton>
    </form>
  );
}
