"use client";

import { useActionState } from "react";
import { updateProfile, type FormState } from "@/app/auth/actions";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import type { Profile } from "@/lib/profile";
import { USERNAME_HINT } from "@/lib/validation";

const initial: FormState = {};

export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action] = useActionState(updateProfile, initial);

  return (
    <form action={action} className="space-y-4">
      <div>
        <label htmlFor="username" className="field-label">Username</label>
        <input id="username" name="username" autoCapitalize="none" required
          pattern="[a-zA-Z0-9_]{3,24}" defaultValue={profile.username} className="field-input" />
        <p className="field-hint">{USERNAME_HINT}</p>
      </div>
      <div>
        <label htmlFor="display_name" className="field-label">Display name</label>
        <input id="display_name" name="display_name" maxLength={60}
          defaultValue={profile.display_name ?? ""} className="field-input" />
      </div>
      <div>
        <label htmlFor="bio" className="field-label">Bio</label>
        <textarea id="bio" name="bio" rows={3} maxLength={500}
          defaultValue={profile.bio ?? ""} className="field-input"
          placeholder="Where you throw, what you love making…" />
      </div>
      <FormMessage error={state.error} message={state.message} />
      <SubmitButton className="btn-primary">Save profile</SubmitButton>
    </form>
  );
}
