"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { CATALOG, CONES, RECIPE_BRAND, shortLabel } from "@/lib/catalog";

export type PickerItem = {
  id: string;
  name: string;
  code: string | null;
  line: string | null;
  kind: string;
  brand: string;
  status?: string;
};

type Brand = { id: string; name: string };

const REF = "id, name, code, line, kind, status, brands(name)";

/**
 * Splits a query into catalog-search words: brand words become brand filters.
 * "pc 20" also matches "pc20" (codes), while still matching "B-Mix 5" as two words.
 */
function parseQuery(q: string, brands: Brand[]) {
  const words = q.toLowerCase().replace(/[%_\\,()."*]/g, " ").split(/\s+/).filter(Boolean);
  const joined: { word: string; parts?: [string, string] }[] = [];
  for (const w of words) {
    const prev = joined.at(-1);
    if (prev && !prev.parts && /^[a-z]{1,4}-?$/.test(prev.word) && /^\d/.test(w)) {
      joined[joined.length - 1] = { word: prev.word.replace(/-$/, "") + w, parts: [prev.word, w] };
    } else joined.push({ word: w });
  }
  const brandIds: string[] = [];
  const terms: typeof joined = [];
  for (const t of joined) {
    const w = t.word;
    const hits = !t.parts && w.length >= 3 ? brands.filter((b) => b.name.toLowerCase().replace(/[^a-z0-9]/g, "").startsWith(w.replace(/[^a-z0-9]/g, ""))) : [];
    if (hits.length && !brandIds.length) brandIds.push(...hits.map((b) => b.id));
    else terms.push(t);
  }
  return { brandIds, terms };
}

function label(i: PickerItem) {
  return shortLabel(i);
}

type Row = Omit<PickerItem, "brand"> & { brands: { name: string } | null };
const toItem = ({ brands: b, ...r }: Row): PickerItem => ({ ...r, brand: b?.name ?? "" });

export function UnverifiedTag() {
  return (
    <span className="ml-1.5 inline-block rounded-full bg-gold/30 px-1.5 py-px align-middle text-[11px] font-medium text-brand-dark"
      title="Added by a member and not yet checked">
      Unverified
    </span>
  );
}

function matches(i: PickerItem, q: string) {
  const hay = `${i.brand} ${i.line ?? ""} ${i.code ?? ""} ${(i.code ?? "").replace(/[^a-z0-9]/gi, "")} ${i.name}`.toLowerCase();
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w) || hay.includes(w.replace(/[^a-z0-9]/g, "")));
}

/**
 * Search-as-you-type picker for a catalog glaze or clay body. Shows the
 * member's shelf (collections) and recently used items first.
 */
