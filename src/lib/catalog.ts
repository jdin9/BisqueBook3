/** Shared catalog vocabulary, used by forms, filters and the bulk importer. */

export type CatalogKind = "glazes" | "clays";

export const CATALOG = {
  glazes: {
    table: "glazes",
    singular: "glaze",
    plural: "glazes",
    title: "Glazes",
    kinds: [
      { value: "glaze", label: "Glaze" },
      { value: "underglaze", label: "Underglaze" },
    ],
    defaultKind: "glaze",
    hasFinishes: true,
    colourLabel: "Colours",
  },
  clays: {
    table: "clay_bodies",
    singular: "clay body",
    plural: "clay bodies",
    title: "Clay bodies",
    kinds: [
      { value: "stoneware", label: "Stoneware" },
      { value: "porcelain", label: "Porcelain" },
      { value: "earthenware", label: "Earthenware" },
      { value: "raku", label: "Raku" },
      { value: "other", label: "Other" },
    ],
    defaultKind: "stoneware",
    hasFinishes: false,
    colourLabel: "Fired colour",
  },
} as const;

export function isCatalogKind(value: unknown): value is CatalogKind {
  return value === "glazes" || value === "clays";
}

export const CONES = ["022", "018", "06", "05", "04", "03", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"];

export const FINISHES = ["gloss", "satin", "matte", "crystalline", "textured", "crawl", "metallic", "translucent"];

export const COLOURS = [
  "clear", "white", "cream", "grey", "black", "brown", "tan", "red", "orange", "yellow",
  "green", "teal", "blue", "purple", "pink", "speckled",
];

/** Fired clay colours, set by admins on each clay body. */
export const CLAY_COLOURS = [
  "white", "cream", "tan", "brown", "red", "orange", "grey", "black", "speckled",
  "yellow", "green", "blue", "purple", "pink",
];

export type CatalogItem = {
  id: string;
  brand_id: string;
  line: string | null;
  name: string;
  code: string | null;
  kind: string;
  cones: string[];
  finishes?: string[];
  colours: string[];
  retired: boolean;
  status: "approved" | "pending" | "rejected";
  brands?: { name: string } | null;
};

/** "Amaco · Potter's Choice · PC-20 Blue Rutile" */
export function itemLabel(item: Pick<CatalogItem, "line" | "name" | "code"> & { brands?: { name: string } | null }) {
  const parts = [item.brands?.name, item.line, [item.code, item.name].filter(Boolean).join(" ")];
  return parts.filter(Boolean).join(" · ");
}

/** Custom recipes are glazes under this brand, with the line "by @username". */
export const RECIPE_BRAND = "Custom recipe";

/** "Amaco PC-20 Blue Rutile", or for a recipe "Tenmoku (recipe by @jordan)". */
export function shortLabel(r: { brand: string; code?: string | null; name: string; line?: string | null }) {
  if (r.brand === RECIPE_BRAND) return `${r.name} (recipe${r.line ? ` ${r.line}` : ""})`;
  return [r.brand, r.code, r.name].filter(Boolean).join(" ");
}

/** Where a catalog item's page is: its recipe page for custom recipes. */
export function catalogHref(type: CatalogKind, item: { id: string; brand: string }) {
  if (item.brand === RECIPE_BRAND) return `/recipes/${item.id}`;
  return `/${type === "glazes" ? "glazes" : "clays"}/${item.id}`;
}
