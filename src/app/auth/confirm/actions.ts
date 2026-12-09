"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isLinkType, safeNextPath } from "@/lib/validation";

/**
 * Uses the one-time code from an email link (password reset, confirm your
 * email) and signs the person in. Runs only when they tap the button, so
 * email scanners that open links can't use it up, and it works in any
 * browser, not only the one the email was asked for in.
 */
export async function confirmEmailLink(formData: FormData): Promise<void> {
  const tokenHash = String(formData.get("token_hash") ?? "");
  const type = formData.get("type");
  const next = safeNextPath(formData.get("next"));
  if (!tokenHash || !isLinkType(type)) redirect("/sign-in?error=link");

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
  if (error) redirect("/sign-in?error=link");

  // New members still need to pick a username.
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (userId && type !== "recovery") {
    const { data: profile } = await supabase.from("profiles").select("onboarded").eq("id", userId).maybeSingle();
    if (profile && !profile.onboarded) redirect(`/welcome?next=${encodeURIComponent(next)}`);
  }
  redirect(next);
}
