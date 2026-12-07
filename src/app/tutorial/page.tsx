import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentProfile } from "@/lib/profile";
import { StartTourButton } from "@/components/tour";

export const metadata: Metadata = { title: "Tutorial" };

type Step = { title: string; body: string; link?: [string, string] };

const SECTIONS: { heading: string; intro: string; steps: Step[] }[] = [
  {
    heading: "Log your pieces",
    intro: "A project is one piece, from greenware to the finished pot.",
    steps: [
      { title: "Start a project", body: "Snap a photo of your piece and note the clay body. It's shared in the Mudroom from the start, so others can follow along.", link: ["/projects/new", "New project"] },
      { title: "Log every layer", body: "Each glaze gets a photo, how it went on (dipped, brushed, poured), how many coats or seconds, and where. Underglaze on greenware counts too." },
      { title: "Record every firing", body: "Bisque or glaze, the cone and how it came out: great, ran, crawled or crazed. Add more glaze and fire again as many times as you like. The last photo you add becomes the piece's main photo." },
      { title: "Mark it complete", body: "When the piece is done, mark it complete. Every glaze firing joins the gallery with its full story." },
    ],
  },
  {
    heading: "Find glazes you can use",
    intro: "Collections are sets of glazes and clays, like your studio's shelf or your own kit.",
    steps: [
      { title: "Browse the catalogue", body: "Look up any glaze and see what people made with it, how it fired and what it was layered with.", link: ["/catalogue", "Catalogue"] },
      { title: "Join or start a collection", body: "Join your studio's collection, or start one with the glazes on your shelf.", link: ["/collections", "Collections"] },
      { title: "Filter to what you can make", body: "In the catalogue, filter everyone's pieces down to the ones made with glazes from your collections." },
      { title: "Follow potters", body: "Follow people whose work you like and see their new pieces under Following." },
    ],
  },
  {
    heading: "Fire with your studio",
    intro: "A studio is a collection with members. Its owner and managers keep the kiln records.",
    steps: [
      { title: "Join your studio", body: "Scan the QR code on the studio poster, or enter its code.", link: ["/join", "Join a studio"] },
      { title: "Set up the kilns", body: "Owners and managers: under Firing, add each kiln, how it's controlled (switches, sitter, timer, controller) and when the elements were last replaced." },
      { title: "Load the kiln", body: "Start a load and tick members' pieces as they go in, or just note how full the kiln is if the pieces aren't on the site.", link: ["/firing", "Firing"] },
      { title: "Keep the firing log", body: "Log switch changes, temperatures, the vent and notes as you go. Logging the shut-off marks the firing done and puts it on every piece's timeline. Don't know when the sitter dropped? Log just the day." },
      { title: "Unload", body: "Add witness cones and photos, and report any problems with a piece (glaze ran or spat, stuck to a shelf or cookie, cracked, blew up) with photos. The potter sees it on their piece." },
    ],
  },
];

export default async function TutorialPage() {
  const profile = await getCurrentProfile();
  const starts = SECTIONS.map((_, i) => SECTIONS.slice(0, i).reduce((t, s) => t + s.steps.length, 0));
  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div className="card space-y-4 bg-brand-soft/60 text-center sm:p-8">
        <h1 className="font-display text-3xl font-bold">Take the tour</h1>
        <p className="text-lg text-muted">
          A one-minute walk through the Mudroom. We&apos;ll go page by page and point out what&apos;s where: the catalogue, logging
          your pieces, collections, studios and firing.
        </p>
        <StartTourButton className="btn-primary px-6 py-3 text-base">Start the tour →</StartTourButton>
        <p className="text-xs text-muted">Use Next and Back to move along, or End tour to stop. You can take it again any time.</p>
      </div>

      {/* Hidden inside the installed app: they already have it. */}
      <div className="card flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left standalone:hidden" data-get-app>
        <span className="text-4xl" aria-hidden>📲</span>
        <div className="flex-1 space-y-1">
          <h2 className="font-display text-xl font-bold">Get the app</h2>
          <p className="text-muted">Put the Mudroom on your phone&apos;s home screen. It&apos;s free, takes a few seconds, and opens like any other app.</p>
        </div>
        <Link href="/app" className="btn-primary shrink-0">Download the app</Link>
      </div>

      <details className="group space-y-4">
        <summary className="cursor-pointer font-semibold text-brand">Prefer to read? The whole guide, step by step</summary>
        <nav aria-label="Sections" className="mt-4 flex flex-wrap gap-2 text-sm">
          {SECTIONS.map((s, i) => (
            <a key={s.heading} href={`#part-${i + 1}`} className="rounded-full border border-line bg-surface px-3 py-1.5 font-medium hover:border-brand">{s.heading}</a>
          ))}
        </nav>
        {SECTIONS.map((s, i) => (
          <section key={s.heading} id={`part-${i + 1}`} className="scroll-mt-24 space-y-3 pt-4">
            <div>
              <h2 className="font-display text-2xl font-bold">{s.heading}</h2>
              <p className="mt-1 text-muted">{s.intro}</p>
            </div>
            <ol className="space-y-3">
              {s.steps.map((step, j) => (
                <li key={step.title} className="card flex gap-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand font-display font-bold text-gold">{starts[i] + j + 1}</span>
                  <div>
                    <h3 className="font-semibold">{step.title}</h3>
                    <p className="mt-1 text-muted">{step.body}</p>
                    {step.link && (
                      <Link href={step.link[0]} className="mt-2 inline-block text-sm font-semibold text-brand hover:underline">{step.link[1]} →</Link>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </details>

      {!profile && (
        <div className="card text-center" data-tour="sign-up">
          <p className="font-semibold">It&apos;s free to join.</p>
          <Link href="/sign-up" className="btn-primary mt-4">Get started</Link>
        </div>
      )}
    </div>
  );
}
