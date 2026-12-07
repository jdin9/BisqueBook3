"use client";

import { useActionState } from "react";
import { saveAgeSettings, savePermissions, updateProfile, type FormState } from "@/app/auth/actions";
import type { AgeSettings } from "@/lib/age-server";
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

/** Birthday (once) and the 18+ setting. */
export function AgeForm({ age }: { age: AgeSettings }) {
  const [state, action] = useActionState(saveAgeSettings, initial);
  const birthday = age.birthDate
    ? new Date(`${age.birthDate}T12:00:00`).toLocaleDateString("en-CA", { month: "long", day: "numeric", year: "numeric" })
    : null;
  return (
    <form action={action} className="space-y-4" data-age-form>
      {birthday ? (
        <p className="text-sm">Birthday: <span className="font-medium">{birthday}</span> <span className="text-muted">(private)</span></p>
      ) : (
        <div>
          <label htmlFor="birth_date" className="field-label">Birthday</label>
          <input id="birth_date" name="birth_date" type="date" required autoComplete="bday" className="field-input max-w-xs" />
          <p className="field-hint">Kept private. It&apos;s only used to keep 18+ projects away from under-18s. It can&apos;t be changed once saved.</p>
        </div>
      )}
      {(age.adult || !birthday) && (
        <label className="flex items-start gap-3">
          <input type="checkbox" name="show_mature" value="1" defaultChecked={age.showMature} className="mt-1 size-4" />
          <span>
            <span className="font-medium">Show 18+ projects</span>
            <span className="block text-sm text-muted">Projects their potters or the community tagged as not suitable for kids. Only for members 18 and over.</span>
          </span>
        </label>
      )}
      {birthday && !age.adult && (
        <p className="text-sm text-muted">Projects tagged 18+ aren&apos;t shown to members under 18.</p>
      )}
      <FormMessage error={state.error} message={state.message} />
      {(age.adult || !birthday) && <SubmitButton className="btn-primary">Save</SubmitButton>}
    </form>
  );
}

/** Photos in ads and marketing email. */
export function PermissionsForm({ photos, marketing }: { photos: boolean; marketing: boolean }) {
  const [state, action] = useActionState(savePermissions, initial);
  return (
    <form action={action} className="space-y-4" data-permissions-form>
      <label className="flex items-start gap-3">
        <input type="checkbox" name="photos_for_ads" value="1" defaultChecked={photos} className="mt-1 size-4" />
        <span>
          <span className="font-medium">Let 4 Pottery use my photos as examples in ads for the Mudroom</span>
          <span className="block text-sm text-muted">Your project photos, with your username, only as examples of what people make here. Never sold or edited beyond cropping.</span>
        </span>
      </label>
      <label className="flex items-start gap-3">
        <input type="checkbox" name="marketing_email" value="1" defaultChecked={marketing} className="mt-1 size-4" />
        <span>
          <span className="font-medium">Email me news and offers from 4 Pottery</span>
          <span className="block text-sm text-muted">Account emails (like password resets) are sent either way.</span>
        </span>
      </label>
      <FormMessage error={state.error} message={state.message} />
      <SubmitButton className="btn-primary">Save</SubmitButton>
    </form>
  );
}
