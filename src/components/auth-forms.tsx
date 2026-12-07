"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  completeWelcome,
  requestPasswordReset,
  signIn,
  signUp,
  updatePassword,
  type FormState,
} from "@/app/auth/actions";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { USERNAME_HINT, studioCodeFromNext } from "@/lib/validation";

const initial: FormState = {};

function BirthdayField({ defaultValue }: { defaultValue?: string }) {
  return (
    <div>
      <label htmlFor="birth_date" className="field-label">Birthday</label>
      <input id="birth_date" name="birth_date" type="date" required autoComplete="bday" max={new Date().toISOString().slice(0, 10)}
        defaultValue={defaultValue} className="field-input" />
      <p className="field-hint">You need to be 13 or older. Kept private: it&apos;s only used to keep 18+ projects away from under-18s.</p>
    </div>
  );
}

/** Agreeing to the terms (required), and two optional yeses: photos in ads, marketing email. */
function ConsentFields({ fields }: { fields?: Record<string, string> }) {
  return (
    <fieldset className="space-y-3 rounded-xl border border-line p-4 text-sm" data-consents>
      <label className="flex items-start gap-2.5">
        <input type="checkbox" name="terms" value="1" required defaultChecked={fields?.terms === "1"} className="mt-0.5 size-4 shrink-0" />
        <span>
          I agree to the <Link href="/terms" target="_blank" className="text-brand underline">Terms of Service</Link> and{" "}
          <Link href="/privacy" target="_blank" className="text-brand underline">Privacy Policy</Link>, and I&apos;ll follow the{" "}
          <Link href="/guidelines" target="_blank" className="text-brand underline">community guidelines</Link>. If I&apos;m under 18, a
          parent or guardian said it&apos;s OK.
        </span>
      </label>
      <label className="flex items-start gap-2.5">
        <input type="checkbox" name="photos_for_ads" value="1" defaultChecked={fields?.photos_for_ads === "1"} className="mt-0.5 size-4 shrink-0" />
        <span>
          <span className="font-medium">Let 4 Pottery use my photos as examples in ads for the Mudroom</span>{" "}
          <span className="text-muted">(optional, change it any time in Settings)</span>
        </span>
      </label>
      <label className="flex items-start gap-2.5">
        <input type="checkbox" name="marketing_email" value="1" defaultChecked={fields?.marketing_email === "1"} className="mt-0.5 size-4 shrink-0" />
        <span>
          <span className="font-medium">Email me news and offers from 4 Pottery</span>{" "}
          <span className="text-muted">(optional, unsubscribe any time)</span>
        </span>
      </label>
    </fieldset>
  );
}

function InviteField({ defaultValue, studioCode }: { defaultValue?: string; studioCode?: string | null }) {
  return (
    <div>
      <label htmlFor="invite_code" className="field-label">Invite code</label>
      <input id="invite_code" name="invite_code" autoCapitalize="none" autoComplete="off" required
        defaultValue={defaultValue ?? studioCode ?? undefined} className="field-input" />
      <p className="field-hint">
        {studioCode
          ? "Filled in with your studio's code."
          : "The Mudroom is invite-only while we test it. Your studio's 8-letter code works here too."}
      </p>
    </div>
  );
}

