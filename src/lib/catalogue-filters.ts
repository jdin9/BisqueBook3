// The catalogue's filters: what each one is, how it reads from and writes to
// the address (?cones=5&cones=6), and what the database function receives.
// Shared by the page (server) and the filter bar (client).

import { CLAY_COLOURS, CONES } from "@/lib/catalog";
import {
  ATMOSPHERES, KILN_TYPES, METHODS, OUTCOMES, RESULT_COLOURS, RESULT_FINISHES, TECHNIQUES,
} from "@/lib/project-options";

const CLAY_KINDS = ["stoneware", "porcelain", "earthenware", "raku", "other"] as const;
const GLAZE_KINDS = ["glaze", "underglaze"] as const;

/** Filters holding a list of values. */
export type ListKey =
  | "glazes" | "colours" | "finishes" | "brands" | "glaze_kinds"
  | "clays" | "clay_colours" | "clay_kinds"
  | "cones" | "atmospheres" | "kilns"
  | "collections"
  | "outcomes" | "hide" | "methods" | "techniques"
  | "potters";

/** A filter's key in the menu: the list filters, plus the yes/no one. */
export type FilterKey = ListKey | "recipes";

export type Filters = Partial<Record<ListKey, string[]>> & {
  glaze_mode?: "any";
  /** Only pieces with no glazes but these (a glaze "on its own"). Used by glaze pages. */
  exact?: boolean;
  recipes?: boolean;
  mine?: boolean;
};

type Kind = "options" | "glazes" | "clays" | "brands" | "collections" | "potters" | "toggle";

export type FilterDef = {
  key: FilterKey;
  label: string;
  group: string;
  kind: Kind;
  options?: readonly string[];
  /** How an option reads (e.g. "Δ6"). */
  format?: (v: string) => string;
  hint?: string;
  membersOnly?: boolean;
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const FILTERS: FilterDef[] = [
  { key: "glazes", label: "Glaze", group: "Glaze", kind: "glazes" },
  { key: "colours", label: "Glaze colour", group: "Glaze", kind: "options", options: RESULT_COLOURS,
    hint: "The colours potters say the piece came out." },
  { key: "finishes", label: "Finish", group: "Glaze", kind: "options", options: RESULT_FINISHES,
    hint: "As potters describe the fired piece." },
  { key: "brands", label: "Brand", group: "Glaze", kind: "brands" },
  { key: "glaze_kinds", label: "Glaze or underglaze", group: "Glaze", kind: "options", options: GLAZE_KINDS },
  { key: "recipes", label: "Custom recipes", group: "Glaze", kind: "toggle",
    hint: "Pieces with at least one glaze a potter mixed themselves." },
  { key: "clays", label: "Clay body", group: "Clay", kind: "clays" },
  { key: "clay_colours", label: "Clay colour", group: "Clay", kind: "options", options: CLAY_COLOURS,
    hint: "Pieces on any clay body of this colour, whatever the brand." },
  { key: "clay_kinds", label: "Clay type", group: "Clay", kind: "options", options: CLAY_KINDS },
  { key: "cones", label: "Cone", group: "Firing", kind: "options", options: CONES, format: (c) => `Δ${c}` },
  { key: "atmospheres", label: "Atmosphere", group: "Firing", kind: "options", options: ATMOSPHERES },
  { key: "kilns", label: "Kiln", group: "Firing", kind: "options", options: KILN_TYPES },
  { key: "collections", label: "Collection", group: "Collection", kind: "collections", membersOnly: true,
    hint: "Only pieces made entirely with glazes on these shelves." },
  { key: "outcomes", label: "Outcome", group: "How it turned out", kind: "options", options: OUTCOMES },
  { key: "hide", label: "Hide outcome", group: "How it turned out", kind: "options", options: OUTCOMES,
    hint: "Leave out pieces tagged with any of these." },
  { key: "methods", label: "Application", group: "How it turned out", kind: "options", options: METHODS },
  { key: "techniques", label: "Technique", group: "How it turned out", kind: "options", options: TECHNIQUES },
  { key: "potters", label: "Potter", group: "Potter", kind: "potters" },
];

export const FILTER_GROUPS = [...new Set(FILTERS.map((f) => f.group))];

export function filterDef(key: FilterKey) {
  return FILTERS.find((f) => f.key === key)!;
}

export function optionLabel(def: FilterDef, v: string) {
  return def.format ? def.format(v) : cap(v);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ID_KINDS: Kind[] = ["glazes", "clays", "brands", "collections", "potters"];
const MAX_VALUES = 12;

type Params = Record<string, string | string[] | undefined>;

/**
 * Reads filters from the address, keeping only values that make sense.
 * Anyone can follow a link to a collection's results; only members get
 * "all collections I've joined".
 */
export function parseFilters(sp: Params, signedIn: boolean): Filters {
  const list = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);
  const f: Filters = {};
  for (const def of FILTERS) {
    if (def.kind === "toggle") continue;
    const key = def.key as ListKey;
    const ok = (v: string) => (ID_KINDS.includes(def.kind) ? UUID.test(v) : def.options!.includes(v));
    const values = [...new Set(list(sp[key]))].filter(ok).slice(0, MAX_VALUES);
    if (values.length) f[key] = values;
  }
  if (sp.glaze_mode === "any" && (f.glazes?.length ?? 0) > 1) f.glaze_mode = "any";
  if (sp.recipes === "1") f.recipes = true;
  if (signedIn && sp.mine === "1") f.mine = true;
  return f;
}

/** The address for a set of filters (without "?"). */
export function filterQuery(f: Filters, extra: Record<string, string> = {}) {
  const q = new URLSearchParams();
  for (const def of FILTERS) {
    if (def.kind === "toggle") continue;
    for (const v of f[def.key as ListKey] ?? []) q.append(def.key, v);
  }
  if (f.glaze_mode === "any" && (f.glazes?.length ?? 0) > 1) q.set("glaze_mode", "any");
  if (f.recipes) q.set("recipes", "1");
  if (f.mine) q.set("mine", "1");
  for (const [k, v] of Object.entries(extra)) q.set(k, v);
  return q.toString();
}

/** Whether a filter is in use. "Collection" counts "all my collections" too. */
export function isActive(f: Filters, key: FilterKey) {
  if (key === "recipes") return !!f.recipes;
  if (key === "collections") return !!f.mine || !!f.collections?.length;
  return !!f[key]?.length;
}

export function anyActive(f: Filters) {
  return FILTERS.some((d) => isActive(f, d.key));
}
