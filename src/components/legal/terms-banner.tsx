import Link from "next/link";
import { getCurrentProfile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { TERMS_VERSION } from "@/lib/legal";
import { acceptTerms } from "@/app/auth/actions";
import { SubmitButton } from "@/components/form-bits";

/** Members who haven't agreed to the current Terms and Privacy Policy are asked to, once. */
export async function TermsBanner() {
  const profile = await getCurrentProfile();
  if (!profile?.onboarded) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("member_consents").select("terms_version").eq("user_id", profile.id).maybeSingle();
  if (data?.terms_version === TERMS_VERSION) return null;
  const updated = !!data?.terms_version;
  return (
    <div className="border-b border-gold/40 bg-gold/20 print:hidden" data-terms-banner>
      <form action={acceptTerms} className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5 text-sm sm:px-6">
        <p>
          {updated ? "We've updated our " : "We've added "}
          <Link href="/terms" className="font-semibold underline">Terms of Service</Link> and{" "}
          <Link href="/privacy" className="font-semibold underline">Privacy Policy</Link>. Please read them and agree to keep using the Mudroom.
        </p>
        <SubmitButton className="btn-primary shrink-0 px-4 py-1.5 text-sm" pendingText="…">I agree</SubmitButton>
      </form>
    </div>
  );
}
