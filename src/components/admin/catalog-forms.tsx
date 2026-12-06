"use client";

import { useActionState } from "react";
import { bulkAddCatalog, importStarterCatalog, saveCatalogItem, updateInviteCode } from "@/app/admin/actions";
import type { FormState } from "@/app/auth/actions";
import { FormMessage, SubmitButton } from "@/components/form-bits";
import { CATALOG, CLAY_COLOURS, CONES, COLOURS, FINISHES, type CatalogItem, type CatalogKind } from "@/lib/catalog";

const initial: FormState = {};

function Chips({
  name,
  options,
  selected,
  type = "checkbox",
}: {
  name: string;
  options: readonly { value: string; label: string }[] | readonly string[];
  selected: readonly string[];
  type?: "checkbox" | "radio";
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const value = typeof o === "string" ? o : o.value;
        const label = typeof o === "string" ? (name === "cones" ? `Δ${o}` : o) : o.label;
        return (
          <label key={value} className="chip">
            <input type={type} name={name} value={value} defaultChecked={selected.includes(value)}
              className="peer sr-only" />
            <span className="chip-body capitalize">{label}</span>
          </label>
        );
      })}
    </div>
  );
}

function BrandField({ brands, defaultValue }: { brands: string[]; defaultValue?: string }) {
  return (
    <div>
      <label htmlFor="brand" className="field-label">Brand</label>
      <input id="brand" name="brand" list="brand-options" required maxLength={80}
        defaultValue={defaultValue} className="field-input" placeholder="e.g. Amaco" autoComplete="off" />
      <datalist id="brand-options">
        {brands.map((b) => <option key={b} value={b} />)}
      </datalist>
      <p className="field-hint">Pick one from the list, or type a new brand to add it.</p>
    </div>
  );
}

export function CatalogItemForm({
  catalog,
  brands,
  item,
}: {
  catalog: CatalogKind;
  brands: string[];
  item?: CatalogItem;
}) {
  const config = CATALOG[catalog];
  const [state, action] = useActionState(saveCatalogItem, initial);
  const f = state.fields;
  const cones = f?.cones?.split(",") ?? item?.cones ?? [];

  return (
    <form key={JSON.stringify(state)} action={action} className="space-y-5">
      <input type="hidden" name="catalog" value={catalog} />
      {item && <input type="hidden" name="id" value={item.id} />}

      <BrandField brands={brands} defaultValue={f?.brand ?? item?.brands?.name} />

      <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
        <div>
          <label htmlFor="name" className="field-label">Name</label>
          <input id="name" name="name" required maxLength={120} autoFocus={!item}
            defaultValue={state.error ? f?.name : item?.name} className="field-input"
            placeholder={catalog === "glazes" ? "e.g. Blue Rutile" : "e.g. Mid Fire White"} />
        </div>
        <div>
          <label htmlFor="code" className="field-label">
            Code <span className="font-normal text-muted">(if any)</span>
          </label>
          <input id="code" name="code" maxLength={40}
            defaultValue={state.error ? f?.code : item?.code ?? ""} className="field-input"
            placeholder={catalog === "glazes" ? "e.g. PC-20" : "e.g. M370"} />
        </div>
      </div>

      <div>
        <label htmlFor="line" className="field-label">
          Line <span className="font-normal text-muted">(optional)</span>
        </label>
        <input id="line" name="line" maxLength={80} defaultValue={f?.line ?? item?.line ?? ""}
          className="field-input" placeholder={catalog === "glazes" ? "e.g. Potter's Choice" : "e.g. Mid Fire"} />
        <p className="field-hint">The brand&apos;s series or range, when it has more than one.</p>
      </div>

      <fieldset>
        <legend className="field-label">Type</legend>
        <Chips name="kind" type="radio" options={config.kinds}
          selected={[f?.kind ?? item?.kind ?? config.defaultKind]} />
      </fieldset>

      <fieldset>
        <legend className="field-label">Cones <span className="font-normal text-muted">(optional)</span></legend>
        <Chips name="cones" options={CONES} selected={cones} />
      </fieldset>

      {config.hasFinishes && (
        <fieldset>
          <legend className="field-label">Finish <span className="font-normal text-muted">(optional)</span></legend>
          <Chips name="finishes" options={FINISHES} selected={item?.finishes ?? []} />
        </fieldset>
      )}

      <fieldset>
        <legend className="field-label">{config.colourLabel} <span className="font-normal text-muted">(optional)</span></legend>
        <Chips name="colours" options={config.hasFinishes ? COLOURS : CLAY_COLOURS} selected={item?.colours ?? []} />
      </fieldset>

      {item && (
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="retired" defaultChecked={item.retired} className="mt-1 size-4 accent-brand" />
          <span>
            <span className="font-medium">Discontinued</span>
            <span className="block text-muted">Stays on projects that used it, but isn&apos;t offered for new ones.</span>
          </span>
        </label>
      )}

      <FormMessage error={state.error} message={state.message} />
      <div className="flex flex-wrap gap-3">
        <SubmitButton className="btn-primary">{item ? "Save changes" : `Add ${config.singular}`}</SubmitButton>
        {!item && (
          <button type="submit" name="then" value="another" className="btn-secondary">
            Add and start another
          </button>
        )}
      </div>
    </form>
  );
}

