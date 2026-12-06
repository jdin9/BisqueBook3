/** Chip options for project steps, shared by forms and pages (safe for the browser). */

export const METHODS = ["dip", "brush", "pour", "spray", "sponge", "trail"] as const;
export const AMOUNT_UNITS = ["coats", "seconds"] as const;
export const WHERE_APPLIED = ["all over", "inside", "outside", "rim", "top half", "bottom half"] as const;
export const TECHNIQUES = ["wax resist", "sgraffito", "mishima", "stencil", "carving", "layered", "splatter"] as const;

export const FIRING_TYPES = [
  { value: "bisque", label: "Bisque" },
  { value: "glaze", label: "Glaze" },
] as const;
export const ATMOSPHERES = ["oxidation", "reduction", "raku", "soda", "wood"] as const;
export const KILN_TYPES = ["electric", "gas", "wood", "other"] as const;
/** Colours a potter can tick for how a piece came out (glaze); clay has no "clear". */
export { COLOURS as RESULT_COLOURS, FINISHES as RESULT_FINISHES } from "@/lib/catalog";
export const CLAY_COLOURS = [
  "white", "cream", "grey", "black", "brown", "tan", "red", "orange", "yellow",
  "green", "teal", "blue", "purple", "pink", "speckled",
] as const;
export const OUTCOMES = [
  "looks great", "ran", "crawled", "pinholed", "crazed", "blistered", "too thin", "too thick",
] as const;

export type StepKind = "start" | "glaze" | "firing" | "note";

/** Photo paths uploaded by the browser: <user id>/<uuid>.jpg in the project-photos bucket. */
export const PHOTO_BUCKET = "project-photos";
export const MAX_PHOTOS_PER_STEP = 6;

export function coneLabel(cone: string) {
  return `Δ${cone}`;
}
