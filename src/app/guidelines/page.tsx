import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Community guidelines" };

/** The house rules: who can join, 18+ projects, reporting. */
export default function Guidelines() {
  return (
    <article className="mx-auto max-w-2xl space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold">Community guidelines</h1>
        <p className="mt-2 text-lg text-muted">
          The Mudroom is for potters of every age, from studio kids to seasoned throwers. These few rules keep it a good place to share your work.
        </p>
      </div>

      <section className="space-y-2">
        <h2 className="font-display text-xl font-bold">Who can join</h2>
        <p>You need to be <strong>13 or older</strong> to have an account. We ask for your birthday when you join. It&apos;s kept private and
          only used to keep 18+ projects away from members under 18.</p>
      </section>

      <section className="space-y-2" id="18-plus">
        <h2 className="font-display text-xl font-bold">18+ projects</h2>
        <p>Clay has always been used for all kinds of work, including the human body and adult themes. You&apos;re welcome to share it here,
          as long as it&apos;s tagged.</p>
        <ul className="list-disc space-y-1 pl-6">
          <li>Tick <strong>18+: not suitable for kids</strong> when you start or edit a project with nudity, sexual themes, strong language or
            anything else you wouldn&apos;t show a 13-year-old.</li>
          <li>18+ projects are only shown to members 18 and over who turn on <strong>Show 18+ projects</strong> in{" "}
            <Link href="/settings#age" className="text-brand underline">Settings</Link>. Members under 18 and visitors who aren&apos;t signed in
            never see them.</li>
          <li>If two people report a project as not suitable for kids, it&apos;s tagged 18+ automatically and an admin checks it.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-xl font-bold">Not allowed, tagged or not</h2>
        <ul className="list-disc space-y-1 pl-6">
          <li>Harassment, bullying, threats or hate aimed at anyone.</li>
          <li>Sexual content involving anyone under 18, ever.</li>
          <li>Spam and advertising that has nothing to do with your pottery.</li>
          <li>Other people&apos;s photos or work posted as your own.</li>
          <li>Personal details about other people (addresses, phone numbers).</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-xl font-bold">Reporting</h2>
        <p>See something that breaks these rules? Use <strong>Report</strong> at the bottom of any project, profile, recipe or collection.
          Reports are private: nobody is told who reported them.</p>
        <p>When two people report the same project for something other than 18+ content, it&apos;s hidden until an admin looks at it. A
          reported profile&apos;s photo, display name and bio are hidden the same way. Admins then put it back, tag it 18+, or remove it,
          and can close accounts that keep breaking the rules.</p>
      </section>

      <section className="space-y-2">
        <h2 className="font-display text-xl font-bold">Safety in the studio</h2>
        <p>Recipes and results are shared by members and aren&apos;t tested by the Mudroom. We never certify any glaze as food safe.</p>
      </section>

      <p className="border-t border-line pt-4 text-sm text-muted">
        Questions, or something we should add? Tell us on the <Link href="/feedback" className="text-brand underline">Feedback and contact</Link> page.
      </p>
    </article>
  );
}
