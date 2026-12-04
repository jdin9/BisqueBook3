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
