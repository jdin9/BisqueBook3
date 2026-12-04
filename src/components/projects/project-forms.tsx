"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import type { FormState } from "@/app/auth/actions";
import { completeProject, createProject, saveStep, updateProject } from "@/app/projects/actions";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { Chips } from "@/components/chips";
import { CatalogPicker, type PickerItem } from "@/components/projects/catalog-picker";
import { PhotoField } from "@/components/projects/photo-field";
import { CONES } from "@/lib/catalog";
import {
  AMOUNT_UNITS, ATMOSPHERES, FIRING_TYPES, KILN_TYPES, METHODS, OUTCOMES, TECHNIQUES, WHERE_APPLIED, coneLabel,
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
      <FormMessage error={state.error} />
      <SubmitButton className="btn-primary w-full sm:w-auto" pendingText="Starting…">Start project</SubmitButton>
    </form>
  );
}

export function ProjectEditForm({
  project,
  brands,
  clayPicks,
}: {
  project: { id: string; title: string; clay: PickerItem | null };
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
  would_repeat?: boolean | null;
  photos?: { id: string; url: string }[];
};

export function StepForm({
  kind,
  projectId,
  stepId,
  userId,
  brands = [],
  glazePicks = [],
  saved = {},
}: {
  kind: "glaze" | "firing" | "note" | "start";
  projectId: string;
  stepId?: string;
  userId: string;
  brands?: Brand[];
  glazePicks?: PickerItem[];
  saved?: StepDefaults;
}) {
  const [state, action] = useActionState(saveStep, initial);
  const v = useFields(state);
  const [firingType, setFiringType] = useState(v.one("firing_type", saved.firing_type));
  const isEdit = !!stepId;

  return (
    <form action={action} className="space-y-6">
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
            <Chips name="cone" type="radio" options={CONES} format={coneLabel} selected={[v.one("cone", saved.cone)]} />
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <span className="text-sm text-muted">or temperature</span>
              <input name="temperature" type="number" inputMode="numeric" min={100} max={3000}
                defaultValue={v.one("temperature", saved.temperature)} className="field-input w-28" aria-label="Temperature" />
              <Chips name="temperature_unit" type="radio"
                options={[{ value: "fahrenheit", label: "°F" }, { value: "celsius", label: "°C" }]}
                selected={[v.one("temperature_unit", saved.temperature_unit) || "fahrenheit"]} />
            </div>
          </fieldset>
          <fieldset>
            <legend className="field-label">Atmosphere</legend>
            <Chips name="atmosphere" type="radio" options={ATMOSPHERES} selected={[v.one("atmosphere", saved.atmosphere)]} />
          </fieldset>
          <fieldset>
            <legend className="field-label">Kiln</legend>
            <Chips name="kiln_type" type="radio" options={KILN_TYPES} selected={[v.one("kiln_type", saved.kiln_type)]} />
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="schedule_notes" className="field-label">Schedule <span className="font-normal text-muted">(optional)</span></label>
              <input id="schedule_notes" name="schedule_notes" maxLength={1000} defaultValue={v.one("schedule_notes", saved.schedule_notes)}
                className="field-input" placeholder="e.g. slow cool, 10 min hold" />
            </div>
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
                <legend className="field-label">Would you do it again?</legend>
                <Chips name="would_repeat" type="radio"
                  options={[{ value: "yes", label: "Yes, I'd repeat it" }, { value: "no", label: "No" }]}
                  selected={[v.one("would_repeat", saved.would_repeat == null ? "" : saved.would_repeat ? "yes" : "no")]} />
              </fieldset>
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
// Complete
// ---------------------------------------------------------------------------

export function CompleteForm({
  projectId,
  photos,
  defaultHero,
}: {
  projectId: string;
  photos: { id: string; url: string; caption: string }[];
  defaultHero: string | null;
}) {
  const [state, action] = useActionState(completeProject, initial);
  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="project_id" value={projectId} />
      <fieldset>
        <legend className="field-label">Choose the main photo</legend>
        <p className="field-hint mb-3 mt-0">It&apos;s the one people see first in the catalogue. Pick one that shows the finished piece.</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((ph) => (
            <label key={ph.id} className="cursor-pointer">
              <input type="radio" name="hero_photo_id" value={ph.id} defaultChecked={ph.id === defaultHero} className="peer sr-only" />
              <span className="block overflow-hidden rounded-xl ring-brand ring-offset-2 transition peer-checked:ring-4 peer-focus-visible:ring-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- storage URLs */}
                <img src={ph.url} alt="" className="aspect-square w-full object-cover" />
              </span>
              <span className="mt-1 block text-xs text-muted">{ph.caption}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <FormMessage error={state.error} />
      <div className="flex flex-wrap gap-3">
        <SubmitButton className="btn-primary" pendingText="Publishing…">Mark complete and share</SubmitButton>
        <Link href={`/projects/${projectId}`} className="btn-secondary">Not yet</Link>
      </div>
    </form>
  );
}
