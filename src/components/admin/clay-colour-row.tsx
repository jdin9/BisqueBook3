"use client";

import { useState, useTransition } from "react";
import { setClayColours } from "@/app/admin/actions";
import { CLAY_COLOURS } from "@/lib/catalog";

/** One clay body's fired colour: tap a colour to add or remove it (saved straight away). */
export function ClayColourRow({
  id,
  title,
  detail,
  colours: initial,
}: {
  id: string;
  title: string;
  detail: string;
  colours: string[];
}) {
  const [colours, setColours] = useState(initial);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  function save(next: string[]) {
    setColours(next);
    setError(undefined);
    start(async () => {
      const r = await setClayColours(id, next);
      setColours(r.colours);
      setError(r.error);
    });
  }

  const toggle = (c: string) => save(colours.includes(c) ? colours.filter((x) => x !== c) : [...colours, c]);

  return (
    <li className="space-y-2 px-4 py-3" data-clay={id}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="min-w-0">
          <span className="font-medium">{title}</span> <span className="text-xs text-muted">{detail}</span>
        </p>
        <span className="text-xs text-muted" aria-live="polite">
          {pending ? "Saving…" : error ? <span className="text-red-700">{error}</span> : colours.length ? "Saved" : ""}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {CLAY_COLOURS.map((c) => (
          <label key={c} className="chip">
            <input type="checkbox" className="peer sr-only" checked={colours.includes(c)} onChange={() => toggle(c)} />
            <span className="chip-body px-2.5 py-1 text-xs">{c.charAt(0).toUpperCase() + c.slice(1)}</span>
          </label>
        ))}
      </div>
    </li>
  );
}
