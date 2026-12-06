"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/app/auth/actions";
import { isFeedbackKind } from "@/lib/feedback";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Feedback, ideas, problems, questions and "contact us", from members and visitors. */
export async function sendFeedback(_prev: FormState, formData: FormData): Promise<FormState> {
  const kind = formData.get("kind");
  const message = String(formData.get("message") ?? "").trim().slice(0, 4000);
  const email = String(formData.get("email") ?? "").trim().slice(0, 254);
  const fields = { kind: String(kind ?? ""), message, email };
  // A field people can't see: only bots fill it in.
  if (String(formData.get("website") ?? "")) return { message: "Thanks! Your message was sent." };
  if (!isFeedbackKind(kind)) return { error: "Choose what it's about.", fields };
  if (!message) return { error: "Write a message.", fields };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub ?? null;
  if (!userId && !EMAIL.test(email)) return { error: "Leave your email so we can get back to you.", fields };

  const h = await headers();
  // Where they came from: a path passed by the menu, or the browser's referrer on this site.
  let page: string | null = null;
  const raw = String(formData.get("from") ?? "");
  try {
    const from = new URL(raw, `http://${h.get("host")}`);
    if (from.host === h.get("host") && from.pathname !== "/feedback") page = `${from.pathname}${from.search}`.slice(0, 300);
  } catch {}

  const { error } = await supabase.from("feedback").insert({
    user_id: userId, kind, message, email: userId ? null : email, page, user_agent: (h.get("user-agent") ?? "").slice(0, 400) || null,
  });
  if (error) {
    if (error.message.includes("feedback_limit")) return { error: "That's a lot of messages today. Please try again tomorrow.", fields };
    return { error: "Something went wrong and your message wasn't sent. Please try again.", fields };
  }
  revalidatePath("/feedback");
  revalidatePath("/admin", "layout");
  return {
    message: userId
      ? "Thanks! Your message was sent. You'll see our reply below, and we'll let you know with a notification."
      : "Thanks! Your message was sent. We'll reply by email.",
  };
}

/** The member replies in their conversation with the team. */
export async function replyToFeedback(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  const body = String(formData.get("body") ?? "").trim().slice(0, 4000);
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) redirect("/sign-in?next=/feedback");
  if (body) await supabase.from("feedback_messages").insert({ feedback_id: id, author_id: claims.claims.sub, body });
  revalidatePath("/feedback");
  revalidatePath("/admin", "layout");
  redirect(`/feedback#f-${id}`);
}
