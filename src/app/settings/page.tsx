import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";
import { AvatarUpload } from "@/components/avatar-upload";
import { AgeForm, PermissionsForm, ProfileForm, SocialsForm } from "@/components/settings-forms";
import { getSocials } from "@/lib/socials-server";
import { ageSettings } from "@/lib/age-server";
import { FormMessage, SubmitButton } from "@/components/form-bits";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/sign-in?next=/settings");

  const { saved } = await searchParams;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const email = typeof claims?.claims?.email === "string" ? claims.claims.email : null;
  const [age, { data: held }, { data: consent }, socials] = await Promise.all([
    ageSettings(profile.id),
    supabase.from("profile_holds").select("held_at").eq("user_id", profile.id).maybeSingle(),
    supabase.from("member_consents").select("marketing_email").eq("user_id", profile.id).maybeSingle(),
    getSocials(profile.id),
  ]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-end justify-between">
        <h1 className="font-display text-3xl font-semibold">Settings</h1>
        <Link href={`/u/${profile.username}`} className="text-sm text-brand hover:underline">
          View your profile
        </Link>
      </div>

      {saved === "password" && <FormMessage message="Password updated." />}

      {held && (
        <p role="status" className="rounded-lg bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          Your profile was reported, so your photo, display name and bio are hidden while an admin reviews it. You can&apos;t change them until then.
        </p>
      )}

      <section className="card space-y-5">
        <h2 className="text-lg font-semibold" data-tour="profile">Profile</h2>
        <AvatarUpload userId={profile.id} url={profile.avatar_url}
          name={profile.display_name ?? profile.username} />
        <ProfileForm profile={profile} />
      </section>

      <section className="card space-y-4" id="socials">
        <h2 className="text-lg font-semibold">Social media</h2>
        {age.adult ? (
          <SocialsForm socials={socials} />
        ) : age.birthDate ? (
          <p className="text-sm text-muted" data-socials-minor>
            Social media handles are for members 18 and over. When 4 Pottery shares your work, we tag your Mudroom username, @{profile.username}.
          </p>
        ) : (
          <p className="text-sm text-muted" data-socials-no-birthday>
            Add your birthday under <a href="#age" className="text-brand underline">Age</a> first. Social media handles are for members 18 and over.
          </p>
        )}
      </section>

      <section className="card space-y-4" id="age">
        <h2 className="text-lg font-semibold">Age and 18+ projects</h2>
        <AgeForm age={age} />
      </section>

      <section className="card space-y-4" id="permissions">
        <h2 className="text-lg font-semibold">Photos and email</h2>
        <PermissionsForm photos={profile.photos_for_ads} marketing={consent?.marketing_email ?? false} />
      </section>

      <section className="card space-y-4">
        <h2 className="text-lg font-semibold">Account</h2>
        {email && (
          <p className="text-sm">
            Signed in as <span className="font-medium">{email}</span>
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Link href="/reset-password" className="btn-secondary">Change password</Link>
          <form action={signOut}>
            <SubmitButton className="btn-secondary" pendingText="Signing out…">Sign out</SubmitButton>
          </form>
        </div>
        <p className="border-t border-line pt-4 text-sm text-muted">
          <Link href="/terms" className="underline">Terms</Link> · <Link href="/privacy" className="underline">Privacy</Link> ·{" "}
          <Link href="/settings/delete" className="text-red-700 underline" data-delete-account>Delete your account</Link>
        </p>
      </section>
    </div>
  );
}
