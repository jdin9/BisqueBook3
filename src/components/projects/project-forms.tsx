"use client";

import { useActionState, useRef, useState, type RefObject } from "react";
import Link from "next/link";
import type { FormState } from "@/app/auth/actions";
import { createProject, saveStep, updateProject } from "@/app/projects/actions";
import { saveFiringPreset } from "@/app/collections/actions";
import { createKilnLoad } from "@/app/studios/actions";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { Chips } from "@/components/chips";
import { CatalogPicker, type PickerItem } from "@/components/projects/catalog-picker";
import { PhotoField } from "@/components/projects/photo-field";
import { CLAY_COLOURS, CONES } from "@/lib/catalog";
import {
  AMOUNT_UNITS, ATMOSPHERES, FIRING_TYPES, KILN_TYPES, METHODS, OUTCOMES, RESULT_COLOURS, RESULT_FINISHES,
  TECHNIQUES, WHERE_APPLIED, coneLabel,
} from "@/lib/project-options";

const initial: FormState = {};
type Brand = { id: string; name: string };

/** Values to show: what was just typed (after an error), else the saved value. */
function useFields(state: FormState) {
  const f = state.fields;
  return {
    one: (key: string, saved?: string | number | null) => (f ? f[key] ?? "" : saved == null ? "" : String(saved)),
    many: (key: string, saved: readonly string[] = []) => (f ? (f[key] ? f[key].split("|") : []) : saved),
  };
}

function today() {
  return new Date().toLocaleDateString("en-CA");
}

function DateField({ value }: { value: string }) {
  return (
    <div>
      <label htmlFor="happened_on" className="field-label">Date</label>
      <input id="happened_on" name="happened_on" type="date" defaultValue={value || today()} max={today()}
        className="field-input max-w-[12rem]" suppressHydrationWarning />
    </div>
  );
}

