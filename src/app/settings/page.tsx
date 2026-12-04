import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";
import { AvatarUpload } from "@/components/avatar-upload";
import { ProfileForm, SetupForm } from "@/components/settings-forms";
import { FormMessage, SubmitButton } from "@/components/form-bits";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/sign-in?next=/settings");

  const { saved } = await searchParams;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const email = typeof claims?.claims?.email === "string" ? claims.claims.email : null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-end justify-between">
        <h1 className="font-display text-3xl font-semibold">Settings</h1>
        <Link href={`/u/${profile.username}`} className="text-sm text-clay hover:underline">
          View your profile
        </Link>
      </div>

      {saved === "password" && <FormMessage message="Password updated." />}

      <section className="card space-y-5">
        <h2 className="text-lg font-semibold">Profile</h2>
        <AvatarUpload userId={profile.id} url={profile.avatar_url}
          name={profile.display_name ?? profile.username} />
        <ProfileForm profile={profile} />
      </section>

      <section className="card space-y-4">
        <div>
          <h2 className="text-lg font-semibold">My setup</h2>
          <p className="text-sm text-muted">How you usually fire.</p>
        </div>
        <SetupForm profile={profile} />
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
      </section>
    </div>
  );
}
