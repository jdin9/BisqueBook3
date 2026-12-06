"use client";

import { useActionState } from "react";
import { saveKiln } from "@/app/studios/kiln-actions";
import type { FormState } from "@/app/auth/actions";
import { FormMessage, SubmitButton } from "@/components/form-bits";

const TYPES = ["electric", "gas", "wood", "raku", "soda", "salt", "other"];
const CONTROLS = [["switches", "Manual switches"], ["sitter", "Kiln sitter"], ["timer", "Backup timer"], ["controller", "Digital controller"], ["other", "Other"]];

type Kiln = { id: string; name: string; kiln_type: string | null; controls: string[]; switches: string[]; elements_replaced_on: string | null; notes: string | null; retired: boolean };

export function KilnForm({ collectionId, kiln }: { collectionId: string; kiln?: Kiln }) {
  const [state, action] = useActionState(saveKiln, {} as FormState);
  const f = state.fields;
  const v = (k: string, fallback: string) => f?.[k] ?? fallback;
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
                className="size-4 accent-[var(--color-brand)]" />
              {l}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="kiln-switches" className="field-label">Switches (optional)</label>
        <input id="kiln-switches" name="switches" maxLength={300} defaultValue={v("switches", kiln?.switches.join(", ") ?? "")} className="field-input" placeholder="Top, Middle, Bottom" />
        <p className="field-hint">For a manual kiln, the switch names, separated by commas. They&apos;re offered when you log a switch change.</p>
      </div>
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
