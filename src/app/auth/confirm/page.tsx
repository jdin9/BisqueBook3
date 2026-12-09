import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SubmitButton } from "@/components/form-bits";
import { isLinkType, safeNextPath } from "@/lib/validation";
import { confirmEmailLink } from "./actions";

export const metadata: Metadata = { title: "Continue", robots: { index: false } };

/**
 * Where links in the Mudroom's emails land. `next` may be a path, or the full
 * address the email was sent with (…/auth/callback?next=/join/CODE).
 */
function nextPath(raw: string | string[] | undefined): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return "/";
  if (value.startsWith("/")) return safeNextPath(value);
  try {
    const url = new URL(value);
    return safeNextPath(url.searchParams.get("next") ?? (url.pathname.startsWith("/auth/") ? "/" : url.pathname));
  } catch {
    return "/";
  }
}

const COPY: Record<string, { title: string; body: string; button: string }> = {
  recovery: { title: "Reset your password", body: "Tap below to choose a new password.", button: "Choose a new password" },
  email_change: { title: "Confirm your new email", body: "Tap below to finish changing your email address.", button: "Confirm my new email" },
};
const CONFIRM = { title: "Confirm your email", body: "Tap below to confirm your email and get started.", button: "Confirm my email" };

export default async function ConfirmLink({ searchParams }: PageProps<"/auth/confirm">) {
  const sp = await searchParams;
  const tokenHash = typeof sp.token_hash === "string" ? sp.token_hash : "";
  const type = sp.type;
  if (!tokenHash || !isLinkType(type)) redirect("/sign-in?error=link");
  const next = type === "recovery" ? "/reset-password" : nextPath(sp.next);
  const copy = COPY[type] ?? CONFIRM;

  return (
    <div className="mx-auto max-w-md">
      <form action={confirmEmailLink} className="card space-y-4 text-center" data-email-link={type}>
        <h1 className="font-display text-2xl font-bold">{copy.title}</h1>
        <p className="text-muted">{copy.body}</p>
        <input type="hidden" name="token_hash" value={tokenHash} />
        <input type="hidden" name="type" value={type} />
        <input type="hidden" name="next" value={next} />
        <SubmitButton className="btn-primary" pendingText="One moment…">{copy.button}</SubmitButton>
      </form>
    </div>
  );
}
