/** Social media platforms members can list on their profile. */
export const PLATFORMS = [
  { key: "instagram", label: "Instagram", pattern: /^[A-Za-z0-9._]{1,30}$/, url: (h: string) => `https://www.instagram.com/${h}` },
  { key: "tiktok", label: "TikTok", pattern: /^[A-Za-z0-9._]{2,24}$/, url: (h: string) => `https://www.tiktok.com/@${h}` },
  { key: "facebook", label: "Facebook", pattern: /^[A-Za-z0-9.]{1,50}$/, url: (h: string) => `https://www.facebook.com/${h}` },
  { key: "threads", label: "Threads", pattern: /^[A-Za-z0-9._]{1,30}$/, url: (h: string) => `https://www.threads.com/@${h}` },
  { key: "youtube", label: "YouTube", pattern: /^[A-Za-z0-9._-]{3,30}$/, url: (h: string) => `https://www.youtube.com/@${h}` },
] as const;

export type PlatformKey = (typeof PLATFORMS)[number]["key"];
export type Socials = Record<PlatformKey, string | null> & { public: boolean };

/**
 * Turns what people type or paste into a bare handle: "@name", "name",
 * "instagram.com/name/" and "https://www.tiktok.com/@name?lang=en" all give "name".
 */
export function cleanHandle(raw: string): string {
  let h = raw.trim();
  if (/^(https?:\/\/)?([a-z0-9-]+\.)*(instagram|tiktok|facebook|fb|threads|youtube)\.(com|net)\//i.test(h)) {
    h = h.replace(/^(https?:\/\/)?[^/]+\//i, "").split(/[/?#]/)[0];
  }
  return h.replace(/^@+/, "").trim();
}

export function hasAnySocials(s: Socials | null): s is Socials {
  return !!s && PLATFORMS.some((p) => s[p.key]);
}