export function SignUpForm({ inviteRequired = false, next = "/" }: { inviteRequired?: boolean; next?: string }) {
  const [state, action] = useActionState(signUp, initial);

  if (state.message) {
    return <FormMessage message={state.message} />;
  }

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      {inviteRequired && <InviteField defaultValue={state.fields?.invite_code} studioCode={studioCodeFromNext(next)} />}
      <div>
        <label htmlFor="email" className="field-label">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required
          defaultValue={state.fields?.email} className="field-input" />
      </div>
      <div>
        <label htmlFor="password" className="field-label">Password</label>
        <input id="password" name="password" type="password" autoComplete="new-password"
          minLength={8} required className="field-input" />
        <p className="field-hint">At least 8 characters.</p>
      </div>
      <div>
        <label htmlFor="username" className="field-label">Username</label>
        <input id="username" name="username" autoComplete="username" autoCapitalize="none"
          required pattern="[a-zA-Z0-9_]{3,24}" defaultValue={state.fields?.username}
          className="field-input" />
        <p className="field-hint">{USERNAME_HINT} Shown on your projects.</p>
      </div>
      <div>
        <label htmlFor="display_name" className="field-label">
          Display name <span className="font-normal text-muted">(optional)</span>
        </label>
        <input id="display_name" name="display_name" autoComplete="name" maxLength={60}
          defaultValue={state.fields?.display_name} className="field-input" />
      </div>
      <BirthdayField defaultValue={state.fields?.birth_date} />
      <ConsentFields fields={state.fields} />
      <FormMessage error={state.error} />
      <SubmitButton pendingText="Creating account…">Create account</SubmitButton>
    </form>
  );
}

export function SignInForm({ next }: { next: string }) {
  const [state, action] = useActionState(signIn, initial);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <div>
        <label htmlFor="email" className="field-label">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required
          defaultValue={state.fields?.email} className="field-input" />
      </div>
      <div>
        <div className="flex items-baseline justify-between">
          <label htmlFor="password" className="field-label">Password</label>
          <Link href="/forgot-password" className="text-xs text-brand hover:underline">
            Forgot password?
          </Link>
        </div>
        <input id="password" name="password" type="password" autoComplete="current-password"
          required className="field-input" />
      </div>
      <FormMessage error={state.error} />
      <SubmitButton pendingText="Signing in…">Sign in</SubmitButton>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState(requestPasswordReset, initial);

  if (state.message) return <FormMessage message={state.message} />;

  return (
    <form action={action} className="space-y-4">
      <div>
        <label htmlFor="email" className="field-label">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required className="field-input" />
      </div>
      <FormMessage error={state.error} />
      <SubmitButton pendingText="Sending…">Send reset link</SubmitButton>
    </form>
  );
}

export function ResetPasswordForm() {
  const [state, action] = useActionState(updatePassword, initial);

  return (
    <form action={action} className="space-y-4">
      <div>
        <label htmlFor="password" className="field-label">New password</label>
        <input id="password" name="password" type="password" autoComplete="new-password"
          minLength={8} required className="field-input" />
        <p className="field-hint">At least 8 characters.</p>
      </div>
      <FormMessage error={state.error} />
      <SubmitButton>Save new password</SubmitButton>
    </form>
  );
}

export function WelcomeForm({
  next,
  suggestedName,
  inviteRequired = false,
  askAge = false,
}: {
  next: string;
  suggestedName: string | null;
  inviteRequired?: boolean;
  askAge?: boolean;
}) {
  const [state, action] = useActionState(completeWelcome, initial);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      {inviteRequired && <InviteField defaultValue={state.fields?.invite_code} studioCode={studioCodeFromNext(next)} />}
      <div>
        <label htmlFor="username" className="field-label">Username</label>
        <input id="username" name="username" autoCapitalize="none" required
          pattern="[a-zA-Z0-9_]{3,24}" defaultValue={state.fields?.username}
          className="field-input" />
        <p className="field-hint">{USERNAME_HINT} Shown on your projects.</p>
      </div>
      <div>
        <label htmlFor="display_name" className="field-label">
          Display name <span className="font-normal text-muted">(optional)</span>
        </label>
        <input id="display_name" name="display_name" maxLength={60}
          defaultValue={state.fields?.display_name ?? suggestedName ?? ""} className="field-input" />
      </div>
      {askAge && (
        <>
          <input type="hidden" name="ask_age" value="1" />
          <BirthdayField defaultValue={state.fields?.birth_date} />
        </>
      )}
      <ConsentFields fields={state.fields} />
      <FormMessage error={state.error} />
      <SubmitButton>Continue</SubmitButton>
    </form>
  );
}
