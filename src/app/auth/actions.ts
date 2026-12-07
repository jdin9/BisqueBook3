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
import { birthdayError } from "@/lib/age";
import { TERMS_VERSION } from "@/lib/legal";
import { PLATFORMS, cleanHandle } from "@/lib/socials";

/** The three consent boxes, as form fields to echo back and as yes/no. */
function consents(formData: FormData) {
  const terms = formData.get("terms") === "1";
  const photos = formData.get("photos_for_ads") === "1";
  const marketing = formData.get("marketing_email") === "1";
  return {
    terms, photos, marketing,
    fields: { terms: terms ? "1" : "", photos_for_ads: photos ? "1" : "", marketing_email: marketing ? "1" : "" },
  };
}
const AGREE = "Please agree to the Terms of Service and Privacy Policy to join.";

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

/** True when the site is open, or the code matches the current invite code. */
async function inviteCodeOk(
  supabase: Awaited<ReturnType<typeof createClient>>,
  code: string,
): Promise<boolean> {
  const { data, error } = await supabase.rpc("invite_code_ok", { candidate: code });
  return !error && data === true;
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
  const inviteCode = text(formData, "invite_code");
  const birthDate = text(formData, "birth_date");
  const c = consents(formData);
  const fields = { email, username, display_name: displayName, invite_code: inviteCode, birth_date: birthDate, ...c.fields };
  // Where to go afterwards, e.g. back to a studio's join page from its QR code.
  const next = safeNextPath(formData.get("next"));

  if (!email) return { error: "Enter your email.", fields };
  if (!c.terms) return { error: AGREE, fields };
  const tooYoung = birthdayError(birthDate);
  if (tooYoung) return { error: tooYoung, fields };
  if (password.length < 8) return { error: "Use a password of at least 8 characters.", fields };
  if (!isValidUsername(username)) return { error: `Username: ${USERNAME_HINT}`, fields };

  const supabase = await createClient();

  if (!(await inviteCodeOk(supabase, inviteCode))) {
    return { error: "That invite code isn't right. Ask the studio for the current one.", fields };
  }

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
      data: {
        username, display_name: displayName || null, birth_date: birthDate,
        terms_version: TERMS_VERSION, photos_for_ads: c.photos, marketing_email: c.marketing,
      },
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });
  if (error) return { error: error.message, fields };

  // With email confirmation on, there is no session until they click the link.
  if (!data.session) {
    return {
      message: `Check ${email} for a link to confirm your account.${next.startsWith("/join/") ? " It brings you back here to join your studio." : ""}`,
    };
  }

  revalidatePath("/", "layout");
  redirect(next);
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

const UNDER_REVIEW =
  "Your profile was reported and is being reviewed, so your photo, display name and bio can't be changed until an admin has looked at it.";

/** Agree to the current Terms and Privacy Policy (the banner for existing members). */
export async function acceptTerms(): Promise<void> {
  const { supabase, userId } = await requireUserId();
  const now = new Date().toISOString();
  const { data } = await supabase.from("member_consents").select("user_id").eq("user_id", userId).maybeSingle();
  if (data) await supabase.from("member_consents").update({ terms_version: TERMS_VERSION, terms_accepted_at: now, updated_at: now }).eq("user_id", userId);
  else await supabase.from("member_consents").insert({ user_id: userId, terms_version: TERMS_VERSION, terms_accepted_at: now });
  revalidatePath("/", "layout");
}

/** Photos in ads and marketing email: yes or no, any time. */
export async function savePermissions(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, userId } = await requireUserId();
  const photos = formData.get("photos_for_ads") === "1";
  const marketing = formData.get("marketing_email") === "1";
  const now = new Date().toISOString();
  const [{ data: profile }, { data: consent }] = await Promise.all([
    supabase.from("profiles").select("photos_for_ads").eq("id", userId).single(),
    supabase.from("member_consents").select("marketing_email").eq("user_id", userId).maybeSingle(),
  ]);
  if (profile && profile.photos_for_ads !== photos) {
    await supabase.from("profiles").update({ photos_for_ads: photos, photos_for_ads_at: now }).eq("id", userId);
  }
  if (!consent) {
    await supabase.from("member_consents").insert({ user_id: userId, marketing_email: marketing, marketing_email_at: now });
  } else if (consent.marketing_email !== marketing) {
    await supabase.from("member_consents").update({ marketing_email: marketing, marketing_email_at: now, updated_at: now }).eq("user_id", userId);
  }
  revalidatePath("/settings");
  return { message: "Saved." };
}

