"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { FEEDBACK_KINDS, type FeedbackKind } from "@/lib/feedback";
import { sendFeedback } from "./actions";

export function FeedbackForm({ signedIn, initialKind, from: fromPage }: { signedIn: boolean; initialKind: FeedbackKind | null; from: string | null }) {
  const [state, action] = useActionState(sendFeedback, {});
  const [kind, setKind] = useState<string>(initialKind ?? "");
  const from = useRef<HTMLInputElement>(null);
  // Which page they came from, to help with "something's not working".
  useEffect(() => { if (from.current && !from.current.value) from.current.value = document.referrer; }, []);
  const chosen = FEEDBACK_KINDS.find((k) => k.value === (state.fields?.kind || kind));

  if (state.message) {
    return (
      <div className="space-y-3" data-feedback-sent>
        <FormMessage message={state.message} />
        <a href="/feedback" className="text-sm font-semibold text-brand hover:underline">Send another</a>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-5" data-feedback-form>
      <input ref={from} type="hidden" name="from" defaultValue={fromPage ?? ""} />
      <div aria-hidden className="absolute -left-[9999px]">
        <label>Website <input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <fieldset className="space-y-2">
        <legend className="field-label">What&apos;s it about?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {FEEDBACK_KINDS.map((k) => (
            <label key={k.value} className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-surface p-3 has-[:checked]:border-brand has-[:checked]:bg-brand-soft/50">
              <input type="radio" name="kind" value={k.value} required defaultChecked={(state.fields?.kind || initialKind) === k.value}
                onChange={() => setKind(k.value)} className="mt-1" />
              <span>
                <span className="font-medium">{k.label}</span>
                {k.hint && <span className="block text-xs text-muted">{k.hint}</span>}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="message" className="field-label">Your message</label>
        <textarea id="message" name="message" rows={6} maxLength={4000} required defaultValue={state.fields?.message}
          placeholder={chosen?.placeholder || "Tell us what's on your mind."} className="field-input" />
      </div>
      {!signedIn && (
        <div>
          <label htmlFor="email" className="field-label">Your email</label>
          <input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.fields?.email} className="field-input max-w-sm" />
          <p className="field-hint">So we can reply. We won&apos;t use it for anything else.</p>
        </div>
      )}
      <FormMessage error={state.error} />
      <SubmitButton className="btn-primary" pendingText="Sending…">Send</SubmitButton>
    </form>
  );
}
