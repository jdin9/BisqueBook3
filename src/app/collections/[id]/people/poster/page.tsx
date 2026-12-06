import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { collectionRole, getCollection } from "@/lib/collections";
import { formatCode, studioInvite } from "@/lib/studios";
import { siteOrigin } from "@/lib/origin";
import { qrSvg } from "@/lib/qr";
import { PrintButton } from "@/components/studios/print-button";

export const metadata: Metadata = { title: "Join poster" };

/** A printable poster for the studio wall: scan to join. */
export default async function JoinPoster({ params }: PageProps<"/collections/[id]/people/poster">) {
  const { id } = await params;
  const profile = await getCurrentProfile();
  if (!profile) redirect(`/sign-in?next=/collections/${id}/people/poster`);
  const c = await getCollection(id);
  if (!c) notFound();
  const { canEdit } = await collectionRole(c, profile.id);
  if (!c.is_studio || !canEdit) redirect(`/collections/${id}`);
  const code = await studioInvite(c.id);
  if (!code) redirect(`/collections/${id}/people`);
  const origin = await siteOrigin();
  const qr = await qrSvg(`${origin}/join/${code}`);

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/collections/${c.id}/people`} className="text-sm text-muted hover:text-foreground">← People</Link>
        <PrintButton />
      </div>
      <article className="space-y-6 rounded-3xl border-2 border-brand-dark bg-white p-8 text-center print:border-0 print:p-0">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-brand-hover">The Mudroom by 4 Pottery</p>
        <h1 className="font-display text-4xl font-bold leading-tight">Join {c.name}</h1>
        <p className="text-lg text-muted">Scan with your phone camera to join the studio, log your pieces and see when they&apos;re fired.</p>
        <div role="img" aria-label={`QR code to join ${c.name}`} data-poster-qr
          className="mx-auto w-72 max-w-full [&>svg]:block [&>svg]:size-full"
          dangerouslySetInnerHTML={{ __html: qr }} />
        <p className="text-base text-muted">
          No camera? Go to <span className="font-semibold text-foreground">{origin.replace(/^https?:\/\//, "")}/join</span> and enter
        </p>
        <p className="font-mono text-4xl font-bold tracking-widest">{formatCode(code)}</p>
      </article>
    </div>
  );
}
