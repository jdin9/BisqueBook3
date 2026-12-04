import Link from "next/link";
import { getCurrentProfile } from "@/lib/profile";

const STEPS = [
  {
    title: "Log every layer",
    body: "Photo, glaze, how many coats or seconds dipped, and where it went. Underglaze on greenware counts too.",
  },
  {
    title: "Record every firing",
    body: "Bisque or glaze, cone, atmosphere and how it came out: great, ran, crawled or crazed.",
  },
  {
    title: "Find what you can make",
    body: "Filter everyone's finished pieces down to the glazes in your collections and your clay body.",
  },
];

export default async function Home() {
  const profile = await getCurrentProfile();

  return (
    <div className="space-y-12">
      <section className="pt-6 text-center sm:pt-12">
        <h1 className="mx-auto max-w-2xl font-display text-4xl font-semibold leading-tight sm:text-5xl">
          {profile
            ? `Welcome, ${profile.display_name ?? profile.username}.`
            : "Every glaze combination, layer by layer."}
        </h1>
        <p className="mx-auto mt-4 max-w-xl text-lg text-muted">
          {profile
            ? "Your project log and the glaze catalogue are being built next. Set up your profile while you wait."
            : "BisqueBook is a shared log of pottery projects. See what other potters made with the glazes you already have."}
        </p>
        <div className="mt-8 flex justify-center gap-3">
          {profile ? (
            <Link href="/settings" className="btn-primary">Set up your profile</Link>
          ) : (
            <>
              <Link href="/sign-up" className="btn-primary">Sign up free</Link>
              <Link href="/sign-in" className="btn-secondary">Sign in</Link>
            </>
          )}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {STEPS.map((step, i) => (
          <div key={step.title} className="card">
            <span className="font-display text-2xl font-semibold text-clay">{i + 1}</span>
            <h2 className="mt-2 font-semibold">{step.title}</h2>
            <p className="mt-1 text-sm text-muted">{step.body}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
