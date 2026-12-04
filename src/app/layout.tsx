import type { Metadata, Viewport } from "next";
import { Fraunces, Geist } from "next/font/google";
import { SiteHeader } from "@/components/site-header";
import { ConfigNotice } from "@/components/config-notice";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "BisqueBook",
    template: "%s · BisqueBook",
  },
  description:
    "Log your glaze combinations layer by layer, and see what other potters made with the glazes you have.",
  applicationName: "BisqueBook",
  appleWebApp: {
    capable: true,
    title: "BisqueBook",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#faf6f0",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <ConfigNotice />
        <SiteHeader />
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-16 pt-6 sm:px-6">{children}</main>
        <footer className="border-t border-line px-4 py-6 text-center text-xs text-muted">
          BisqueBook never certifies any glaze combination as food safe.
        </footer>
      </body>
    </html>
  );
}
