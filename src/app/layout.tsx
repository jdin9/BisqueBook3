import Link from "next/link";
import type { Metadata, Viewport } from "next";
import { siteIsPrivate } from "@/lib/site";
import { Assistant, Merriweather_Sans } from "next/font/google";
import { SiteHeader } from "@/components/site-header";
import { TourMount } from "@/components/tour-mount";
import { TermsBanner } from "@/components/legal/terms-banner";
import { ConfigNotice } from "@/components/config-notice";
import { AppSetup } from "@/components/app/install";
import "./globals.css";

// Same typefaces as 4pottery.ca.
const assistant = Assistant({
  variable: "--font-assistant",
  subsets: ["latin"],
});

const merriweatherSans = Merriweather_Sans({
  variable: "--font-merriweather-sans",
  subsets: ["latin"],
});

const baseMetadata: Metadata = {
  title: {
    default: "The Mudroom · 4 Pottery",
    template: "%s · The Mudroom",
  },
  description:
    "The Mudroom by 4 Pottery: see what potters are making, glaze layer by glaze layer, and share your own work.",
  applicationName: "The Mudroom",
  appleWebApp: {
    capable: true,
    title: "Mudroom",
    // Not "black-translucent": on iOS 26+ that draws a fog over the status bar
    // in the installed app. With "default" the page starts below the clock and
    // iPhone colours that strip from our sticky, full-width, opaque green header.
    // (iOS reads this when the app is added to the home screen.)
    statusBarStyle: "default",
  },
};

export async function generateMetadata(): Promise<Metadata> {
  // While in private testing, ask search engines not to list any page.
  if (await siteIsPrivate()) return { ...baseMetadata, robots: { index: false, follow: false } };
  return baseMetadata;
}

export const viewport: Viewport = {
  themeColor: "#1a3a2c",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${assistant.variable} ${merriweatherSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans text-[17px]">
        <ConfigNotice />
        <SiteHeader />
        <TermsBanner />
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-16 pt-6 sm:px-6">{children}</main>
        <TourMount />
        <AppSetup />
        <footer className="space-y-1 print:hidden border-t border-line px-4 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center text-sm text-muted">
          <p>
            The Mudroom is part of{" "}
            <a href="https://4pottery.ca" className="font-semibold text-brand hover:underline">
              4 Pottery
            </a>
            , Toronto.
          </p>
          <p className="text-xs">
            We never certify any glaze combination as food safe. ·{" "}
            <Link href="/guidelines" className="underline hover:text-foreground">Community guidelines</Link> ·{" "}
            <Link href="/terms" className="underline hover:text-foreground">Terms</Link> ·{" "}
            <Link href="/privacy" className="underline hover:text-foreground">Privacy</Link>
          </p>
        </footer>
      </body>
    </html>
  );
}