export function CatalogPicker({
  type,
  name,
  brands,
  picks,
  initial = null,
  label: fieldLabel,
  allowAdd = true,
  onPick,
  selected,
}: {
  type: "glazes" | "clays";
  name: string;
  brands: Brand[];
  picks: PickerItem[];
  initial?: PickerItem | null;
  label: string;
  /** Show "Can't find it?" (off for admin tools). */
  allowAdd?: boolean;
  /** Instead of choosing one item, hand each picked item to this (e.g. to add a filter). */
  onPick?: (item: PickerItem) => void;
  /** With onPick: ids already picked, shown ticked (picking one again hands it back to untick). */
  selected?: string[];
}) {
  const [chosen, setChosen] = useState<PickerItem | null>(initial);
  const [adding, setAdding] = useState<false | "product" | "recipe">(false);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ query: string; items: PickerItem[] }>({ query: "", items: [] });
  const noun = type === "glazes" ? "glaze" : "clay body";
  const query = q.trim();
  const searching = query.length >= 2;
  const loading = searching && found.query !== query;

  useEffect(() => {
    if (!searching) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const { brandIds, terms } = parseQuery(query, brands);
      let req = createClient()
        .from(type === "glazes" ? "glazes" : "clay_bodies")
        .select(REF)
        .eq("retired", false)
        .order("name")
        .limit(40);
      if (brandIds.length) req = req.in("brand_id", brandIds);
      for (const t of terms) {
        req = t.parts
          ? req.or(`search.ilike.%${t.word}%,and(search.ilike.%${t.parts[0]}%,search.ilike.%${t.parts[1]}%)`)
          : req.ilike("search", `%${t.word}%`);
      }
      const { data } = await req;
      if (cancelled) return;
      setFound({ query, items: ((data ?? []) as unknown as Row[]).map(toItem) });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, searching, type, brands]);

  const pickIds = useMemo(() => new Set(picks.map((p) => p.id)), [picks]);
  const results = useMemo(() => {
    if (!query) return picks.slice(0, 40);
    const mine = picks.filter((p) => matches(p, query));
    const remote = found.query === query ? found.items : [];
    const others = remote.filter((r) => !pickIds.has(r.id));
    return [...mine.slice(0, 20), ...others].slice(0, 40);
  }, [query, picks, found, pickIds]);

  if (chosen) {
    return (
      <div>
        <span className="field-label">{fieldLabel}</span>
        <div className="flex items-center justify-between gap-3 rounded-lg border border-brand bg-brand-soft px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate font-medium">{label(chosen)}{chosen.status === "pending" && <UnverifiedTag />}</p>
            {chosen.line && chosen.brand !== RECIPE_BRAND && <p className="truncate text-xs text-muted">{chosen.line}</p>}
          </div>
          <button type="button" className="shrink-0 text-sm font-semibold text-brand hover:underline"
            onClick={() => { setChosen(null); setQ(""); }}>
            Change
          </button>
        </div>
        <input type="hidden" name={name} value={chosen.id} />
      </div>
    );
  }

  return (
    <div>
      <label htmlFor={`${name}-search`} className="field-label">{fieldLabel}</label>
      <input id={`${name}-search`} type="search" value={q} onChange={(e) => setQ(e.target.value)}
        className="field-input" autoComplete="off"
        placeholder={type === "glazes" ? "Search by name or code, e.g. blue rutile or PC-20" : "Search clay bodies, e.g. B-Mix"} />
      <div className="mt-2 max-h-72 overflow-y-auto rounded-lg border border-line bg-surface">
        {!query && picks.length > 0 && (
          <p className="border-b border-line px-3 py-1.5 text-xs font-medium uppercase tracking-wide text-muted">
            From your collections and recent projects
          </p>
        )}
        {results.map((r) => (
          <button key={r.id} type="button" aria-pressed={selected ? selected.includes(r.id) : undefined} onClick={() => (onPick ? (onPick(r), setQ("")) : setChosen(r))}
            className="flex w-full items-center justify-between gap-3 border-b border-line px-3 py-2 text-left last:border-b-0 hover:bg-brand-soft">
            <span className="min-w-0">
              <span className="block truncate">
                <span className="font-mono text-xs text-muted">{r.code}</span> {r.name}
                {r.status === "pending" && <UnverifiedTag />}
              </span>
              <span className="block truncate text-xs text-muted">{[r.brand, r.line].filter(Boolean).join(" · ")}</span>
            </span>
            {selected?.includes(r.id)
              ? <span className="shrink-0 text-xs font-semibold text-brand">✓ Added</span>
              : pickIds.has(r.id) && <span className="shrink-0 text-xs text-brand">On your shelf</span>}
          </button>
        ))}
        {query.length >= 2 && !loading && results.length === 0 && (
          <p className="px-3 py-3 text-sm text-muted">No {noun} matches &ldquo;{query}&rdquo;. Try fewer words or the code.</p>
        )}
        {!query && picks.length === 0 && (
          <p className="px-3 py-3 text-sm text-muted">
            Start typing to search every {noun} in the catalog. Tip: join your studio&apos;s collection and its {type === "glazes" ? "glazes" : "clays"} show up here first.
          </p>
        )}
        {query.length === 1 && <p className="px-3 py-3 text-sm text-muted">Keep typing…</p>}
        {loading && results.length === 0 && <p className="px-3 py-3 text-sm text-muted">Searching…</p>}
      </div>
      {!allowAdd ? null : adding ? (
        <AddMissing type={type} brands={brands} query={query} initialMode={adding} onCancel={() => setAdding(false)}
          onAdded={(item) => { setAdding(false); setChosen(item); setQ(""); }} />
      ) : (
        <AddChoices type={type} onChoose={setAdding} />
      )}
    </div>
  );
}

