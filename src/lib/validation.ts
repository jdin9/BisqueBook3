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

/** Cone values offered in pickers, coolest to hottest. */
export const CONES = [
  "022", "019", "018", "017", "016", "015", "014", "013", "012", "011", "010",
  "09", "08", "07", "06", "05", "04", "03", "02", "01",
  "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14",
] as const;
