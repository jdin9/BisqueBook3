export type FeedbackKind = "idea" | "problem" | "question" | "contact" | "other";

export const FEEDBACK_KINDS: { value: FeedbackKind; label: string; hint: string; placeholder: string }[] = [
  { value: "idea", label: "An idea or a setting I'd like", hint: "Something you wish the Mudroom did, or a setting you want.",
    placeholder: "e.g. I'd like to choose Celsius for each studio, or hide work in progress from my profile…" },
  { value: "problem", label: "Something's not working", hint: "A bug, an error, or something that looks wrong.",
    placeholder: "What were you doing, and what happened? (We already know which page and phone or browser you're on.)" },
  { value: "question", label: "A question", hint: "How do I…?", placeholder: "Ask away." },
  { value: "contact", label: "Contact us", hint: "Privacy requests, your account, partnerships, anything else for the 4 Pottery team.",
    placeholder: "How can we help?" },
  { value: "other", label: "Something else", hint: "", placeholder: "" },
];

export const KIND_LABEL = Object.fromEntries(FEEDBACK_KINDS.map((k) => [k.value, k.label])) as Record<FeedbackKind, string>;

export function isFeedbackKind(v: unknown): v is FeedbackKind {
  return FEEDBACK_KINDS.some((k) => k.value === v);
}