export function BulkAddForm({ catalog, brands }: { catalog: CatalogKind; brands: string[] }) {
  const config = CATALOG[catalog];
  const [state, action] = useActionState(bulkAddCatalog, initial);
  const f = state.fields;

  return (
    <form key={JSON.stringify(state)} action={action} className="space-y-5">
      <input type="hidden" name="catalog" value={catalog} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="brand" className="field-label">
            Brand for every row <span className="font-normal text-muted">(optional)</span>
          </label>
          <input id="brand" name="brand" list="brand-options" maxLength={80} autoComplete="off"
            defaultValue={f?.brand} className="field-input" placeholder="e.g. Mayco" />
          <datalist id="brand-options">
            {brands.map((b) => <option key={b} value={b} />)}
          </datalist>
        </div>
        <div>
          <label htmlFor="line" className="field-label">
            Line for every row <span className="font-normal text-muted">(optional)</span>
          </label>
          <input id="line" name="line" maxLength={80} defaultValue={f?.line} className="field-input"
            placeholder="e.g. Stoneware" />
        </div>
      </div>

      <fieldset>
        <legend className="field-label">Type</legend>
        <Chips name="kind" type="radio" options={config.kinds} selected={[config.defaultKind]} />
      </fieldset>

      <fieldset>
        <legend className="field-label">Cones for every row <span className="font-normal text-muted">(optional)</span></legend>
        <Chips name="cones" options={CONES} selected={[]} />
      </fieldset>

      <div>
        <label htmlFor="rows" className="field-label">Rows</label>
        <textarea id="rows" name="rows" rows={12} required defaultValue={f?.rows}
          className="field-input font-mono text-sm"
          placeholder={"Name, Code, Line\nBlue Rutile, PC-20\nSeaweed, PC-42"} />
        <p className="field-hint">
          One {config.singular} per line, columns split by commas, tabs or |. Paste straight from a
          spreadsheet if you like; a header row (Brand, Name, Code, Line) sets the column order.
          Without a header the order is <strong>Brand, Name, Code, Line</strong>, or{" "}
          <strong>Name, Code, Line</strong> when you filled in a brand above. Ones already in the
          catalog are skipped.
        </p>
      </div>

      <FormMessage error={state.error} message={state.message} />
      <SubmitButton className="btn-primary" pendingText="Adding…">Add them all</SubmitButton>
    </form>
  );
}

export function InviteCodeForm({ code }: { code: string | null }) {
  const [state, action] = useActionState(updateInviteCode, initial);

  return (
    <form key={JSON.stringify(state)} action={action} className="space-y-3">
      <div>
        <label htmlFor="invite_code" className="field-label">Invite code</label>
        <input id="invite_code" name="invite_code" minLength={4} maxLength={40} autoComplete="off"
          defaultValue={state.fields?.invite_code ?? code ?? ""} className="field-input max-w-xs"
          placeholder="e.g. glazeday" />
        <p className="field-hint">Not case-sensitive. Changing it doesn&apos;t affect people who already joined.</p>
      </div>
      <FormMessage error={state.error} message={state.message} />
      <div className="flex flex-wrap gap-3">
        <SubmitButton className="btn-primary">{code ? "Save code" : "Go private with this code"}</SubmitButton>
        {code && (
          <button type="submit" name="intent" value="open" formNoValidate className="btn-secondary"
            onClick={(e) => {
              if (!confirm("Open the Mudroom to everyone? Anyone will be able to sign up, and search engines can list it.")) {
                e.preventDefault();
              }
            }}>
            Open to the public
          </button>
        )}
      </div>
    </form>
  );
}

export function StarterCatalogForm() {
  const [state, action] = useActionState(importStarterCatalog, initial);
  return (
    <form action={action} className="space-y-3">
      <FormMessage error={state.error} message={state.message} />
      <SubmitButton className="btn-primary" pendingText="Adding… this takes a minute">
        Load the starter catalog
      </SubmitButton>
    </form>
  );
}
