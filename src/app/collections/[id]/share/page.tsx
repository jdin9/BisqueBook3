import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { collectionRole, getCollection } from "@/lib/collections";
import { formatCode, studioInvite } from "@/lib/studios";
import { siteOrigin } from "@/lib/origin";
import { qrSvg } from "@/lib/qr";
import { resetInvite } from "@/app/studios/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { SubmitButton } from "@/components/form-bits";
import { CopyButton } from "@/components/studios/copy-button";

export const metadata: Metadata = { title: "Share a collection" };

/**
 * Share a collection that isn't a studio: a link, a QR code and (once its
 * owner or an editor makes one) a code to type in. Anyone can share it; a
 * studio's invite lives on its People page instead.
 */
export default async function ShareCollection({ params, searchParams }: PageProps<"/collections/[id]/share">) {
  const { id } = await params;
  const sp = await searchParams;
  const [c, profile] = await Promise.all([getCollection(id), getCurrentProfile()]);
  if (!c) notFound();
  if (c.is_studio) redirect(`/collections/${id}`);
  const [{ canEdit }, code, origin] = await Promise.all([
    collectionRole(c, profile?.id ?? null),
    studioInvite(c.id),
    siteOrigin(),
  ]);
  const link = code ? `${origin}/join/${code}` : `${origin}/collections/${c.id}`;
  const qr = await qrSvg(link);
  const notice = sp.reset ? (code ? "New code made. The old one no longer works." : null) : null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href={`/collections/${c.id}`} className="text-sm text-muted hover:text-foreground">← {c.name}</Link>
      <h1 className="font-display text-3xl font-bold">Share {c.name}</h1>
      {notice && <p role="status" className="rounded-lg bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">{notice}</p>}
      {sp.invite_error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-800">Couldn&apos;t make a code. Please try again.</p>}

      <section className="card space-y-4">
        <p className="text-sm text-muted">
          Send the link, or let friends scan the QR code with their phone camera. It opens the collection, and they can join
          it in one tap.
        </p>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <div
            role="img" aria-label={`QR code for ${c.name}`} data-share-qr
            className="w-44 shrink-0 self-center overflow-hidden rounded-xl border border-line bg-white p-2 sm:self-start [&>svg]:block [&>svg]:size-full"
            dangerouslySetInnerHTML={{ __html: qr }} />
          <div className="min-w-0 flex-1 space-y-4">
            <div className="space-y-2">
              <p className="field-label">Link</p>
              <div className="flex flex-wrap items-center gap-2">
                <code className="min-w-0 flex-1 truncate rounded-lg bg-brand-soft px-3 py-2 text-sm" data-share-link>{link}</code>
                <CopyButton text={link} label="Copy link" />
              </div>
            </div>
            {code ? (
              <p className="text-sm text-muted">
                Or they can enter the code <span className="font-mono font-bold text-foreground" data-share-code>{formatCode(code)}</span> under
                Collections → &ldquo;Have a code?&rdquo;.
              </p>
            ) : canEdit ? (
              <p className="text-sm text-muted">Want a short code people can type in? Make one below.</p>
            ) : null}
          </div>
        </div>
        {canEdit && (
          <form action={resetInvite}>
            <input type="hidden" name="collection_id" value={c.id} />
            <input type="hidden" name="back" value="share" />
            {code ? (
              <ConfirmButton message="Make a new code? The old code and link stop working; people already in the collection stay."
                className="text-sm text-muted hover:text-foreground">Make a new code (stops the old one working)</ConfirmButton>
            ) : (
              <SubmitButton className="btn-primary text-sm" pendingText="…">Make a share code</SubmitButton>
            )}
          </form>
        )}
      </section>
    </div>
  );
}
