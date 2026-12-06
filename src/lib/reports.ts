export type ReportKind = "project" | "profile" | "recipe" | "collection";
export type ReportReason = "mature" | "harassment" | "spam" | "stolen" | "other";

export const REPORT_KINDS: ReportKind[] = ["project", "profile", "recipe", "collection"];

export const REASONS: { value: ReportReason; label: string; hint: string; kinds?: ReportKind[] }[] = [
  { value: "mature", label: "Not suitable for kids (18+)", hint: "Nudity, adult themes or language. Projects are tagged 18+, not taken down.", kinds: ["project", "profile"] },
  { value: "harassment", label: "Harassment, hate or bullying", hint: "Aimed at someone, or hateful about a group." },
  { value: "spam", label: "Spam or advertising", hint: "Selling, links, or nothing to do with pottery." },
  { value: "stolen", label: "Not theirs", hint: "Someone else's photo or work posted as their own." },
  { value: "other", label: "Something else", hint: "Tell us below." },
];

export const KIND_LABEL: Record<ReportKind, string> = {
  project: "project", profile: "profile", recipe: "recipe", collection: "collection",
};
