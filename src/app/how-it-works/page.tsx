import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "How it works" };

const STEPS = [
  {
    title: "Start a project",
    body: "Snap a photo of your piece, greenware or bisque, and note the clay body.",
  },
  {
    title: "Log every layer",
    body: "Each glaze you add gets a photo, how it went on (dipped, brushed, poured), how many coats or seconds, and where. Underglaze on greenware counts too.",
  },
  {
    title: "Record every firing",
    body: "Bisque or glaze, the cone, the atmosphere, and how it came out: great, ran, crawled or crazed. Add more glaze and fire again as many times as you like.",
  },
  {
    title: "Shared as you go",
    body: "Every piece is in the Mudroom from the start, so others can follow along. Each glaze firing joins the gallery with its full story, and you mark the piece complete when it's done.",
  },
  {
    title: "Find what you can make",
    body: "Add the glazes on your shelf or at your studio, then filter everyone's pieces down to the ones you could make yourself.",
  },
];

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold">How the Mudroom works</h1>
        <p className="mt-2 text-lg text-muted">
          A shared logbook for pottery: what went on each piece, and how it came out of the kiln.
        </p>
      </div>

      <ol className="space-y-3">
        {STEPS.map((step, i) => (
          <li key={step.title} className="card flex gap-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand font-display font-bold text-gold">
              {i + 1}
            </span>
            <div>
              <h2 className="font-semibold">{step.title}</h2>
              <p className="mt-1 text-muted">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="card bg-brand-soft/60 text-center">
        <p className="font-semibold">It&apos;s free to join.</p>
        <p className="mt-1 text-sm text-muted">Glaze catalogs and project logging are opening in stages.</p>
        <Link href="/sign-up" className="btn-primary mt-4">Get started</Link>
      </div>
    </div>
  );
}
