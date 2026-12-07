import type { Metadata } from "next";
import Link from "next/link";
import { InstallSteps } from "@/components/app/install";
import { siteOrigin } from "@/lib/origin";
import { qrSvg } from "@/lib/qr";

export const metadata: Metadata = { title: "Get the app" };

export default async function GetTheApp() {
  const qr = await qrSvg(`${await siteOrigin()}/app`);
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold">Get the app</h1>
        <p className="text-muted">
          Put the Mudroom on your home screen. It opens full screen like any other app, with no address bar, and you stay signed in.
          It&apos;s free and takes a few seconds, with no app store needed.
        </p>
      </div>
      <InstallSteps qr={qr} />
      <div className="space-y-2 text-sm text-muted">
        <p><strong className="text-foreground">Is it different from the website?</strong> No. It&apos;s the same Mudroom, so your pieces, photos and studios are all there, and it updates by itself.</p>
        <p><strong className="text-foreground">Taking photos:</strong> when you add a photo, your phone asks whether to take one or choose from your library.</p>
      </div>
      <Link href="/" className="inline-block text-sm text-muted hover:text-foreground">← Home</Link>
    </div>
  );
}
