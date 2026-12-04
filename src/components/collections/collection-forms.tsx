"use client";

import { useActionState } from "react";
import { addEditor, createCollection, updateCollection } from "@/app/collections/actions";
import type { FormState } from "@/app/auth/actions";
import { FormMessage, SubmitButton } from "@/components/form-bits";

const initial: FormState = {};

export function CollectionForm({
  collection,
}: {
  collection?: { id: string; name: string; description: string | null };
}) {
  const [state, action] = useActionState(collection ? updateCollection : createCollection, initial);
  return (
    <form action={action} className="space-y-4">
      {collection && <input type="hidden" name="collection_id" value={collection.id} />}
      <div>
        <label htmlFor="name" className="field-label">Name</label>
        <input id="name" name="name" required maxLength={80} autoFocus={!collection}
          defaultValue={state.fields?.name ?? collection?.name} className="field-input"
          placeholder="e.g. 4 Pottery studio shelf" />
      </div>
      <div>
        <label htmlFor="description" className="field-label">
          Description <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea id="description" name="description" rows={3} maxLength={500}
          defaultValue={state.fields?.description ?? collection?.description ?? ""} className="field-input"
          placeholder="Who it's for, where the glazes live, how they're fired…" />
      </div>
      <FormMessage error={state.error} message={state.message} />
      <SubmitButton className="btn-primary">{collection ? "Save" : "Create collection"}</SubmitButton>
    </form>
  );
}

export function AddEditorForm({ collectionId }: { collectionId: string }) {
  const [state, action] = useActionState(addEditor, initial);
  return (
    <form key={JSON.stringify(state)} action={action} className="space-y-3">
      <input type="hidden" name="collection_id" value={collectionId} />
      <div className="flex gap-2">
        <input name="username" required autoCapitalize="none" placeholder="Their username" aria-label="Username"
          defaultValue={state.fields?.username} className="field-input max-w-xs" />
        <SubmitButton className="btn-secondary text-sm">Add editor</SubmitButton>
      </div>
      <FormMessage error={state.error} message={state.message} />
    </form>
  );
}
