import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { studioByCode } from "@/lib/studios";
import { joinStudio } from "@/app/studios/actions";
import { SubmitButton } from "@/components/form-bits";

export const metadata: Metadata = { title: "You're invited" };

/** An invite or share link: what the studio or collection is, and a button to join it. */
export default async function JoinStudio({ params }: PageProps<"/join/[code]">) {
  const raw = (await params).code;
  const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code !== raw) redirect(`/join/${code}`);
  const [studio, profile] = await Promise.all([studioByCode(code), getCurrentProfile()]);
  if (!studio) redirect("/join?wrong=1");

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div className="card space-y-4 text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-hover">You&apos;re invited to</p>
        <h1 className="font-display text-3xl font-bold">{studio.name}</h1>
        {studio.description && <p className="whitespace-pre-line text-muted">{studio.description}</p>}
        <p className="text-sm text-muted">
          Run by {studio.owner_name} · {studio.members.toLocaleString()} {studio.members === 1 ? "member" : "members"}
        </p>
        <div className="space-y-2 rounded-xl bg-brand-soft p-4 text-left text-sm text-brand-dark">
          <p className="font-semibold">When you join</p>
          {!studio.is_studio ? (
            <ul className="list-disc space-y-1 pl-5">
              <li>The collection&apos;s glazes and clay bodies count as &ldquo;what I have&rdquo; when you browse.</li>
              <li>You can pick its firings when you log a firing, and suggest glazes for it.</li>
            </ul>
          ) : (
          <ul className="list-disc space-y-1 pl-5">
            <li>The studio&apos;s glazes and clay bodies count as &ldquo;what I have&rdquo; when you browse.</li>
            <li>You can pick the studio&apos;s firings when you log a firing.</li>
            <li>
              The studio&apos;s owner and managers can put your pieces in a kiln load. When they fire it, the firing goes on your
              piece&apos;s timeline, and you add the photos and how it came out.
            </li>
          </ul>
          )}
          <p>You can leave any time.</p>
        </div>
        {profile ? (
          <form action={joinStudio}>
            <input type="hidden" name="code" value={code} />
            <SubmitButton className="btn-primary" pendingText="Joining…">Join {studio.name}</SubmitButton>
          </form>
        ) : (
          <div className="flex flex-wrap justify-center gap-3">
            <Link href={`/sign-up?next=/join/${code}`} className="btn-primary">Join the Mudroom</Link>
            <Link href={`/sign-in?next=/join/${code}`} className="btn-secondary">Sign in</Link>
          </div>
        )}
      </div>
    </div>
  );
}
