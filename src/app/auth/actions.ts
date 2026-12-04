"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  USERNAME_HINT,
  isValidUsername,
  normalizeUsername,
  safeNextPath,
} from "@/lib/validation";

export type FormState = {
  error?: string;
  message?: string;
  fields?: Record<string, string>;
};

const NOT_CONFIGURED: FormState = {
  error: "Sign-in isn't set up yet. Add your Supabase keys (see README).",
};

async function siteOrigin(): Promise<string> {
  const fromEnv = process.env.NEXT_PUBLIC_SITE_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  const h = await headers();
  const origin = h.get("origin");
  if (origin) return origin;
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}

function text(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

// ---------------------------------------------------------------------------
// Sign up / sign in / sign out
// ---------------------------------------------------------------------------

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;

  const email = text(formData, "email");
  const password = String(formData.get("password") ?? "");
  const username = normalizeUsername(formData.get("username"));
  const displayName = text(formData, "display_name");
  const fields = { email, username, display_name: displayName };

  if (!email) return { error: "Enter your email.", fields };
  if (password.length < 8) return { error: "Use a password of at least 8 characters.", fields };
  if (!isValidUsername(username)) return { error: `Username: ${USERNAME_HINT}`, fields };

  const supabase = await createClient();

  const { data: available, error: checkError } = await supabase.rpc("username_available", {
    candidate: username,
  });
  if (checkError) return { error: "Something went wrong. Please try again.", fields };
  if (!available) return { error: `The username "${username}" is taken.`, fields };

  const origin = await siteOrigin();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { username, display_name: displayName || null },
      emailRedirectTo: `${origin}/auth/callback?next=/`,
    },
  });
  if (error) return { error: error.message, fields };

  // With email confirmation on, there is no session until they click the link.
  if (!data.session) {
    return {
      message: `Check ${email} for a link to confirm your account.`,
    };
  }

  revalidatePath("/", "layout");
  redirect("/");
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;

  const email = text(formData, "email");
  const password = String(formData.get("password") ?? "");
  const next = safeNextPath(formData.get("next"));

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "Wrong email or password.", fields: { email } };

  revalidatePath("/", "layout");
  redirect(next);
}

export async function signOut() {
  if (isSupabaseConfigured) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  revalidatePath("/", "layout");
  redirect("/");
}

// ---------------------------------------------------------------------------
// Password reset
// ---------------------------------------------------------------------------

export async function requestPasswordReset(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;

  const email = text(formData, "email");
  if (!email) return { error: "Enter your email." };

  const supabase = await createClient();
  const origin = await siteOrigin();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  });

  // Same answer whether or not the account exists.
  return { message: `If ${email} has an account, a reset link is on its way.` };
}

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;

  const password = String(formData.get("password") ?? "");
  if (password.length < 8) return { error: "Use a password of at least 8 characters." };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };

  redirect("/settings?saved=password");
}

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

async function requireUserId() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/sign-in");
  return { supabase, userId };
}

/** First-time setup after a Google/Apple sign-up: choose a username. */
export async function completeWelcome(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;

  const username = normalizeUsername(formData.get("username"));
  const displayName = text(formData, "display_name");
  const fields = { username, display_name: displayName };
  if (!isValidUsername(username)) return { error: `Username: ${USERNAME_HINT}`, fields };

  const { supabase, userId } = await requireUserId();
  const { error } = await supabase
    .from("profiles")
    .update({ username, display_name: displayName || null, onboarded: true })
    .eq("id", userId);

  if (error) {
    if (error.code === "23505") return { error: `The username "${username}" is taken.`, fields };
    return { error: "Couldn't save. Please try again.", fields };
  }

  revalidatePath("/", "layout");
  redirect(safeNextPath(formData.get("next")));
}

export async function updateProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;

  const username = normalizeUsername(formData.get("username"));
  const displayName = text(formData, "display_name");
  const bio = text(formData, "bio");
  if (!isValidUsername(username)) return { error: `Username: ${USERNAME_HINT}` };
  if (displayName.length > 60) return { error: "Display name can be at most 60 characters." };
  if (bio.length > 500) return { error: "Bio can be at most 500 characters." };

  const { supabase, userId } = await requireUserId();
  const { error } = await supabase
    .from("profiles")
    .update({ username, display_name: displayName || null, bio: bio || null, onboarded: true })
    .eq("id", userId);

  if (error) {
    if (error.code === "23505") return { error: `The username "${username}" is taken.` };
    return { error: "Couldn't save. Please try again." };
  }

  revalidatePath("/", "layout");
  return { message: "Profile saved." };
}

const UNITS = ["fahrenheit", "celsius"];
const ATMOSPHERES = ["oxidation", "reduction", "raku", "soda", "wood"];
const KILN_TYPES = ["electric", "gas", "wood", "other"];

function oneOf(value: string, allowed: string[]): string | null {
  return allowed.includes(value) ? value : null;
}

export async function updateSetup(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;

  const { supabase, userId } = await requireUserId();
  const { error } = await supabase
    .from("profiles")
    .update({
      temperature_unit: oneOf(text(formData, "temperature_unit"), UNITS) ?? "fahrenheit",
      default_cone: text(formData, "default_cone") || null,
      default_atmosphere: oneOf(text(formData, "default_atmosphere"), ATMOSPHERES),
      default_kiln_type: oneOf(text(formData, "default_kiln_type"), KILN_TYPES),
    })
    .eq("id", userId);

  if (error) return { error: "Couldn't save. Please try again." };
  revalidatePath("/settings");
  return { message: "Setup saved." };
}

/** Saves the public URL of an avatar the browser already uploaded. */
export async function saveAvatarUrl(avatarUrl: string | null): Promise<FormState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;

  const { supabase, userId } = await requireUserId();

  // Only accept files from this user's own folder in our avatars bucket.
  if (avatarUrl !== null) {
    const { data } = supabase.storage.from("avatars").getPublicUrl(`${userId}/`);
    if (!avatarUrl.startsWith(data.publicUrl)) return { error: "Invalid avatar." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({ avatar_url: avatarUrl })
    .eq("id", userId);
  if (error) return { error: "Couldn't save your photo." };

  revalidatePath("/", "layout");
  return { message: "Photo updated." };
}
