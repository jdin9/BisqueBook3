import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/legal/legal-page";
import { CONTACT_URL, LEGAL_NAME } from "@/lib/legal";

export const metadata: Metadata = { title: "Terms of Service" };

const Contact = () => <Link href={CONTACT_URL} className="text-brand underline">Feedback and contact page</Link>;

export default function Terms() {
  return (
    <LegalPage title="Terms of Service" intro={<>
      These terms are the agreement between you and {LEGAL_NAME} (&quot;we&quot;, &quot;us&quot;), of Toronto, Ontario, for using the
      Mudroom at mudroom.4pottery.ca. Please read them with our <Link href="/privacy" className="text-brand underline">Privacy Policy</Link> and{" "}
      <Link href="/guidelines" className="text-brand underline">Community guidelines</Link>, which are part of this agreement.
    </>}>
      <section>
        <h2>1. Agreeing to these terms</h2>
        <p>By creating an account or using the Mudroom, you agree to these terms. If you don&apos;t agree, please don&apos;t use it.</p>
      </section>

      <section>
        <h2>2. Who can use the Mudroom</h2>
        <ul>
          <li>You must be at least 13 years old to create an account.</li>
          <li>If you&apos;re under 18, you need permission from a parent or guardian, and they should read these terms with you.</li>
          <li>You must give us your real birthday. We use it to keep 18+ projects away from members under 18.</li>
          <li>You&apos;re responsible for your account and for keeping your password safe. Tell us right away if you think someone else is using it.</li>
        </ul>
      </section>

      <section>
        <h2>3. Your content</h2>
        <ul>
          <li><strong>It&apos;s yours.</strong> You keep ownership of the photos, notes, recipes and everything else you post (&quot;your content&quot;).</li>
          <li><strong>Permission to show it.</strong> So the Mudroom can work, you give us a non-exclusive, royalty-free, worldwide licence to store,
            copy, resize, display and share your content on the Mudroom, for as long as it&apos;s posted. That includes showing it to other
            members and visitors, in the catalogue, on glaze and clay pages, and in your studios&apos; kiln records.</li>
          <li><strong>Photos in our ads, only if you say yes.</strong> If you tick &quot;Let 4 Pottery use my photos as examples in ads for the
            Mudroom&quot; (at sign-up or in Settings), you also let us use your project photos, with your username, as examples in our
            advertising and social media for the Mudroom. We won&apos;t edit them beyond cropping and resizing, and we won&apos;t sell them.
            You can turn this off at any time in Settings; we&apos;ll stop using your photos in new ads from then on.</li>
          <li><strong>Shared recipes are public.</strong> A recipe posted on the Mudroom can be seen by anyone and freely mixed and used by other
            members and visitors. Don&apos;t post a recipe you want to keep private, or one that isn&apos;t yours to share.</li>
          <li><strong>You&apos;re responsible for what you post.</strong> Only post content you made or have the right to share, and that follows
            the Community guidelines. Tag projects that aren&apos;t suitable for kids as 18+.</li>
        </ul>
      </section>

      <section>
        <h2>4. What&apos;s not allowed</h2>
        <p>Don&apos;t use the Mudroom to break the law or the Community guidelines, harass anyone, post someone else&apos;s work as your own,
          spam, collect other members&apos; information, or interfere with the site (for example by scraping it, overloading it, or trying to get
          around its security or age protections).</p>
      </section>

      <section>
        <h2>5. Moderation</h2>
        <p>Members can report content. We may tag content 18+, hide it, remove it, or suspend or close an account that breaks these terms or the
          Community guidelines, with or without notice. Content reported by several members may be tagged or hidden automatically while we review
          it.</p>
      </section>

      <section>
        <h2>6. Studios and kiln records</h2>
        <p>Studios use the Mudroom to keep records of kiln loads, firings and problems. Those records are kept by the studio&apos;s owner and
          managers. Each studio is responsible for its own kilns, firings and the records it keeps, and for how it treats its members&apos;
          pieces. {LEGAL_NAME} doesn&apos;t operate other studios&apos; kilns and isn&apos;t responsible for them.</p>
      </section>

      <section>
        <h2>7. Glazes, recipes and safety</h2>
        <p>Glaze results, recipes, firing schedules and other information on the Mudroom are shared by members for inspiration. We don&apos;t test
          or verify them. <strong>We never certify any glaze or combination as food safe.</strong> Follow the manufacturer&apos;s guidance, wear
          proper protection when handling raw materials, and test your own work before using it with food or drink.</p>
      </section>

      <section>
        <h2>8. No guarantees</h2>
        <p>The Mudroom is provided &quot;as is&quot; and &quot;as available&quot;. We work to keep it running and your content safe, but we
          don&apos;t promise that it will always be available, error-free, or that content will never be lost. Keep your own copies of photos you
          care about.</p>
      </section>

      <section>
        <h2>9. Limit of liability</h2>
        <p>As far as the law allows, {LEGAL_NAME} isn&apos;t liable for any indirect or consequential loss, or for damage to kilns, kiln
          shelves or pieces, failed or ruined firings, lost pieces or lost data, arising from using the Mudroom or relying on information shared on
          it. Where we are liable, our total liability is limited to the amount you paid us for the Mudroom in the 12 months before the claim
          (which, while the Mudroom is free, is $0) or $100, whichever is more. Nothing in these terms limits rights you have under consumer
          protection law that can&apos;t be limited.</p>
      </section>

      <section>
        <h2>10. Price</h2>
        <p>The Mudroom is free for now. We may introduce paid features or plans later (for example private recipes). We&apos;ll tell you before
          anything you already use starts to cost money, and you&apos;ll never be charged without agreeing to it first.</p>
      </section>

      <section>
        <h2>11. Deleting your account</h2>
        <p>You can delete your account at any time in Settings. You choose whether to delete everything you posted, or keep your projects and
          recipes up with your name taken off (shown as &quot;Former member&quot;). You can also delete any project, recipe or collection yourself
          at any time.</p>
      </section>

      <section>
        <h2>12. Changes to these terms</h2>
        <p>We may update these terms. If we make changes, we&apos;ll update the date above and ask you to agree to the new version the next time
          you use the Mudroom. If you don&apos;t agree, you can delete your account.</p>
      </section>

      <section>
        <h2>13. Law</h2>
        <p>These terms are governed by the laws of Ontario and the federal laws of Canada that apply there. Any dispute will be handled by the
          courts in Toronto, Ontario, unless the law where you live says otherwise.</p>
      </section>

      <section>
        <h2>14. Contact</h2>
        <p>Questions about these terms? Reach us through the <Contact />.</p>
      </section>
    </LegalPage>
  );
}