const SELECT_CONES = CONES;

/** "Can't find it?": add a missing glaze or clay body, or (for glazes) your own recipe. */
/** The two ways in: a product that isn't in the catalog, or the member's own recipe (or wild clay). */
export function AddChoices({ type, onChoose }: { type: "glazes" | "clays"; onChoose: (mode: "product" | "recipe") => void }) {
  const button = "rounded-full border border-brand px-3 py-1.5 text-sm font-semibold text-brand hover:bg-brand-soft";
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => onChoose("product")} className={button}>
        + Add a missing {type === "glazes" ? "glaze" : "clay body"}
      </button>
      <button type="button" onClick={() => onChoose("recipe")} className={button}
        title={type === "clays" ? "A clay you mix yourself, or wild clay you dug and processed" : "A glaze you mix yourself"}>
        + Add your own {type === "glazes" ? "recipe" : "clay"}
      </button>
    </div>
  );
}

export function AddMissing({
  type,
  brands,
  query,
  initialMode = "product",
  onAdded,
  onCancel,
  submitLabel = { product: "Add and use it", recipe: "Save recipe and use it" },
}: {
  type: "glazes" | "clays";
  brands: Brand[];
  query: string;
  onAdded: (item: PickerItem) => void | Promise<void>;
  onCancel: () => void;
  submitLabel?: { product: string; recipe: string };
  initialMode?: "product" | "recipe";
}) {
  const [mode, setMode] = useState<"product" | "recipe">(initialMode);
  const [brand, setBrand] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState(query);
  const [kind, setKind] = useState<string>(CATALOG[type].defaultKind);
  const [cones, setCones] = useState<string[]>([]);
  const [recipe, setRecipe] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const recipeMode = mode === "recipe";
  const brandNames = brands.filter((b) => b.name !== RECIPE_BRAND);

  async function submit() {
    setError(null);
    setBusy(true);
    const supabase = createClient();
    const table = type === "glazes" ? "glazes" : "clay_bodies";
    let id: string | null = null;
    let existed = false;
    if (recipeMode) {
      const { data, error: e } = await supabase.rpc("save_recipe", {
        p_type: type === "glazes" ? "glaze" : "clay", p_id: null, p_name: name, p_kind: kind, p_cones: cones, p_recipe: recipe,
      });
      if (e) { setError(e.message); setBusy(false); return; }
      id = data as string;
    } else {
      const { data, error: e } = await supabase.rpc("submit_catalog_item", {
        p_type: type === "glazes" ? "glaze" : "clay", p_brand: brand, p_line: null, p_code: code,
        p_name: name, p_kind: kind, p_cones: cones,
      });
      if (e) { setError(e.message); setBusy(false); return; }
      const result = data as { id: string; existed: boolean };
      id = result.id;
      existed = result.existed;
    }
    const { data: row } = await supabase.from(table).select(REF).eq("id", id).maybeSingle();
    setBusy(false);
    if (!row) { setError("Saved, but it couldn't be loaded. Search for it above."); return; }
    if (existed) setNotice("That one was already in the catalog, so we picked it for you.");
    await onAdded(toItem(row as unknown as Row));
  }

  return (
    <div className="mt-3 space-y-4 rounded-xl border border-line bg-background p-4"
      onKeyDown={(e) => {
        // This sits inside the step's form: Enter adds the item instead of saving the step.
        if (e.key === "Enter" && e.target instanceof HTMLInputElement) { e.preventDefault(); void submit(); }
      }}>
      <div className="flex items-start justify-between gap-3">
        <p className="font-display text-lg font-bold">
          {recipeMode ? (type === "glazes" ? "Add your own recipe" : "Add your own clay") : `Add a ${type === "glazes" ? "glaze" : "clay body"}`}
        </p>
        <button type="button" onClick={onCancel} className="text-sm text-muted hover:text-foreground">Cancel</button>
      </div>
      {(
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="What is it?">
          {([["product", type === "glazes" ? "A glaze I bought" : "A clay I bought"], ["recipe", type === "glazes" ? "My own recipe" : "My own or wild clay"]] as const).map(([value, text]) => (
            <button key={value} type="button" role="radio" aria-checked={mode === value} onClick={() => setMode(value)}
              className={`rounded-full border px-3 py-1.5 text-sm ${mode === value ? "border-brand bg-brand text-white" : "border-line bg-surface hover:border-brand"}`}>
              {text}
            </button>
          ))}
        </div>
      )}
      {!recipeMode && (
        <div>
          <label htmlFor={`${type}-new-brand`} className="field-label">Brand</label>
          <input id={`${type}-new-brand`} list={`${type}-brand-list`} value={brand} onChange={(e) => setBrand(e.target.value)}
            className="field-input" autoComplete="off" maxLength={80} placeholder="e.g. Amaco" />
          <datalist id={`${type}-brand-list`}>
            {brandNames.map((b) => <option key={b.id} value={b.name} />)}
          </datalist>
        </div>
      )}
      <div className={recipeMode ? "" : "grid gap-4 sm:grid-cols-[8rem_1fr]"}>
        {!recipeMode && (
          <div>
            <label htmlFor={`${type}-new-code`} className="field-label">Code <span className="font-normal text-muted">(optional)</span></label>
            <input id={`${type}-new-code`} value={code} onChange={(e) => setCode(e.target.value)} className="field-input"
              maxLength={40} placeholder={type === "glazes" ? "PC-20" : "WC-401"} />
          </div>
        )}
        <div>
          <label htmlFor={`${type}-new-name`} className="field-label">{recipeMode ? "Recipe name" : "Name"}</label>
          <input id={`${type}-new-name`} value={name} onChange={(e) => setName(e.target.value)} className="field-input"
            maxLength={120} placeholder={recipeMode ? (type === "glazes" ? "e.g. Studio tenmoku" : "e.g. Mill Creek wild clay") : type === "glazes" ? "Blue Rutile" : "B-Mix 5"} />
        </div>
      </div>
      <div>
        <span className="field-label">Type</span>
        <select value={kind} onChange={(e) => setKind(e.target.value)} className="field-input w-auto" aria-label="Type">
          {CATALOG[type].kinds.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
        </select>
      </div>
      <div>
        <span className="field-label">Cones <span className="font-normal text-muted">(optional)</span></span>
        <div className="flex flex-wrap gap-1.5">
          {SELECT_CONES.map((c) => (
            <button key={c} type="button" aria-pressed={cones.includes(c)}
              onClick={() => setCones((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]))}
              className={`rounded-full border px-2.5 py-1 text-xs ${cones.includes(c) ? "border-brand bg-brand text-white" : "border-line bg-surface hover:border-brand"}`}>
              Δ{c}
            </button>
          ))}
        </div>
      </div>
      {recipeMode && (
        <div>
          <label htmlFor={`${type}-new-recipe`} className="field-label">
            {type === "glazes" ? "Recipe" : "Recipe or how it was made"} <span className="font-normal text-muted">(optional)</span>
          </label>
          <textarea id={`${type}-new-recipe`} value={recipe} onChange={(e) => setRecipe(e.target.value)} rows={5} maxLength={4000}
            className="field-input" placeholder={type === "glazes"
              ? "One ingredient per line, e.g.\nCuster feldspar 25\nSilica 25\nWhiting 20\nEPK 20\nRed iron oxide 10"
              : "e.g. B-Mix 5 with 3% Mason 6600 black stain\nor: dug from Mill Creek, slaked, sieved to 80 mesh, 10% grog"} />
          <p className="field-hint">Anyone can see your recipe. You can edit it later under My recipes.</p>
        </div>
      )}
      {!recipeMode && (
        <p className="text-xs text-muted">
          It can be used straight away. It shows as Unverified until the Mudroom team checks it.
        </p>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="text-sm text-brand-dark">{notice}</p>}
      <button type="button" onClick={submit} disabled={busy} className="btn-primary text-sm">
        {busy ? "Saving…" : recipeMode ? submitLabel.recipe : submitLabel.product}
      </button>
    </div>
  );
}
