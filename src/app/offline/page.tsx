import type { Metadata } from "next";
import { RetryButton } from "@/components/app/retry-button";

export const metadata: Metadata = { title: "Offline", robots: { index: false } };

/** Shown by the service worker when a page can't load without a connection. */
export default function Offline() {
  // Covers the whole screen: it's saved signed out, so the header behind it isn't yours.
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-background px-6 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] text-center">
      {/* A plain <img>: the service worker keeps this icon, not the image resizer's copies. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/icon-192.png" alt="" width={72} height={72} className="rounded-2xl" />
      <h1 className="font-display text-3xl font-bold">You&apos;re offline</h1>
      <p className="max-w-sm text-muted">
        The Mudroom needs a connection to load. Check your Wi-Fi or data, then try again.
      </p>
      <RetryButton />
    </div>
  );
}
