"use client";

import { useState } from "react";

/** Pick 1 to 5 stars. A radio group underneath, so it works with forms and keyboards. */
export function StarInput({ name, initial, legend }: { name: string; initial?: number; legend: string }) {
  const [value, setValue] = useState(initial ?? 0);
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <fieldset>
      <legend className="field-label">{legend}</legend>
      <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className={`cursor-pointer text-3xl leading-none transition ${n <= shown ? "text-gold" : "text-line"}`}
            onMouseEnter={() => setHover(n)}>
            <input type="radio" name={name} value={n} checked={value === n} onChange={() => setValue(n)} required
              className="peer sr-only" />
            <span aria-hidden className="rounded peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40">★</span>
            <span className="sr-only">{n} {n === 1 ? "star" : "stars"}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
