"use client";

import { useActionState, useState } from "react";
import { saveKiln } from "@/app/studios/kiln-actions";
import type { FormState } from "@/app/auth/actions";
import { FormMessage, SubmitButton } from "@/components/form-bits";

const TYPES = ["electric", "gas", "wood", "raku", "soda", "salt", "other"];
const CONTROLS = [["switches", "Manual switches or dials"], ["sitter", "Kiln sitter"], ["timer", "Backup timer"], ["controller", "Digital controller"], ["other", "Other"]];

type Kiln = { id: string; name: string; kiln_type: string | null; controls: string[]; switches: string[]; switch_kind: string | null; dial_settings: string[]; elements_replaced_on: string | null; notes: string | null; retired: boolean };

export function KilnForm({ collectionId, kiln }: { collectionId: string; kiln?: Kiln }) {
  const [state, action] = useActionState(saveKiln, {} as FormState);
  const f = state.fields;
  const v = (k: string, fallback: string) => f?.[k] ?? fallback;
  const [manual, setManual] = useState(f ? (f.controls ?? "").split("|").includes("switches") : (kiln?.controls ?? ["switches"]).includes("switches"));
  const [kind, setKind] = useState(v("switch_kind", kiln?.switch_kind ?? ""));
  const [settings, setSettings] = useState(v("dial_settings", kiln?.dial_settings.join(", ") ?? ""));
  const word = kind === "dial" ? "dial" : "switch";
  return (
    <form action={action} className="space-y-4" aria-label={kiln ? `Edit ${kiln.name}` : "Add a kiln"}>
      <input type="hidden" name="collection_id" value={collectionId} />
      {kiln && <input type="hidden" name="kiln_id" value={kiln.id} />}
      <div>
        <label htmlFor="kiln-name" className="field-label">Name</label>
        <input id="kiln-name" name="name" required maxLength={60} defaultValue={v("name", kiln?.name ?? "")} className="field-input" placeholder="e.g. Big Skutt" />
      </div>
      <div>
        <label htmlFor="kiln-type" className="field-label">Type</label>
        <select id="kiln-type" name="kiln_type" defaultValue={v("kiln_type", kiln?.kiln_type ?? "electric")} className="field-input max-w-xs">
          {TYPES.map((t) => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
        </select>
      </div>
      <fieldset>
        <legend className="field-label">Controlled by <span className="font-normal text-muted">(tick all it has)</span></legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {CONTROLS.map(([k, l]) => (
            <label key={k} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="controls" value={k}
                defaultChecked={f ? (f.controls ?? "").split("|").includes(k) : (kiln?.controls ?? ["switches"]).includes(k)}
                onChange={k === "switches" ? (e) => setManual(e.target.checked) : undefined}
                className="size-4 accent-[var(--color-brand)]" />
              {l}
            </label>
          ))}
        </div>
      </fieldset>
      {manual && (
        <div className="space-y-4 rounded-xl border border-line p-4" data-manual-controls>
          <fieldset>
            <legend className="field-label">Switches or dials?</legend>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {[["on_off", "On/off switches", "Each one is just on or off"], ["dial", "Dials", "Each one has settings, like Low / Medium / High or 1 to 10"]].map(([k, l, hint]) => (
                <label key={k} className="flex items-start gap-2 text-sm">
                  <input type="radio" name="switch_kind" value={k} required checked={kind === k} onChange={() => setKind(k)} className="mt-0.5 size-4 accent-[var(--color-brand)]" />
                  <span><span className="font-semibold">{l}</span><span className="block text-xs text-muted">{hint}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
          {kind && (
            <>
              <div>
                <label htmlFor="kiln-switch-count" className="field-label">How many {word === "dial" ? "dials" : "switches"}?</label>
                <input id="kiln-switch-count" name="switch_count" type="number" inputMode="numeric" min={1} max={8} required
                  defaultValue={v("switch_count", kiln?.switches.length ? String(kiln.switches.length) : "")} className="field-input w-24" />
              </div>
              <div>
                <label htmlFor="kiln-switches" className="field-label">Their names, top to bottom (optional)</label>
                <input id="kiln-switches" name="switches" maxLength={300} defaultValue={v("switches", kiln?.switches.join(", ") ?? "")} className="field-input"
                  placeholder={word === "dial" ? "e.g. Top, Middle, Bottom. Blank: Dial 1, Dial 2…" : "e.g. Top, Middle, Bottom. Blank: Switch 1, Switch 2…"} />
                <p className="field-hint">Separated by commas. They&apos;re offered when you log a {word} change.</p>
              </div>
              {kind === "dial" && (
                <div>
                  <label htmlFor="kiln-dial-settings" className="field-label">The dials&apos; settings, lowest to highest</label>
                  <input id="kiln-dial-settings" name="dial_settings" required maxLength={300} value={settings} onChange={(e) => setSettings(e.target.value)}
                    className="field-input" placeholder="e.g. Low, Medium, High" />
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                    <span className="text-muted">Quick fill:</span>
                    {[["Low, Medium, High", "Low, Medium, High"], ["1 to 10", "1, 2, 3, 4, 5, 6, 7, 8, 9, 10"], ["1 to 6", "1, 2, 3, 4, 5, 6"]].map(([l, val]) => (
                      <button key={l} type="button" onClick={() => setSettings(val)} className="rounded-full border border-line px-3 py-1 font-medium hover:border-brand">{l}</button>
                    ))}
                  </div>
                  <p className="field-hint">Separated by commas. &ldquo;Off&rdquo; is always offered too.</p>
                </div>
              )}
            </>
          )}
        </div>
      )}
      <div>
        <label htmlFor="kiln-elements" className="field-label">Elements last replaced (optional)</label>
        <input id="kiln-elements" name="elements_replaced_on" type="date" defaultValue={v("elements_replaced_on", kiln?.elements_replaced_on ?? "")} className="field-input max-w-xs" />
        <p className="field-hint">Firings are counted from this date, to help tell when they&apos;re wearing out.</p>
      </div>
      <div>
        <label htmlFor="kiln-notes" className="field-label">Notes (optional)</label>
        <textarea id="kiln-notes" name="notes" rows={2} maxLength={1000} defaultValue={v("notes", kiln?.notes ?? "")} className="field-input" />
      </div>
      {kiln && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="retired" defaultChecked={kiln.retired} className="size-4 accent-[var(--color-brand)]" />
          Retired (no longer offered for new loads)
        </label>
      )}
      <FormMessage error={state.error} />
      <SubmitButton className="btn-primary text-sm" pendingText="Saving…">{kiln ? "Save kiln" : "Add kiln"}</SubmitButton>
    </form>
  );
}
