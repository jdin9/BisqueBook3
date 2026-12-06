"use client";

import type { ReactNode } from "react";

/** A select that submits its form as soon as it changes (quick filters without a button). */
export function AutoSubmitSelect({ name, value, label, children }: { name: string; value: string; label: string; children: ReactNode }) {
  return (
    <label className="text-sm">
      <span className="sr-only">{label}</span>
      <select name={name} defaultValue={value} aria-label={label} className="field-input w-auto py-1.5 text-sm"
        onChange={(e) => e.currentTarget.form?.requestSubmit()}>
        {children}
      </select>
    </label>
  );
}