function Notes({ value, placeholder }: { value: string; placeholder: string }) {
  return (
    <div>
      <label htmlFor="notes" className="field-label">Notes <span className="font-normal text-muted">(optional)</span></label>
      <textarea id="notes" name="notes" rows={3} maxLength={2000} defaultValue={value}
        className="field-input" placeholder={placeholder} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Start / edit a project
// ---------------------------------------------------------------------------

export function NewProjectForm({ userId, brands, clayPicks }: { userId: string; brands: Brand[]; clayPicks: PickerItem[] }) {
  const [state, action] = useActionState(createProject, initial);
  const v = useFields(state);
  return (
    <form action={action} className="space-y-6">
      <div>
        <label htmlFor="title" className="field-label">Title</label>
        <input id="title" name="title" required maxLength={120} autoFocus defaultValue={v.one("title")}
          className="field-input" placeholder="e.g. Speckled mug, Blue Rutile over Seaweed" />
        <p className="field-hint">One piece per project works best, so the results are easy to compare.</p>
      </div>
      <CatalogPicker type="clays" name="clay_body_id" label="Clay body (optional)" brands={brands} picks={clayPicks} />
      <PhotoField userId={userId} label="Photos (optional)" hint="Greenware or bisque, as it is now." />
      <DateField value={v.one("happened_on")} />
      <Notes value={v.one("notes")} placeholder="Form, size, how you made it…" />
      <MatureField checked={v.one("mature") === "1"} />
      <FormMessage error={state.error} />
      <SubmitButton className="btn-primary w-full sm:w-auto" pendingText="Starting…">Start project</SubmitButton>
    </form>
  );
}

/** The 18+ tag: still shared, but not with kids. */
function MatureField({ checked, locked }: { checked: boolean; locked?: boolean }) {
  return (
    <label className="flex items-start gap-3 rounded-xl border border-line bg-surface px-4 py-3" data-mature-field>
      <input type="checkbox" name="mature" value="1" defaultChecked={checked} disabled={locked} className="mt-1 size-4" />
      {locked && <input type="hidden" name="mature" value="1" />}
      <span>
        <span className="font-medium">18+: not suitable for kids</span>
        <span className="block text-sm text-muted">
          {locked
            ? "Tagged 18+ after it was reported, so the tag stays on."
            : "Nudity, adult themes or language. It's still shared, but members under 18 and visitors who aren't signed in won't see it."}{" "}
          <Link href="/guidelines" className="underline">Guidelines</Link>
        </span>
      </span>
    </label>
  );
}

export function ProjectEditForm({
  project,
  brands,
  clayPicks,
}: {
  project: { id: string; title: string; clay: PickerItem | null; mature: boolean; matureLocked: boolean };
  brands: Brand[];
  clayPicks: PickerItem[];
}) {
  const [state, action] = useActionState(updateProject, initial);
  const v = useFields(state);
  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="project_id" value={project.id} />
      <div>
        <label htmlFor="title" className="field-label">Title</label>
        <input id="title" name="title" required maxLength={120} defaultValue={v.one("title", project.title)} className="field-input" />
      </div>
      <CatalogPicker type="clays" name="clay_body_id" label="Clay body" brands={brands} picks={clayPicks} initial={project.clay} />
      <MatureField checked={state.fields ? v.one("mature") === "1" : project.mature} locked={project.matureLocked} />
      <FormMessage error={state.error} />
      <div className="flex flex-wrap gap-3">
        <SubmitButton className="btn-primary">Save</SubmitButton>
        <Link href={`/projects/${project.id}`} className="btn-secondary">Cancel</Link>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Steps: glaze layer, firing, note (add or edit)
// ---------------------------------------------------------------------------

export type StepDefaults = {
  happened_on?: string;
  notes?: string | null;
  glaze?: PickerItem | null;
  method?: string | null;
  amount?: number | null;
  amount_unit?: string | null;
  where_applied?: string[];
  techniques?: string[];
  firing_type?: string | null;
  cone?: string | null;
  temperature?: number | null;
  temperature_unit?: string | null;
  atmosphere?: string | null;
  kiln_type?: string | null;
  schedule_notes?: string | null;
  kiln_position?: string | null;
  outcome_tags?: string[];
  result_colours?: string[];
  result_finishes?: string[];
  photos?: { id: string; url: string }[];
};

export function StepForm({
  kind,
  projectId,
  stepId,
  userId,
  brands = [],
  glazePicks = [],
  presets = [],
  saved = {},
  clayToColour = null,
}: {
  kind: "glaze" | "firing" | "note" | "start";
  projectId: string;
  stepId?: string;
  userId: string;
  brands?: Brand[];
  glazePicks?: PickerItem[];
  presets?: PresetOption[];
  saved?: StepDefaults;
  /** The piece's clay, when the catalog has no colour for it yet: the potter is asked. */
  clayToColour?: { label: string } | null;
}) {
  const [state, action] = useActionState(saveStep, initial);
  const formRef = useRef<HTMLFormElement>(null);
  const v = useFields(state);
  const [firingType, setFiringType] = useState(v.one("firing_type", saved.firing_type));
  const isEdit = !!stepId;

  return (
    <form ref={formRef} action={action} className="space-y-6">
      <input type="hidden" name="project_id" value={projectId} />
      <input type="hidden" name="kind" value={kind} />
      {stepId && <input type="hidden" name="step_id" value={stepId} />}

      {kind === "glaze" && (
        <>
          <CatalogPicker type="glazes" name="glaze_id" label="Glaze" brands={brands} picks={glazePicks} initial={saved.glaze ?? null} />
          <p className="-mt-3 text-xs text-muted">Underglazes, slips and stains are logged here too. Add one layer at a time, in the order you applied them.</p>
          <fieldset>
            <legend className="field-label">How you applied it</legend>
            <Chips name="method" type="radio" options={METHODS} selected={[v.one("method", saved.method)]} />
          </fieldset>
          <fieldset>
            <legend className="field-label">How much</legend>
            <div className="flex flex-wrap items-center gap-3">
              <input name="amount" type="number" inputMode="decimal" min={0.5} max={999} step={0.5}
                defaultValue={v.one("amount", saved.amount)} className="field-input w-24" aria-label="Amount" placeholder="2" />
              <Chips name="amount_unit" type="radio" options={AMOUNT_UNITS}
                selected={[v.one("amount_unit", saved.amount_unit) || "coats"]} />
            </div>
            <p className="field-hint">Coats when brushing, seconds when dipping.</p>
          </fieldset>
          <fieldset>
            <legend className="field-label">Where</legend>
            <Chips name="where_applied" options={WHERE_APPLIED} selected={v.many("where_applied", saved.where_applied)} />
          </fieldset>
          <fieldset>
            <legend className="field-label">Techniques <span className="font-normal text-muted">(optional)</span></legend>
            <Chips name="techniques" options={TECHNIQUES} selected={v.many("techniques", saved.techniques)} />
          </fieldset>
          <PhotoField userId={userId} existing={saved.photos} label="Photo (optional)"
            hint="Labelled “before firing” so no one mistakes it for the result." />
        </>
      )}

      {kind === "firing" && (
        <>
          {presets.length > 0 && (
            <PresetPicker presets={presets} formRef={formRef} onPick={setFiringType} />
          )}
          <FiringFields one={v.one} saved={saved} firingType={firingType} setFiringType={setFiringType} />
          <div className="grid gap-4 sm:grid-cols-2">
            <ScheduleField value={v.one("schedule_notes", saved.schedule_notes)} />
            <div>
              <label htmlFor="kiln_position" className="field-label">Spot in the kiln <span className="font-normal text-muted">(optional)</span></label>
              <input id="kiln_position" name="kiln_position" maxLength={80} defaultValue={v.one("kiln_position", saved.kiln_position)}
                className="field-input" placeholder="e.g. top shelf, near the element" />
            </div>
          </div>
          {firingType === "glaze" && (
            <div className="space-y-5 rounded-xl bg-brand-soft/60 p-4">
              <h3 className="font-display text-lg font-bold">How did it turn out?</h3>
              <fieldset>
                <legend className="field-label">Outcome</legend>
                <Chips name="outcome_tags" options={OUTCOMES} selected={v.many("outcome_tags", saved.outcome_tags)} />
              </fieldset>
              <fieldset>
                <legend className="field-label">Glaze colours</legend>
                <Chips name="result_colours" options={RESULT_COLOURS} selected={v.many("result_colours", saved.result_colours)} />
                <p className="field-hint">The colours it actually came out, not the colour on the jar. The catalogue&apos;s colour filter uses these.</p>
              </fieldset>
              <fieldset>
                <legend className="field-label">Finish</legend>
                <Chips name="result_finishes" options={RESULT_FINISHES} selected={v.many("result_finishes", saved.result_finishes)} />
              </fieldset>
              {clayToColour && (
                <fieldset>
                  <legend className="field-label">What colour is {clayToColour.label} when fired?</legend>
                  <p className="-mt-1 mb-2 text-sm text-muted">
                    It doesn&apos;t have a colour in the catalog yet. Your answer sets it for everyone, so the
                    catalogue can show pieces on this colour of clay.
                  </p>
                  <Chips name="clay_body_colours" options={CLAY_COLOURS} selected={v.many("clay_body_colours", [])} />
                </fieldset>
              )}

            </div>
          )}
          <PhotoField userId={userId} existing={saved.photos} label="Photos of the result (optional)" />
        </>
      )}

      {(kind === "note" || kind === "start") && (
        <PhotoField userId={userId} existing={saved.photos} label="Photos (optional)" />
      )}

      <DateField value={v.one("happened_on", saved.happened_on)} />
      <Notes value={v.one("notes", saved.notes)}
        placeholder={kind === "glaze" ? "Thickness, drying time, anything you'd do differently…" : kind === "firing" ? "Anything about this firing…" : "What happened?"} />
      <FormMessage error={state.error} />
      <div className="flex flex-wrap gap-3">
        <SubmitButton className="btn-primary" pendingText="Saving…">
          {isEdit ? "Save changes" : kind === "glaze" ? "Add glaze layer" : kind === "firing" ? "Add firing" : "Add note"}
        </SubmitButton>
        <Link href={`/projects/${projectId}`} className="btn-secondary">Cancel</Link>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Firing fields, shared by firing steps and studio firings
// ---------------------------------------------------------------------------

type FiringSaved = {
  firing_type?: string | null;
  cone?: string | null;
  temperature?: number | null;
  temperature_unit?: string | null;
  atmosphere?: string | null;
  kiln_type?: string | null;
  schedule_notes?: string | null;
};

export type PresetOption = FiringSaved & { id: string; name: string; collection: string; summary: string; firing_type: string };

function FiringFields({
  one,
  saved,
  firingType,
  setFiringType,
  withSchedule = false,
}: {
  one: (key: string, saved?: string | number | null) => string;
  saved: FiringSaved;
  firingType: string;
  setFiringType: (t: string) => void;
  withSchedule?: boolean;
}) {
  return (
    <>
      <fieldset>
        <legend className="field-label">Firing</legend>
        <div className="flex flex-wrap gap-2">
          {FIRING_TYPES.map((t) => (
            <label key={t.value} className="chip">
              <input type="radio" name="firing_type" value={t.value} required defaultChecked={firingType === t.value}
                onChange={() => setFiringType(t.value)} className="peer sr-only" />
              <span className="chip-body">{t.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="field-label">Cone</legend>
        <Chips name="cone" type="radio" options={CONES} format={coneLabel} selected={[one("cone", saved.cone)]} />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="text-sm text-muted">or temperature</span>
          <input name="temperature" type="number" inputMode="numeric" min={100} max={3000}
            defaultValue={one("temperature", saved.temperature)} className="field-input w-28" aria-label="Temperature" />
          <Chips name="temperature_unit" type="radio"
            options={[{ value: "fahrenheit", label: "°F" }, { value: "celsius", label: "°C" }]}
            selected={[one("temperature_unit", saved.temperature_unit) || "fahrenheit"]} />
        </div>
      </fieldset>
      <fieldset>
        <legend className="field-label">Atmosphere</legend>
        <Chips name="atmosphere" type="radio" options={ATMOSPHERES} selected={[one("atmosphere", saved.atmosphere)]} />
      </fieldset>
      <fieldset>
        <legend className="field-label">Kiln</legend>
        <Chips name="kiln_type" type="radio" options={KILN_TYPES} selected={[one("kiln_type", saved.kiln_type)]} />
      </fieldset>
      {withSchedule && <ScheduleField value={one("schedule_notes", saved.schedule_notes)} />}
    </>
  );
}

function ScheduleField({ value }: { value: string }) {
  return (
    <div>
      <label htmlFor="schedule_notes" className="field-label">Schedule <span className="font-normal text-muted">(optional)</span></label>
      <input id="schedule_notes" name="schedule_notes" maxLength={1000} defaultValue={value}
        className="field-input" placeholder="e.g. slow cool, 10 min hold" />
    </div>
  );
}

/** One-tap studio firings: fills every firing field from the preset. */
function PresetPicker({
  presets,
  formRef,
  onPick,
}: {
  presets: PresetOption[];
  formRef: RefObject<HTMLFormElement | null>;
  onPick: (firingType: string) => void;
}) {
  const [chosen, setChosen] = useState<string | null>(null);

  function apply(p: PresetOption) {
    const form = formRef.current;
    if (!form) return;
    const radio = (name: string, value: string | null | undefined) =>
      form.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`).forEach((el) => { el.checked = el.value === (value ?? ""); });
    const field = (name: string, value: string | number | null | undefined) => {
      const el = form.querySelector<HTMLInputElement>(`input[name="${name}"]`);
      if (el) el.value = value == null ? "" : String(value);
    };
    radio("firing_type", p.firing_type);
    radio("cone", p.cone);
    field("temperature", p.temperature);
    radio("temperature_unit", p.temperature_unit ?? "fahrenheit");
    radio("atmosphere", p.atmosphere);
    radio("kiln_type", p.kiln_type);
    field("schedule_notes", p.schedule_notes);
    onPick(p.firing_type);
    setChosen(p.id);
  }

  return (
    <div className="space-y-2 rounded-xl bg-brand-soft/60 p-4">
      <p className="text-sm font-semibold">Studio firings</p>
      <p className="-mt-1 text-xs text-muted">Pick the firing your piece went through and the details fill in. You can still change anything below.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {presets.map((p) => (
          <button key={p.id} type="button" onClick={() => apply(p)}
            className={`rounded-xl border px-3 py-2.5 text-left transition ${chosen === p.id ? "border-brand bg-surface ring-2 ring-brand/30" : "border-line bg-surface hover:border-brand"}`}>
            <span className="block font-semibold">{chosen === p.id && "✓ "}{p.name}</span>
            <span className="block text-xs text-muted">{p.summary}</span>
            <span className="block text-[11px] text-muted/80">{p.collection}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function FiringPresetForm({
  collectionId,
  preset,
  kilns = [],
  kilnId,
}: {
  collectionId: string;
  preset?: FiringSaved & { id: string; name: string };
  /** The studio's kilns: the firing belongs to one of them (or any). */
  kilns?: { id: string; name: string }[];
  kilnId?: string | null;
}) {
  const [state, action] = useActionState(saveFiringPreset, initial);
  const v = useFields(state);
  const [firingType, setFiringType] = useState(v.one("firing_type", preset?.firing_type));
  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="collection_id" value={collectionId} />
      {preset && <input type="hidden" name="preset_id" value={preset.id} />}
      <div>
        <label htmlFor="name" className="field-label">Name</label>
        <input id="name" name="name" required maxLength={60} defaultValue={v.one("name", preset?.name)} autoFocus={!preset}
          className="field-input" placeholder="e.g. Studio bisque" />
        <p className="field-hint">What members see when they log a firing, like &ldquo;Studio bisque&rdquo; or &ldquo;Glaze firing, cone 6&rdquo;.</p>
      </div>
      {kilns.length > 0 && (
        <div>
          <label htmlFor="kiln_id" className="field-label">Kiln</label>
          <select id="kiln_id" name="kiln_id" defaultValue={v.one("kiln_id", kilnId ?? "")} className="field-input max-w-xs">
            <option value="">Any kiln</option>
            {kilns.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
          </select>
          <p className="field-hint">Loads started from this firing go in this kiln.</p>
        </div>
      )}
      <FiringFields one={v.one} saved={preset ?? {}} firingType={firingType} setFiringType={setFiringType} withSchedule />
      <FormMessage error={state.error} />
      <div className="flex flex-wrap gap-3">
        <SubmitButton className="btn-primary">{preset ? "Save changes" : "Add firing"}</SubmitButton>
        <Link href={`/collections/${collectionId}?tab=firings`} className="btn-secondary">Cancel</Link>
      </div>
    </form>
  );
}

/** Start a kiln load: one of the studio's firings, or a custom one for something new. */
export function StartLoadForm({
  collectionId,
  presets,
  kilns,
}: {
  collectionId: string;
  presets: { id: string; name: string; summary: string; kiln_id: string | null }[];
  kilns: { id: string; name: string }[];
}) {
  const [state, action] = useActionState(createKilnLoad, initial);
  const v = useFields(state);
  const [choice, setChoice] = useState(v.one("preset_id", presets[0]?.id ?? "custom"));
  const kilnOf = (presetId: string) => presets.find((p) => p.id === presetId)?.kiln_id ?? "";
  const [kiln, setKiln] = useState(v.one("kiln_id", kilnOf(choice) || (kilns.length === 1 ? kilns[0].id : "")));
  const pick = (presetId: string) => {
    setChoice(presetId);
    const k = kilnOf(presetId);
    if (k) setKiln(k);
  };
  // The studio's firings, under the kiln each runs in.
  const groups = [
    ...kilns.map((k) => ({ key: k.id, title: k.name, list: presets.filter((p) => p.kiln_id === k.id) })),
    { key: "any", title: kilns.length ? "Any kiln" : "", list: presets.filter((p) => !p.kiln_id || !kilns.some((k) => k.id === p.kiln_id)) },
  ].filter((g) => g.list.length);
  const [firingType, setFiringType] = useState(v.one("firing_type"));
  const custom = choice === "custom";
  const option = "flex cursor-pointer items-start gap-3 rounded-xl border border-line px-3 py-2.5 has-[:checked]:border-brand has-[:checked]:bg-brand-soft";
  return (
    <form action={action} className="space-y-4" aria-label="Start a kiln load">
      <input type="hidden" name="collection_id" value={collectionId} />
      <fieldset className="space-y-2">
        <legend className="field-label">Which firing?</legend>
        {groups.map((g) => (
          <div key={g.key} className="space-y-2" data-load-group={g.title || "all"}>
            {g.title && groups.length > 1 && <p className="pt-1 text-xs font-semibold uppercase tracking-wide text-muted">{g.title}</p>}
            {g.list.map((p) => (
              <label key={p.id} className={option}>
                <input type="radio" name="preset_id" value={p.id} checked={choice === p.id} onChange={() => pick(p.id)} className="mt-1 accent-[var(--color-brand)]" />
                <span>
                  <span className="block font-medium">{p.name}</span>
                  <span className="block text-sm text-muted">{p.summary}</span>
                </span>
              </label>
            ))}
          </div>
        ))}
        <label className={option}>
          <input type="radio" name="preset_id" value="custom" checked={custom} onChange={() => pick("custom")} className="mt-1 accent-[var(--color-brand)]" />
          <span>
            <span className="block font-medium">Custom firing</span>
            <span className="block text-sm text-muted">Trying something new? Set the cone, atmosphere and schedule for this load.</span>
          </span>
        </label>
      </fieldset>
      {custom && (
        <div className="space-y-5 rounded-xl border border-line bg-surface p-4" data-custom-firing>
          <FiringFields one={v.one} saved={{}} firingType={firingType} setFiringType={setFiringType} withSchedule />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="save_preset" defaultChecked={v.one("save_preset") === "on"} className="size-4 accent-[var(--color-brand)]" />
            Save it as a studio firing for next time (it uses the name below)
          </label>
        </div>
      )}
      {kilns.length > 0 && (
        <div>
          <label htmlFor="kiln_id" className="field-label">Kiln</label>
          <select id="kiln_id" name="kiln_id" value={kiln} onChange={(e) => setKiln(e.target.value)} className="field-input max-w-xs">
            <option value="">Not set</option>
            {kilns.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
          </select>
        </div>
      )}
      <div>
        <label htmlFor="name" className="field-label">Name (optional)</label>
        <input id="name" name="name" maxLength={80} defaultValue={v.one("name")} className="field-input"
          placeholder={custom ? "e.g. Crystalline test, cone 6" : "e.g. Big kiln, Friday"} />
        <p className="field-hint">{custom ? "Leave blank to name it after the firing, like “Glaze firing, cone 6”." : "Leave blank to use the firing's name."}</p>
      </div>
      <FormMessage error={state.error} />
      <SubmitButton className="btn-primary" pendingText="Starting…">Start loading</SubmitButton>
    </form>
  );
}
