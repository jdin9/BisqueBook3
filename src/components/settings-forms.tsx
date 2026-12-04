"use client";

import { useActionState } from "react";
import { updateProfile, updateSetup, type FormState } from "@/app/auth/actions";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import type { Profile } from "@/lib/profile";
import { CONES, USERNAME_HINT } from "@/lib/validation";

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

const ATMOSPHERES = [
  ["oxidation", "Oxidation"],
  ["reduction", "Reduction"],
  ["raku", "Raku"],
  ["soda", "Soda"],
  ["wood", "Wood"],
] as const;

const KILN_TYPES = [
  ["electric", "Electric"],
  ["gas", "Gas"],
  ["wood", "Wood"],
  ["other", "Other"],
] as const;

export function SetupForm({ profile }: { profile: Profile }) {
  const [state, action] = useActionState(updateSetup, initial);

  return (
    <form action={action} className="space-y-4">
      <fieldset>
        <legend className="field-label">Temperature unit</legend>
        <div className="flex gap-2">
          {(["fahrenheit", "celsius"] as const).map((unit) => (
            <label key={unit} className="chip">
              <input type="radio" name="temperature_unit" value={unit} className="peer sr-only"
                defaultChecked={profile.temperature_unit === unit} />
              <span className="chip-body">{unit === "fahrenheit" ? "°F" : "°C"}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="default_cone" className="field-label">Usual cone</label>
          <select id="default_cone" name="default_cone" defaultValue={profile.default_cone ?? ""}
            className="field-input">
            <option value="">Not set</option>
            {CONES.map((cone) => (
              <option key={cone} value={cone}>Cone {cone}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="default_atmosphere" className="field-label">Atmosphere</label>
          <select id="default_atmosphere" name="default_atmosphere"
            defaultValue={profile.default_atmosphere ?? ""} className="field-input">
            <option value="">Not set</option>
            {ATMOSPHERES.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="default_kiln_type" className="field-label">Kiln type</label>
          <select id="default_kiln_type" name="default_kiln_type"
            defaultValue={profile.default_kiln_type ?? ""} className="field-input">
            <option value="">Not set</option>
            {KILN_TYPES.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
      </div>
      <p className="field-hint">Used as your default filters when browsing. Your clay bodies arrive with the glaze catalog.</p>
      <FormMessage error={state.error} message={state.message} />
      <SubmitButton className="btn-primary">Save setup</SubmitButton>
    </form>
  );
}
