export const USERNAME_PATTERN = /^[a-z0-9_]{3,24}$/;

export const USERNAME_HINT = "3–24 characters: lowercase letters, numbers and underscores.";

export function normalizeUsername(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

export function isValidUsername(username: string): boolean {
  return USERNAME_PATTERN.test(username);
}

/**
 * Only allow redirects to paths on this site ("/settings"), never to another
 * origin ("//evil.example" or "https://…").
 */
export function safeNextPath(value: unknown, fallback = "/"): string {
  const next = typeof value === "string" ? value : "";
  if (next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")) {
    return next;
  }
  return fallback;
}

/** The studio code in a "next" path like /join/ABCD2345, if there is one. */
export function studioCodeFromNext(next: string): string | null {
  const m = /^\/join\/([A-Z0-9]{8})$/.exec(next);
  return m ? m[1] : null;
}

const LINK_TYPES = ["recovery", "email", "signup", "invite", "magiclink", "email_change"] as const;

/** The kinds of one-time link in the Mudroom's emails. */
export function isLinkType(t: unknown): t is (typeof LINK_TYPES)[number] {
  return typeof t === "string" && (LINK_TYPES as readonly string[]).includes(t);
}
