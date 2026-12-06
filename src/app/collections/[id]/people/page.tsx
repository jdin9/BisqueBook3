import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { getCurrentProfile } from "@/lib/profile";
import { collectionRole, getCollection } from "@/lib/collections";
import { formatCode, studioInvite, studioPeople } from "@/lib/studios";
import { siteOrigin } from "@/lib/origin";
import { qrSvg } from "@/lib/qr";
import { removeStudioMember, resetInvite, setManager } from "@/app/studios/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { SubmitButton } from "@/components/form-bits";
import { CopyButton } from "@/components/studios/copy-button";

export const metadata: Metadata = { title: "Studio people" };

const ROLE = { owner: "Owner", manager: "Manager", member: "Member" } as const;

/** A studio's invite link and members, for its owner and managers. */
export default async function StudioPeople({ params, searchParams }: PageProps<"/collections/[id]/people">) {
  const { id } = await params;
  const sp = await searchParams;
  const profile = await getCurrentProfile();
  if (!profile) redirect(`/sign-in?next=/collections/${id}/people`);
  const c = await getCollection(id);
  if (!c) notFound();
  const { isOwner, canEdit } = await collectionRole(c, profile.id);
  if (!c.is_studio || !canEdit) redirect(`/collections/${id}`);

  const [code, people, origin] = await Promise.all([
    studioInvite(c.id),
    studioPeople(c.id, c.owner.id, c.editors.map((e) => e.id)),
    siteOrigin(),
  ]);
  const link = code ? `${origin}/join/${code}` : null;
  const qr = link ? await qrSvg(link) : null;
  const notice = sp.removed ? "Removed from the studio." : sp.reset ? "New invite link made. The old one no longer works." : null;
  const problem = sp.remove_error ? "Couldn't remove them." : sp.invite_error ? "Couldn't make a new link. Please try again." : sp.manager_error ? "Couldn't change their role." : null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href={`/collections/${c.id}`} className="text-sm text-muted hover:text-foreground">← {c.name}</Link>
      <h1 className="font-display text-3xl font-bold">People</h1>
      {notice && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">{notice}</p>}
      {problem && <p role="alert" className="rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-800">{problem}</p>}

      <section className="card space-y-4">
        <div>
          <h2 className="font-display text-xl font-bold">Invite potters</h2>
          <p className="mt-1 text-sm text-muted">
            Potters scan the QR code with their phone camera and join in one tap. Print the poster for the studio wall, or send
            the link to your members. Anyone with it can join.
          </p>
        </div>
        {link && code && qr ? (
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <div
              role="img" aria-label={`QR code to join ${c.name}`} data-invite-qr
              className="w-44 shrink-0 self-center overflow-hidden rounded-xl border border-line bg-white p-2 sm:self-start [&>svg]:block [&>svg]:size-full"
              dangerouslySetInnerHTML={{ __html: qr }} />
            <div className="min-w-0 flex-1 space-y-4">
              <Link href={`/collections/${c.id}/people/poster`} className="btn-primary text-sm">Print a QR poster</Link>
              <div className="space-y-2">
                <p className="field-label">Invite link</p>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="min-w-0 flex-1 truncate rounded-lg bg-brand-soft px-3 py-2 text-sm" data-invite-link>{link}</code>
                  <CopyButton text={link} label="Copy link" />
                </div>
              </div>
              <p className="text-sm text-muted">
                Can&apos;t scan? They can enter the code <span className="font-mono font-bold text-foreground" data-invite-code>{formatCode(code)}</span> under
                Collections → &ldquo;Have a studio code?&rdquo;.
              </p>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted">No invite link yet.</p>
        )}
        <form action={resetInvite}>
          <input type="hidden" name="collection_id" value={c.id} />
          {code ? (
            <ConfirmButton message="Make a new link and code? The old ones stop working; people already in the studio stay."
              className="text-sm text-muted hover:text-foreground">Make a new link (stops the old one working)</ConfirmButton>
          ) : (
            <SubmitButton className="btn-primary text-sm" pendingText="…">Make an invite link</SubmitButton>
          )}
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">
          Members <span className="text-base font-normal text-muted">{people.length}</span>
        </h2>
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {people.map((p) => {
            const name = p.display_name ?? `@${p.username}`;
            const canRemove = p.role !== "owner" && p.id !== profile.id && (isOwner || p.role === "member");
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3" data-person={p.username}>
                <Link href={`/u/${p.username}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar url={p.avatar_url} name={name} size={36} />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{name}</span>
                    <span className="block truncate text-xs text-muted">@{p.username}</span>
                  </span>
                </Link>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${p.role === "member" ? "bg-brand-soft text-brand-dark" : "bg-gold/30 text-brand-dark"}`}>
                  {ROLE[p.role]}
                </span>
                <div className="flex items-center gap-3 text-sm">
                  {isOwner && p.role !== "owner" && (
                    <form action={setManager}>
                      <input type="hidden" name="collection_id" value={c.id} />
                      <input type="hidden" name="user_id" value={p.id} />
                      <input type="hidden" name="manager" value={p.role === "manager" ? "0" : "1"} />
                      <SubmitButton className="text-brand hover:underline" pendingText="…">
                        {p.role === "manager" ? "Make member" : "Make manager"}
                      </SubmitButton>
                    </form>
                  )}
                  {canRemove && (
                    <form action={removeStudioMember}>
                      <input type="hidden" name="collection_id" value={c.id} />
                      <input type="hidden" name="user_id" value={p.id} />
                      <ConfirmButton message={`Remove ${name} from ${c.name}? Their pieces leave any kiln load that hasn't been fired.`}
                        className="text-muted hover:text-red-700">Remove</ConfirmButton>
                    </form>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
