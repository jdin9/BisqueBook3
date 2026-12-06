import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/legal-page";
import { CONTACT_URL, LEGAL_NAME } from "@/lib/legal";

export const metadata: Metadata = { title: "Privacy Policy" };

const Contact = () => <Link href={CONTACT_URL} className="text-brand underline">Feedback and contact page</Link>;

export default function Privacy() {
  return (
    <LegalPage title="Privacy Policy" intro={<>
      This policy explains what personal information {LEGAL_NAME} collects through the Mudroom, why, and the choices you have. We follow
      Canada&apos;s Personal Information Protection and Electronic Documents Act (PIPEDA).
    </>}>
      <section>
        <h2>What we collect</h2>
        <ul>
          <li><strong>Account details:</strong> your email address, password (stored encrypted; we can&apos;t read it), username, and if you
            choose, a display name, bio and profile photo. If you sign in with Google or Apple, we receive your name and email from them.</li>
          <li><strong>Your birthday.</strong> Kept private: never shown to anyone, only used to check you&apos;re 13 or older and whether you can
            see 18+ projects.</li>
          <li><strong>What you post:</strong> projects, photos, glaze layers, firings, notes, recipes, collections, ratings, saves and who you
            follow. Photos are resized in your browser, and location data (GPS) is removed from them before upload.</li>
          <li><strong>Studio records:</strong> if you belong to a studio, its owner and managers can record your pieces in kiln loads, firing logs
            and problem reports.</li>
          <li><strong>Your choices:</strong> whether you agreed to these policies and when, whether you&apos;d like marketing email, and whether we
            may use your photos in ads.</li>
          <li><strong>Technical information:</strong> our hosting providers keep standard logs (such as IP addresses and browser type) to run and
            secure the service. We use cookies only to keep you signed in. We don&apos;t use advertising trackers.</li>
        </ul>
      </section>

      <section>
        <h2>What&apos;s public</h2>
        <p>The Mudroom is a sharing site. Your username, display name, bio, profile photo, projects, photos, recipes, collections and ratings can
          be seen by others (18+ projects only by adults who chose to see them). Your email, birthday and choices are never shown to other
          members.</p>
      </section>

      <section>
        <h2>How we use it</h2>
        <ul>
          <li>To run the Mudroom: your account, your content, notifications, studios and kiln records.</li>
          <li>To keep it safe: age checks, 18+ tagging, reports and moderation.</li>
          <li>To send account email (confirming your address, resetting your password).</li>
          <li>To send news and offers from 4 Pottery, <strong>only if you said yes</strong>. Every marketing email will have an unsubscribe link,
            and you can turn it off in Settings.</li>
          <li>To use your photos as examples in ads for the Mudroom, <strong>only if you said yes</strong> (see the{" "}
            <Link href="/terms" className="text-brand underline">Terms</Link>).</li>
        </ul>
        <p>We don&apos;t sell your personal information.</p>
      </section>

      <section>
        <h2>Where it&apos;s stored, and who helps us</h2>
        <p>Your information is stored by Supabase (database, sign-in and photo storage) in Oregon, USA, and the site is served by Vercel, which
          may process requests in data centres around the world, including the USA. These companies act for us and may only use your
          information to provide their service. Because it&apos;s stored outside Canada, it may be accessed by courts or authorities there under
          their laws.</p>
      </section>

      <section>
        <h2>Members under 18</h2>
        <p>Members must be 13 or older, and members under 18 need permission from a parent or guardian. Members under 18 never see projects tagged
          18+. A parent or guardian can ask us to see, correct or delete their child&apos;s information through the <Contact />.</p>
      </section>

      <section>
        <h2>How long we keep it</h2>
        <p>We keep your information while you have an account. When you delete your account, your email, birthday, name, bio, photo and choices
          are deleted right away; your projects and recipes are deleted too, or kept without your name if you choose that. Backups held by our
          providers are cleared on their normal schedule.</p>
      </section>

      <section>
        <h2>Your choices and rights</h2>
        <ul>
          <li>Change your profile, email preferences and ad-photo permission any time in <Link href="/settings" className="text-brand underline">Settings</Link>.</li>
          <li>Delete any project, recipe or collection, or your whole account, yourself.</li>
          <li>Ask for a copy of the personal information we hold about you, or to correct it, through the <Contact />.</li>
          <li>If you&apos;re not happy with how we handled a privacy concern, you can contact the Office of the Privacy Commissioner of Canada.</li>
        </ul>
      </section>

      <section>
        <h2>Changes</h2>
        <p>If we change this policy, we&apos;ll update the date above and ask you to agree to the new version the next time you use the Mudroom.</p>
      </section>

      <section>
        <h2>Contact</h2>
        <p>Privacy questions or requests: reach us through the <Contact />.</p>
      </section>
    </LegalPage>
  );
}
