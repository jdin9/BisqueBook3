import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth-card";
import { WelcomeForm } from "@/components/auth-forms";
import { getCurrentProfile } from "@/lib/profile";
import { safeNextPath } from "@/lib/validation";
import { siteIsPrivate } from "@/lib/site";
import { ageSettings } from "@/lib/age-server";

export const metadata: Metadata = { title: "Welcome" };

export default async function WelcomePage({ searchParams }: PageProps<"/welcome">) {
  const next = safeNextPath((await searchParams).next);
  const profile = await getCurrentProfile();
  if (!profile) redirect("/sign-in");
  if (profile.onboarded) redirect(next);

  return (
    <AuthCard title="One last step" subtitle="Pick the username other potters will see.">
      <WelcomeForm next={next} suggestedName={profile.display_name}
        inviteRequired={await siteIsPrivate()} askAge={!(await ageSettings(profile.id)).birthDate} />
    </AuthCard>
  );
}
