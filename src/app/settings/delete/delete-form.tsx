"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { deleteAccount } from "./actions";

export function DeleteAccountForm({ username }: { username: string }) {
  const [state, action] = useActionState(deleteAccount, {});
  return (
    <form action={action} className="space-y-5" data-delete-form>
      <fieldset className="space-y-3">
        <legend className="mb-2 font-semibold">What should happen to your posts?</legend>
        <label className="flex items-start gap-3 rounded-xl border border-line bg-surface p-4">
          <input type="radio" name="mode" value="everything" required defaultChecked={state.fields?.mode === "everything"} className="mt-1" />
          <span>
            <span className="font-semibold">Delete everything</span>
            <span className="block text-sm text-muted">
              Your projects, photos, recipes, collections (and studios you own, with their kiln records), ratings, saves and follows.
              A recipe someone else used on their piece stays, without your name.
            </span>
          </span>
        </label>
        <label className="flex items-start gap-3 rounded-xl border border-line bg-surface p-4">
          <input type="radio" name="mode" value="keep" defaultChecked={state.fields?.mode === "keep"} className="mt-1" />
          <span>
            <span className="font-semibold">Keep my posts, take my name off</span>
            <span className="block text-sm text-muted">
              Your projects, photos, recipes, ratings and collections stay up so others can still learn from them, shown as &quot;Former
              member&quot;. Your email, birthday, name, bio, profile photo, saves, follows and studio memberships are deleted.
            </span>
          </span>
        </label>
      </fieldset>
      <div>
        <label htmlFor="confirm" className="field-label">Type your username, <span className="font-mono">{username}</span>, to confirm</label>
        <input id="confirm" name="confirm" autoCapitalize="none" autoComplete="off" required defaultValue={state.fields?.confirm} className="field-input max-w-xs" />
      </div>
      <FormMessage error={state.error} />
      <SubmitButton className="btn-primary bg-red-700 hover:bg-red-800" pendingText="Deleting…">Delete my account</SubmitButton>
    </form>
  );
}
