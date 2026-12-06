import Link from "next/link";
import { TERMS_UPDATED } from "@/lib/legal";

/** Shared layout for the Terms and the Privacy Policy. */
export function LegalPage({ title, intro, children }: { title: string; intro: React.ReactNode; children: React.ReactNode }) {
  return (
    <article className="mx-auto max-w-2xl space-y-8 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-bold [&_li]:mt-1 [&_section]:space-y-2 [&_ul]:list-disc [&_ul]:pl-6">
      <div>
        <h1 className="font-display text-3xl font-bold">{title}</h1>
        <p className="mt-1 text-sm text-muted">Last updated {TERMS_UPDATED}</p>
        <div className="mt-4 text-lg text-muted">{intro}</div>
      </div>
      {children}
      <nav className="flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-4 text-sm">
        <Link href="/terms" className="text-brand hover:underline">Terms of Service</Link>
        <Link href="/privacy" className="text-brand hover:underline">Privacy Policy</Link>
        <Link href="/guidelines" className="text-brand hover:underline">Community guidelines</Link>
      </nav>
    </article>
  );
}
