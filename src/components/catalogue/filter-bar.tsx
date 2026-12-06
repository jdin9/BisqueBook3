"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CatalogPicker, type PickerItem } from "@/components/projects/catalog-picker";
import { shortLabel } from "@/lib/catalog";
import { createClient } from "@/lib/supabase/client";
import {
  FILTER_GROUPS, FILTERS, anyActive, filterDef, filterQuery, isActive, optionLabel,
  type FilterDef, type FilterKey, type Filters, type ListKey,
} from "@/lib/catalogue-filters";

type Brand = { id: string; name: string };
type Named = { id: string; name: string };

type Props = {
  filters: Filters;
  /** Names for the ids in use (glazes, clays, brands, collections, potters). */
  labels: Record<string, string>;
  brands: Brand[];
  glazePicks: PickerItem[];
  clayPicks: PickerItem[];
  collections: Named[];
  signedIn: boolean;
  myGlazes: number;
};

/**
 * The catalogue's filters, like a shop's: "+ Add filter", pick what to filter
 * by, choose values. Each filter in use is a chip to change or remove.
 */
export function FilterBar(props: Props) {
  const { filters, labels, signedIn } = props;
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();
  const [menu, setMenu] = useState(false);
  const [editing, setEditing] = useState<FilterKey | null>(null);

  function go(next: Filters) {
    setEditing(null);
    setMenu(false);
    const q = filterQuery(next);
    start(() => router.push(`${pathname}${q ? `?${q}` : ""}`, { scroll: false }));
  }

  function remove(key: FilterKey) {
    const next = { ...filters };
    if (key === "recipes") delete next.recipes;
    else delete next[key];
    if (key === "collections") delete next.mine;
    if (key === "glazes") delete next.glaze_mode;
    go(next);
  }

  function choose(def: FilterDef) {
    setMenu(false);
    if (def.kind === "toggle") return go({ ...filters, recipes: true });
    setEditing(def.key);
  }

  const active = FILTERS.filter((d) => isActive(filters, d.key));
  const available = FILTERS.filter((d) => !d.membersOnly || signedIn);

  return (
    <div className={`card space-y-3 transition ${pending ? "opacity-70" : ""}`} aria-busy={pending}>
      <div className="flex flex-wrap items-center gap-2">
        {active.map((d) => (
          <span key={d.key} className="inline-flex max-w-full items-center rounded-full bg-brand text-sm text-white">
            <button type="button" onClick={() => { setMenu(false); setEditing(d.kind === "toggle" ? null : d.key); }}
              className="min-w-0 truncate py-1 pl-3 text-left" title="Change">
              <span className="font-semibold">{d.label}</span>
              {d.kind !== "toggle" && <>: {summary(d, filters, labels)}</>}
            </button>
            <button type="button" aria-label={`Remove ${d.label} filter`} onClick={() => remove(d.key)}
              className="px-2.5 py-1 text-white/80 hover:text-white">×</button>
          </span>
        ))}
        <button type="button" onClick={() => { setEditing(null); setMenu((m) => !m); }} aria-expanded={menu}
          className="rounded-full border border-dashed border-brand px-3 py-1 text-sm font-semibold text-brand hover:bg-brand-soft">
          + Add filter
        </button>
        {anyActive(filters) && (
          <button type="button" onClick={() => go({})} className="ml-auto text-sm text-muted hover:text-foreground">Clear all</button>
        )}
      </div>

      {menu && (
        <div className="grid gap-4 border-t border-line pt-3 sm:grid-cols-2 lg:grid-cols-3" role="menu" aria-label="Filter by">
          {FILTER_GROUPS.map((g) => {
            const defs = available.filter((d) => d.group === g);
            if (!defs.length) return null;
            return (
              <div key={g}>
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted">{g}</p>
                <div className="flex flex-wrap gap-1.5">
                  {defs.map((d) => (
                    <button key={d.key} type="button" role="menuitem" onClick={() => choose(d)}
                      className={`rounded-full border px-3 py-1 text-sm transition ${isActive(filters, d.key) ? "border-brand bg-brand-soft text-brand-dark" : "border-line hover:border-brand"}`}>
                      {isActive(filters, d.key) && "✓ "}{d.label}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
          {!signedIn && (
            <p className="text-sm text-muted sm:col-span-2 lg:col-span-3">
              <Link href="/sign-up" className="font-semibold text-brand underline">Join</Link> to filter by your studio&apos;s collections.
            </p>
          )}
        </div>
      )}

      {editing && (
        <Editor key={editing} def={filterDef(editing)} {...props} onApply={go} onCancel={() => setEditing(null)} />
      )}
    </div>
  );
}

function summary(d: FilterDef, f: Filters, labels: Record<string, string>) {
  if (d.key === "collections" && f.mine) return "all I've joined";
  const values = (f[d.key as ListKey] ?? []).map((v) => (d.options ? optionLabel(d, v) : labels[v] ?? "…"));
  const shown = values.slice(0, 2).join(d.key === "glazes" ? (f.glaze_mode === "any" ? " or " : " + ") : ", ");
  return values.length > 2 ? `${shown} +${values.length - 2}` : shown;
}

// ---------------------------------------------------------------------------
// Choosing a filter's values
// ---------------------------------------------------------------------------

function Editor({
  def,
  filters,
  labels,
  brands,
  glazePicks,
  clayPicks,
  collections,
  myGlazes,
  onApply,
  onCancel,
}: Props & { def: FilterDef; onApply: (f: Filters) => void; onCancel: () => void }) {
  const key = def.key as ListKey;
  const [draft, setDraft] = useState<string[]>(filters[key] ?? []);
  const [names, setNames] = useState<Record<string, string>>(labels);
  const [mode, setMode] = useState<"all" | "any">(filters.glaze_mode ?? "all");
  const [mine, setMine] = useState(!!filters.mine);

  const toggle = (v: string, label?: string) => {
    if (label) setNames((n) => ({ ...n, [v]: label }));
    setDraft((d) => (d.includes(v) ? d.filter((x) => x !== v) : d.length >= 12 ? d : [...d, v]));
  };

  function apply() {
    const next: Filters = { ...filters };
    if (draft.length) next[key] = draft;
    else delete next[key];
    if (key === "glazes") {
      if (mode === "any" && draft.length > 1) next.glaze_mode = "any";
      else delete next.glaze_mode;
    }
    if (key === "collections") {
      if (mine) {
        next.mine = true;
        delete next.collections;
      } else delete next.mine;
    }
    onApply(next);
  }

  return (
    <div className="space-y-3 border-t border-line pt-3">
      <div>
        <p className="font-display text-lg font-bold">{def.label}</p>
        {def.hint && <p className="text-sm text-muted">{def.hint}</p>}
      </div>

      {def.kind === "options" && (
        <div className="flex flex-wrap gap-2">
          {def.options!.map((o) => (
            <label key={o} className="chip">
              <input type="checkbox" className="peer sr-only" checked={draft.includes(o)} onChange={() => toggle(o)} />
              <span className="chip-body">{optionLabel(def, o)}</span>
            </label>
          ))}
        </div>
      )}

      {(def.kind === "glazes" || def.kind === "clays") && (
        <div className="space-y-3">
          <Picked ids={draft} names={names} onRemove={(id) => toggle(id)} empty={def.kind === "glazes" ? "No glazes chosen yet." : "No clay bodies chosen yet."} />
          {def.kind === "glazes" && draft.length > 1 && (
            <fieldset className="flex flex-wrap gap-2" aria-label="Match">
              {([["all", "All of these, on the same piece"], ["any", "Any of these"]] as const).map(([v, l]) => (
                <label key={v} className="chip">
                  <input type="radio" name="glaze_mode" className="peer sr-only" checked={mode === v} onChange={() => setMode(v)} />
                  <span className="chip-body">{l}</span>
                </label>
              ))}
            </fieldset>
          )}
          <CatalogPicker type={def.kind} name={`filter_${def.kind}`} label={def.kind === "glazes" ? "Find glazes" : "Find clay bodies"}
            brands={brands} picks={def.kind === "glazes" ? glazePicks : clayPicks} allowAdd={false} selected={draft}
            onPick={(item) => toggle(item.id, shortLabel(item))} />
        </div>
      )}

      {def.kind === "brands" && <BrandList brands={brands} draft={draft} toggle={toggle} />}

      {def.kind === "collections" && (
        collections.length === 0 ? (
          <p className="text-sm text-muted">
            You haven&apos;t joined a collection yet. <Link href="/collections" className="font-semibold text-brand underline">Find your studio&apos;s</Link>.
          </p>
        ) : (
          <div className="space-y-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" className="size-4 accent-[var(--color-brand)]" checked={mine} onChange={(e) => setMine(e.target.checked)} />
              <span><span className="font-semibold">All collections I&apos;ve joined</span> <span className="text-muted">· {myGlazes} glazes</span></span>
            </label>
            {!mine && (
              <div className="flex flex-wrap gap-2">
                {collections.map((c) => (
                  <label key={c.id} className="chip">
                    <input type="checkbox" className="peer sr-only" checked={draft.includes(c.id)} onChange={() => toggle(c.id, c.name)} />
                    <span className="chip-body">{c.name}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        )
      )}

      {def.kind === "potters" && (
        <div className="space-y-3">
          <Picked ids={draft} names={names} onRemove={(id) => toggle(id)} empty="No potters chosen yet." />
          <PotterSearch chosen={draft} onPick={(id, label) => toggle(id, label)} />
        </div>
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        <button type="button" onClick={apply} className="btn-primary px-4 py-2 text-sm">Show results</button>
        <button type="button" onClick={onCancel} className="btn-secondary px-4 py-2 text-sm">Cancel</button>
      </div>
    </div>
  );
}

function Picked({ ids, names, onRemove, empty }: { ids: string[]; names: Record<string, string>; onRemove: (id: string) => void; empty: string }) {
  if (!ids.length) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {ids.map((id) => (
        <span key={id} className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-sm text-brand-dark">
          {names[id] ?? "…"}
          <button type="button" aria-label={`Remove ${names[id] ?? "this"}`} onClick={() => onRemove(id)} className="text-brand hover:text-brand-dark">×</button>
        </span>
      ))}
    </div>
  );
}

function BrandList({ brands, draft, toggle }: { brands: Brand[]; draft: string[]; toggle: (id: string, label?: string) => void }) {
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const all = brands.filter((b) => b.name !== "Custom recipe");
    const hits = words.length ? all.filter((b) => words.every((w) => b.name.toLowerCase().includes(w))) : all;
    return [...hits.filter((b) => draft.includes(b.id)), ...hits.filter((b) => !draft.includes(b.id))].slice(0, 40);
  }, [brands, q, draft]);
  return (
    <div className="space-y-2">
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} className="field-input" placeholder="Search brands" aria-label="Search brands" />
      <div className="flex max-h-60 flex-wrap gap-2 overflow-y-auto">
        {shown.map((b) => (
          <label key={b.id} className="chip">
            <input type="checkbox" className="peer sr-only" checked={draft.includes(b.id)} onChange={() => toggle(b.id, b.name)} />
            <span className="chip-body">{b.name}</span>
          </label>
        ))}
        {shown.length === 0 && <p className="text-sm text-muted">No brand matches &ldquo;{q}&rdquo;.</p>}
      </div>
    </div>
  );
}

type PotterRow = { id: string; username: string; display_name: string | null };

function PotterSearch({ chosen, onPick }: { chosen: string[]; onPick: (id: string, label: string) => void }) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ query: string; rows: PotterRow[] }>({ query: "", rows: [] });
  const query = q.trim().replace(/[%_\\,()."*]/g, "");

  useEffect(() => {
    if (query.length < 2) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      const { data } = await createClient()
        .from("profiles")
        .select("id, username, display_name")
        .eq("onboarded", true)
        .or(`username.ilike.%${query}%,display_name.ilike.%${query}%`)
        .limit(8);
      if (!cancelled) setFound({ query, rows: (data ?? []) as PotterRow[] });
    }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [query]);

  const rows = found.query === query ? found.rows : [];
  return (
    <div>
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} className="field-input"
        placeholder="Search by name or @username" aria-label="Search potters" />
      {query.length >= 2 && (
        <div className="mt-2 overflow-hidden rounded-lg border border-line bg-surface">
          {rows.map((p) => {
            const label = p.display_name ?? `@${p.username}`;
            return (
              <button key={p.id} type="button" onClick={() => onPick(p.id, label)} aria-pressed={chosen.includes(p.id)}
                className="flex w-full items-center justify-between gap-3 border-b border-line px-3 py-2 text-left text-sm last:border-b-0 hover:bg-brand-soft">
                <span className="truncate">{label} <span className="text-muted">@{p.username}</span></span>
                {chosen.includes(p.id) && <span className="text-xs font-semibold text-brand">✓ Added</span>}
              </button>
            );
          })}
          {found.query === query && rows.length === 0 && <p className="px-3 py-2 text-sm text-muted">No potters match.</p>}
        </div>
      )}
    </div>
  );
}
