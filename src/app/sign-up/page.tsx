import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth-card";
import { SignUpForm } from "@/components/auth-forms";
import { OAuthButtons } from "@/components/oauth-buttons";
import { getCurrentProfile } from "@/lib/profile";
import { siteIsPrivate } from "@/lib/site";

export const metadata: Metadata = { title: "Sign up" };

export default async function SignUpPage() {
  if (await getCurrentProfile()) redirect("/");
  const inviteRequired = await siteIsPrivate();

  return (
    <AuthCard
      title="Join the Mudroom"
      subtitle="Free. Share your pieces and see what others made with your glazes."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/sign-in" className="font-medium text-brand hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <OAuthButtons />
      <SignUpForm inviteRequired={inviteRequired} />
    </AuthCard>
  );
}
