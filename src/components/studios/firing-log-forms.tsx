"use client";

import { useActionState, useState } from "react";
import { addCone, addFiringPhotos, addLogEntry } from "@/app/studios/kiln-actions";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { PhotoField } from "@/components/projects/photo-field";
import type { FormState } from "@/app/auth/actions";

type Counted = FormState & { n?: number };
const initial: Counted = {};

/** Counts successful saves, so each one gives a fresh, empty form. */
function counted(action: (prev: FormState, fd: FormData) => Promise<FormState>) {
  return async (prev: Counted, fd: FormData): Promise<Counted> => {
    const r = await action(prev, fd);
    return { ...r, n: (prev.n ?? 0) + (r.error ? 0 : 1) };
  };
}

const KINDS = [
  ["start", "▶ Started"],
  ["switch", "Switch / dial"],
  ["temperature", "🌡 Temperature"],
  ["vent", "Vent / peephole"],
  ["note", "Note"],
  ["shutoff", "■ Shut off"],
] as const;

/** Sends the chosen local time as an exact time (the browser knows the time zone). */
function withTime(action: (fd: FormData) => void) {
  return (fd: FormData) => {
    const local = String(fd.get("at_local") ?? "");
    const day = String(fd.get("at_day") ?? "");
    if (day) {
      // Only the day is known: today means "by now"; an earlier day, by the end of it.
      const today = localNow().slice(0, 10);
      fd.set("at_iso", day >= today ? new Date().toISOString() : new Date(`${day}T23:59`).toISOString());
      fd.set("time_unknown", "1");
    } else if (local) fd.set("at_iso", new Date(local).toISOString());
    action(fd);
  };
}

function localNow() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function TimeField({ dayOnly }: { dayOnly: boolean }) {
  const [mode, setMode] = useState<"now" | "earlier" | "day">("now");
  const local = localNow();
  const link = "font-semibold text-brand hover:underline";
  if (mode === "now") {
    return (
      <p className="text-sm text-muted">
        Time: now ·{" "}
        <button type="button" onClick={() => setMode("earlier")} className={link}>Earlier…</button>
        {dayOnly && <> · <button type="button" onClick={() => setMode("day")} className={link}>Don&apos;t know the time</button></>}
      </p>
    );
  }
  if (mode === "day" && dayOnly) {
    return (
      <div>
        <label htmlFor="at_day" className="field-label">Day it shut off</label>
        <input id="at_day" name="at_day" type="date" defaultValue={local.slice(0, 10)} max={local.slice(0, 10)} required className="field-input max-w-xs" />
        <p className="mt-1 text-xs text-muted">Fine for a kiln sitter that dropped while nobody was there. The firing time shows as &ldquo;at least&rdquo;.</p>
      </div>
    );
  }
  return (
    <div>
      <label htmlFor="at_local" className="field-label">When</label>
      <input id="at_local" name="at_local" type="datetime-local" defaultValue={local} max={local} required className="field-input max-w-xs" />
      {dayOnly && <button type="button" onClick={() => setMode("day")} className={`${link} mt-1 block text-xs`}>Don&apos;t know the time</button>}
    </div>
  );
}

