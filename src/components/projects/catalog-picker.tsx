"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type PickerItem = {
  id: string;
  name: string;
  code: string | null;
  line: string | null;
  kind: string;
  brand: string;
};

type Brand = { id: string; name: string };

const REF = "id, name, code, line, kind, brands(name)";

/** Splits a query into catalog-search words: brand words become brand filters; "pc 20" becomes "pc20". */
function parseQuery(q: string, brands: Brand[]) {
  const words = q.toLowerCase().replace(/[%_\\,()]/g, " ").split(/\s+/).filter(Boolean);
  const joined: string[] = [];
  for (const w of words) {
    const prev = joined.at(-1);
    if (prev && /^[a-z]{1,4}-?$/.test(prev) && /^\d/.test(w)) joined[joined.length - 1] = prev.replace(/-$/, "") + w;
    else joined.push(w);
  }
  const brandIds: string[] = [];
  const terms: string[] = [];
  for (const w of joined) {
    const hits = w.length >= 3 ? brands.filter((b) => b.name.toLowerCase().replace(/[^a-z0-9]/g, "").startsWith(w.replace(/[^a-z0-9]/g, ""))) : [];
    if (hits.length && !brandIds.length) brandIds.push(...hits.map((b) => b.id));
    else terms.push(w);
  }
  return { brandIds, terms };
}

function label(i: PickerItem) {
  return [i.brand, i.code, i.name].filter(Boolean).join(" ");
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
}: {
  type: "glazes" | "clays";
  name: string;
  brands: Brand[];
  picks: PickerItem[];
  initial?: PickerItem | null;
  label: string;
}) {
  const [chosen, setChosen] = useState<PickerItem | null>(initial);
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
      for (const t of terms) req = req.ilike("search", `%${t}%`);
      const { data } = await req;
      if (cancelled) return;
      type Row = Omit<PickerItem, "brand"> & { brands: { name: string } | null };
      setFound({ query, items: ((data ?? []) as unknown as Row[]).map(({ brands: b, ...r }) => ({ ...r, brand: b?.name ?? "" })) });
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
            <p className="truncate font-medium">{label(chosen)}</p>
            {chosen.line && <p className="truncate text-xs text-muted">{chosen.line}</p>}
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
          <button key={r.id} type="button" onClick={() => setChosen(r)}
            className="flex w-full items-center justify-between gap-3 border-b border-line px-3 py-2 text-left last:border-b-0 hover:bg-brand-soft">
            <span className="min-w-0">
              <span className="block truncate">
                <span className="font-mono text-xs text-muted">{r.code}</span> {r.name}
              </span>
              <span className="block truncate text-xs text-muted">{[r.brand, r.line].filter(Boolean).join(" · ")}</span>
            </span>
            {pickIds.has(r.id) && <span className="shrink-0 text-xs text-brand">On your shelf</span>}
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
    </div>
  );
}
