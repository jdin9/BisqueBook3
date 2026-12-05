"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CatalogPicker, type PickerItem } from "@/components/projects/catalog-picker";
import { CONES, shortLabel } from "@/lib/catalog";

type Brand = { id: string; name: string };
type Chosen = { id: string; label: string };

/** Catalogue filters. Every change updates the address, and the page shows the matching results. */
export function CatalogueFilters({
  brands,
  picks,
  glazes,
  cone,
  atmosphere,
  mine,
  signedIn,
  myGlazes,
  atmospheres,
}: {
  brands: Brand[];
  picks: PickerItem[];
  glazes: Chosen[];
  cone: string;
  atmosphere: string;
  mine: boolean;
  signedIn: boolean;
  myGlazes: number;
  atmospheres: readonly string[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();
  const [picking, setPicking] = useState(false);

  function go(next: { glazes?: Chosen[]; cone?: string; atmosphere?: string; mine?: boolean }) {
    const g = next.glazes ?? glazes;
    const q = new URLSearchParams();
    for (const x of g) q.append("g", x.id);
    const c = next.cone ?? cone;
    const a = next.atmosphere ?? atmosphere;
    const m = next.mine ?? mine;
    if (c) q.set("cone", c);
    if (a) q.set("atm", a);
    if (m) q.set("mine", "1");
    const s = q.toString();
    start(() => router.push(`${pathname}${s ? `?${s}` : ""}`, { scroll: false }));
  }

  function add(item: PickerItem) {
    setPicking(false);
    if (glazes.some((g) => g.id === item.id) || glazes.length >= 6) return;
    go({ glazes: [...glazes, { id: item.id, label: shortLabel(item) }] });
  }

  const any = glazes.length || cone || atmosphere || mine;

  return (
    <div className={`card space-y-4 transition ${pending ? "opacity-70" : ""}`} aria-busy={pending}>
      <div>
        <span className="field-label">Glazes</span>
        <div className="flex flex-wrap items-center gap-2">
          {glazes.map((g) => (
            <span key={g.id} className="inline-flex items-center gap-1.5 rounded-full bg-brand px-3 py-1 text-sm text-white">
              {g.label}
              <button type="button" aria-label={`Remove ${g.label}`} className="text-white/80 hover:text-white"
                onClick={() => go({ glazes: glazes.filter((x) => x.id !== g.id) })}>×</button>
            </span>
          ))}
          {!picking && glazes.length < 6 && (
            <button type="button" onClick={() => setPicking(true)}
              className="rounded-full border border-dashed border-brand px-3 py-1 text-sm font-semibold text-brand hover:bg-brand-soft">
              + {glazes.length ? "Add another glaze" : "Choose a glaze"}
            </button>
          )}
        </div>
        {glazes.length > 1 && <p className="field-hint">Showing pieces that used all of these, in any order, with or without other glazes.</p>}
        {picking && (
          <div className="mt-3">
            <CatalogPicker type="glazes" name="filter_glaze" label="Find a glaze" brands={brands} picks={picks} allowAdd={false} onPick={add} />
            <button type="button" onClick={() => setPicking(false)} className="mt-2 text-sm text-muted hover:text-foreground">Cancel</button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-end gap-4">
        <div>
          <label htmlFor="cone" className="field-label">Cone</label>
          <select id="cone" value={cone} onChange={(e) => go({ cone: e.target.value })} className="field-input w-auto">
            <option value="">Any cone</option>
            {CONES.map((c) => <option key={c} value={c}>Δ{c}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="atm" className="field-label">Atmosphere</label>
          <select id="atm" value={atmosphere} onChange={(e) => go({ atmosphere: e.target.value })} className="field-input w-auto capitalize">
            <option value="">Any</option>
            {atmospheres.map((a) => <option key={a} value={a}>{a.charAt(0).toUpperCase() + a.slice(1)}</option>)}
          </select>
        </div>
        {signedIn && (
          <label className="flex cursor-pointer items-center gap-2 rounded-full border border-line bg-surface px-3 py-2 text-sm">
            <input type="checkbox" checked={mine} onChange={(e) => go({ mine: e.target.checked })} className="size-4 accent-[var(--color-brand)]" />
            <span>
              <span className="font-semibold">Only glazes I have</span>
              <span className="text-muted"> · {myGlazes} in your collections</span>
            </span>
          </label>
        )}
        {any ? (
          <button type="button" onClick={() => go({ glazes: [], cone: "", atmosphere: "", mine: false })}
            className="pb-2 text-sm text-muted hover:text-foreground">Clear all</button>
        ) : null}
      </div>
    </div>
  );
}
