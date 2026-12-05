"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/auth/actions";
import { suggestItem } from "@/app/collections/actions";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { CatalogPicker } from "@/components/projects/catalog-picker";

type Brand = { id: string; name: string };

export function SuggestForm({ collectionId, type, brands }: { collectionId: string; type: "glazes" | "clays"; brands: Brand[] }) {
  const [state, action] = useActionState<FormState, FormData>(suggestItem, {});
  const noun = type === "glazes" ? "Glaze" : "Clay body";
  return (
    // The key resets the picker after each suggestion, so the next one starts fresh.
    <form key={state.message ?? "form"} action={action} className="space-y-5">
      <input type="hidden" name="collection_id" value={collectionId} />
      <input type="hidden" name="type" value={type} />
      <CatalogPicker type={type} name="item_id" label={noun} brands={brands} picks={[]} />
      <div>
        <label htmlFor="note" className="field-label">Note for the editors <span className="font-normal text-muted">(optional)</span></label>
        <input id="note" name="note" maxLength={300} defaultValue={state.fields?.note ?? ""} className="field-input"
          placeholder="e.g. The studio got a new jar of it on Tuesday" />
      </div>
      <FormMessage error={state.error} message={state.message} />
      <SubmitButton className="btn-primary" pendingText="Sending…">Suggest it</SubmitButton>
    </form>
  );
}