/** Social media handles (adults only), and whether they show on the profile. */
export async function saveSocials(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;
  const { supabase, userId } = await requireUserId();
  const handles: Record<string, string | null> = {};
  const fields: Record<string, string> = {};
  for (const p of PLATFORMS) {
    const h = cleanHandle(text(formData, p.key));
    fields[p.key] = h;
    if (h && !p.pattern.test(h)) {
      return { error: `That ${p.label} handle doesn't look right. Use just the name, like ${p.key === "facebook" ? "4pottery" : "@4pottery"}.`, fields };
    }
    handles[p.key] = h || null;
  }
  const isPublic = formData.get("public") === "1";
  fields.public = isPublic ? "1" : "";
  const empty = Object.values(handles).every((h) => !h);
  const { error } = empty
    ? await supabase.from("member_socials").delete().eq("user_id", userId)
    : await supabase.from("member_socials").upsert({ user_id: userId, ...handles, public: isPublic, updated_at: new Date().toISOString() });
  if (error) return { error: "Couldn't save. Social handles are for members 18 and over.", fields };
  revalidatePath("/settings");
  return { message: "Saved.", fields };
}

/** Birthday (once, if it wasn't given at sign-up) and whether to show 18+ projects. */
export async function saveAgeSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;
  const { supabase, userId } = await requireUserId();
  const showMature = formData.get("show_mature") === "1";
  const { data: current } = await supabase.from("member_ages").select("birth_date").eq("user_id", userId).maybeSingle();
  if (!current) {
    const birthDate = text(formData, "birth_date");
    const problem = birthdayError(birthDate);
    if (problem) return { error: problem };
    const { error } = await supabase.from("member_ages").insert({ user_id: userId, birth_date: birthDate, show_mature: showMature });
    if (error) return { error: "Couldn't save. Please try again." };
  } else {
    const { error } = await supabase.from("member_ages").update({ show_mature: showMature }).eq("user_id", userId);
    if (error) return { error: "Couldn't save. Please try again." };
  }
  revalidatePath("/", "layout");
  return { message: "Saved." };
}

/** First-time setup after a Google/Apple sign-up: choose a username. */
export async function completeWelcome(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured) return NOT_CONFIGURED;

  const username = normalizeUsername(formData.get("username"));
  const displayName = text(formData, "display_name");
  const inviteCode = text(formData, "invite_code");
  const birthDate = text(formData, "birth_date");
  const askAge = formData.get("ask_age") === "1";
  const c = consents(formData);
  const fields = { username, display_name: displayName, invite_code: inviteCode, birth_date: birthDate, ...c.fields };
  if (!isValidUsername(username)) return { error: `Username: ${USERNAME_HINT}`, fields };
  if (!c.terms) return { error: AGREE, fields };
  const tooYoung = askAge ? birthdayError(birthDate) : null;
  if (tooYoung) return { error: tooYoung, fields };

  const { supabase, userId } = await requireUserId();
  if (!(await inviteCodeOk(supabase, inviteCode))) {
    return { error: "That invite code isn't right. Ask the studio for the current one.", fields };
  }
  if (askAge) {
    const { error: ageError } = await supabase.from("member_ages").insert({ user_id: userId, birth_date: birthDate });
    if (ageError && ageError.code !== "23505") return { error: "Couldn't save your birthday. Please try again.", fields };
  }
  const now = new Date().toISOString();
  await supabase.from("member_consents").upsert({
    user_id: userId, terms_version: TERMS_VERSION, terms_accepted_at: now,
    marketing_email: c.marketing, marketing_email_at: c.marketing ? now : null, updated_at: now,
  });
  const { error } = await supabase
    .from("profiles")
    .update({ username, display_name: displayName || null, onboarded: true, photos_for_ads: c.photos, photos_for_ads_at: c.photos ? now : null })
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
    if (error.message.includes("profile_under_review")) return { error: UNDER_REVIEW };
    return { error: "Couldn't save. Please try again." };
  }

  revalidatePath("/", "layout");
  return { message: "Profile saved." };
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
  if (error) return { error: error.message.includes("profile_under_review") ? UNDER_REVIEW : "Couldn't save your photo." };

  revalidatePath("/", "layout");
  return { message: "Photo updated." };
}
