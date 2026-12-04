import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth-card";
import { SignInForm } from "@/components/auth-forms";
import { OAuthButtons } from "@/components/oauth-buttons";
import { FormMessage } from "@/components/form-bits";
import { getCurrentProfile } from "@/lib/profile";
import { safeNextPath } from "@/lib/validation";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  if (await getCurrentProfile()) redirect(next);

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to log projects and manage your collections."
      footer={
        <>
          New to the Mudroom?{" "}
          <Link href="/sign-up" className="font-medium text-brand hover:underline">
            Sign up free
          </Link>
        </>
      }
    >
      {params.error === "link" && (
        <div className="mb-4">
          <FormMessage error="That link has expired or was already used. Please try again." />
        </div>
      )}
      <OAuthButtons next={next} />
      <SignInForm next={next} />
    </AuthCard>
  );
}