/** Add an entry to the firing log: quick on a phone, standing at the kiln. */
export function LogEntryForm({ collectionId, loadId, switches, switchKind, settings, started }: {
  collectionId: string; loadId: string; switches: string[];
  /** on_off or dial; null for a kiln not set up that way, which also takes a typed setting. */
  switchKind: "on_off" | "dial" | null; settings: string[]; started: boolean;
}) {
  const word = switchKind === "dial" ? "dial" : "switch";
  const words = switchKind === "dial" ? "dials" : "switches";
  const [state, action] = useActionState(counted(addLogEntry), initial);
  const [kind, setKind] = useState<string>(started ? "temperature" : "start");
  const [setting, setSetting] = useState("");
  return (
    <form key={state.n ?? 0} action={withTime(action)} className="space-y-4" aria-label="Add to the firing log">
      <input type="hidden" name="collection_id" value={collectionId} />
      <input type="hidden" name="load_id" value={loadId} />
      <fieldset>
        <legend className="field-label">What happened?</legend>
        <div className="flex flex-wrap gap-2">
          {KINDS.map(([k, label]) => (
            <label key={k} className="cursor-pointer">
              <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="peer sr-only" />
              <span className="inline-block rounded-full border border-line px-3 py-1.5 text-sm font-medium peer-checked:border-brand peer-checked:bg-brand peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-brand">
                {label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {kind === "switch" && (
        <div className="space-y-3">
          {switches.length === 1 && <input type="hidden" name="switch_name" value={switches[0]} />}
          {switches.length > 1 && (
            <div>
              <label htmlFor="switch_name" className="field-label">Which {word}</label>
              <select id="switch_name" name="switch_name" className="field-input max-w-xs">
                <option value="All">All {words}</option>
                {switches.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          )}
          {switches.length === 0 && (
            <div>
              <label htmlFor="switch_name" className="field-label">Which switch (optional)</label>
              <input id="switch_name" name="switch_name" maxLength={40} className="field-input max-w-xs" placeholder="e.g. Top, or All" />
            </div>
          )}
          <fieldset>
            <legend className="field-label">Set to</legend>
            <div className="flex flex-wrap items-center gap-2">
              {settings.map((s) => (
                <button key={s} type="button" onClick={() => setSetting(s)} aria-pressed={setting === s}
                  className={`rounded-full border px-3 py-1.5 text-sm font-medium ${setting === s ? "border-brand bg-brand text-white" : "border-line"}`}>
                  {s}
                </button>
              ))}
              {switchKind ? (
                <input type="hidden" name="switch_setting" value={setting} />
              ) : (
                <input name="switch_setting" value={setting} onChange={(e) => setSetting(e.target.value)} maxLength={20}
                  aria-label="Setting" placeholder="or a number" className="field-input w-28" />
              )}
            </div>
          </fieldset>
        </div>
      )}

      {(kind === "temperature" || kind === "shutoff") && (
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label htmlFor="temperature" className="field-label">{kind === "shutoff" ? "Temperature at shut-off (optional)" : "Temperature"}</label>
            <input id="temperature" name="temperature" type="number" inputMode="decimal" step="any" min={-50} max={3000}
              required={kind === "temperature"} autoFocus={kind === "temperature"} className="field-input w-36" />
          </div>
          <select name="temperature_unit" aria-label="Unit" className="field-input w-24">
            <option value="fahrenheit">°F</option>
            <option value="celsius">°C</option>
          </select>
        </div>
      )}

      <div>
        <label htmlFor="note" className="field-label">{kind === "note" ? "Note" : "Note (optional)"}</label>
        <input id="note" name="note" maxLength={500} required={kind === "note"} className="field-input"
          placeholder={kind === "vent" ? "e.g. Top peephole plug in, lid closed" : kind === "shutoff" ? "e.g. Kiln sitter dropped" : ""} />
      </div>

      <TimeField dayOnly={kind === "shutoff"} />
      <FormMessage error={state.error} message={state.message !== "Added." ? state.message : undefined} />
      <SubmitButton className="btn-primary" pendingText="Adding…">Add to log</SubmitButton>
    </form>
  );
}

const RESULTS = [
  ["standing", "Standing"],
  ["starting", "Starting to bend"],
  ["half", "3 o'clock"],
  ["touching", "Tip touching"],
  ["over", "Flat / melted"],
] as const;

export function ConeForm({ collectionId, loadId, defaultCone }: { collectionId: string; loadId: string; defaultCone: string }) {
  const [state, action] = useActionState(counted(addCone), initial);
  return (
    <form key={state.n ?? 0} action={action} className="space-y-3" aria-label="Add a witness cone">
      <input type="hidden" name="collection_id" value={collectionId} />
      <input type="hidden" name="load_id" value={loadId} />
      <div className="flex flex-wrap gap-2">
        <div>
          <label htmlFor="cone-position" className="field-label">Where</label>
          <input id="cone-position" name="position" maxLength={40} list="cone-positions" className="field-input w-36" placeholder="Top" />
          <datalist id="cone-positions">
            {["Top", "Middle", "Bottom", "Back", "Front"].map((p) => <option key={p} value={p} />)}
          </datalist>
        </div>
        <div>
          <label htmlFor="cone-cone" className="field-label">Cone</label>
          <input id="cone-cone" name="cone" required maxLength={4} defaultValue={defaultCone} className="field-input w-24" />
        </div>
      </div>
      <fieldset>
        <legend className="field-label">How it bent</legend>
        <div className="flex flex-wrap gap-2">
          {RESULTS.map(([v, l]) => (
            <label key={v} className="cursor-pointer">
              <input type="radio" name="result" value={v} required className="peer sr-only" />
              <span className="inline-block rounded-full border border-line px-3 py-1.5 text-sm peer-checked:border-brand peer-checked:bg-brand peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-brand">{l}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <input name="note" maxLength={300} aria-label="Cone note" className="field-input" placeholder="Note (optional)" />
      <FormMessage error={state.error} />
      <SubmitButton className="btn-secondary text-sm" pendingText="Saving…">Add cone</SubmitButton>
    </form>
  );
}

export function FiringPhotoForm({ collectionId, loadId, userId }: { collectionId: string; loadId: string; userId: string }) {
  const [state, action] = useActionState(counted(addFiringPhotos), initial);
  return (
    <form key={state.n ?? 0} action={action} className="space-y-3" aria-label="Add firing photos">
      <input type="hidden" name="collection_id" value={collectionId} />
      <input type="hidden" name="load_id" value={loadId} />
      <PhotoField userId={userId} label="Photos" hint="Witness cones, the loaded kiln, anything worth remembering." />
      <input name="caption" maxLength={200} aria-label="Caption" className="field-input" placeholder="Caption (optional), e.g. Top shelf cones" />
      <FormMessage error={state.error} />
      <SubmitButton className="btn-secondary text-sm" pendingText="Adding…">Add photos</SubmitButton>
    </form>
  );
}
