import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Firing logs are shown in the studio's local time. */
export const KILN_TZ = "America/Toronto";

/** How a kiln is controlled; a kiln can have several (e.g. switches and a sitter). */
export const KILN_CONTROLS = {
  switches: "Manual switches",
  sitter: "Kiln sitter",
  timer: "Backup timer",
  controller: "Digital controller",
  other: "Other",
} as const;
export type KilnControl = keyof typeof KILN_CONTROLS;

export const SWITCH_SETTINGS = ["Off", "Low", "Medium", "High"] as const;

export const CONE_RESULTS = {
  standing: "Standing (not reached)",
  starting: "Starting to bend",
  half: "Bent to 3 o'clock",
  touching: "Tip touching (reached)",
  over: "Flat or melted (over-fired)",
} as const;
export type ConeResult = keyof typeof CONE_RESULTS;

export const EVENT_LABELS = {
  start: "Started",
  switch: "Switch",
  temperature: "Temperature",
  vent: "Vent / peephole",
  note: "Note",
  shutoff: "Shut off",
} as const;
export type EventKind = keyof typeof EVENT_LABELS;

export type StudioKiln = {
  id: string;
  collection_id: string;
  name: string;
  kiln_type: string | null;
  controls: KilnControl[];
  switches: string[];
  elements_replaced_on: string | null;
  notes: string | null;
  retired: boolean;
};

const KILN = "id, collection_id, name, kiln_type, controls, switches, elements_replaced_on, notes, retired";

export async function studioKilns(collectionId: string): Promise<StudioKiln[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("studio_kilns").select(KILN).eq("collection_id", collectionId).order("retired").order("name");
  return (data ?? []) as StudioKiln[];
}

/** Fired loads per kiln: in all, and since its elements were last replaced. */
export async function kilnFiringCounts(kilns: StudioKiln[]): Promise<Record<string, { total: number; sinceElements: number }>> {
  if (!kilns.length) return {};
  const supabase = await createClient();
  const { data } = await supabase
    .from("kiln_loads")
    .select("kiln_id, fired_on")
    .in("kiln_id", kilns.map((k) => k.id))
    .eq("status", "fired")
    .limit(10000);
  const out: Record<string, { total: number; sinceElements: number }> = {};
  for (const k of kilns) out[k.id] = { total: 0, sinceElements: 0 };
  for (const r of data ?? []) {
    const k = kilns.find((x) => x.id === r.kiln_id);
    if (!k) continue;
    out[k.id].total++;
    if (!k.elements_replaced_on || (r.fired_on && r.fired_on >= k.elements_replaced_on)) out[k.id].sinceElements++;
  }
  return out;
}

export function kilnSummary(k: Pick<StudioKiln, "kiln_type" | "controls" | "switches">) {
  return [
    k.kiln_type && `${k.kiln_type.charAt(0).toUpperCase()}${k.kiln_type.slice(1)}`,
    k.controls.map((c) => KILN_CONTROLS[c]).join(" + "),
    k.switches.length ? `switches: ${k.switches.join(", ")}` : null,
  ].filter(Boolean).join(" · ");
}

// ---------------------------------------------------------------------------
// The firing log
// ---------------------------------------------------------------------------

export type LogEvent = {
  id: string;
  kind: EventKind;
  at: string;
  temperature: number | null;
  temperature_unit: "fahrenheit" | "celsius" | null;
  switch_name: string | null;
  switch_setting: string | null;
  note: string | null;
};

export type WitnessCone = { id: string; position: string | null; cone: string; result: ConeResult; note: string | null };
export type FiringPhoto = { id: string; url: string; caption: string | null };

export type FiringLog = {
  events: (LogEvent & { elapsed: number | null; rate: number | null })[];
  cones: WitnessCone[];
  photos: FiringPhoto[];
  started: string | null;
  shutoff: string | null;
  /** Minutes from start to shut-off (or to the last entry while it's still firing). */
  minutes: number | null;
  peak: { temperature: number; unit: "fahrenheit" | "celsius" } | null;
};

const toF = (t: number, unit: string | null) => (unit === "celsius" ? (t * 9) / 5 + 32 : t);

export async function firingLog(loadId: string): Promise<FiringLog> {
  const supabase = await createClient();
  const [{ data: ev }, { data: cones }, { data: photos }] = await Promise.all([
    supabase.from("kiln_load_events")
      .select("id, kind, at, temperature, temperature_unit, switch_name, switch_setting, note")
      .eq("load_id", loadId).order("at").order("created_at"),
    supabase.from("kiln_load_cones").select("id, position, cone, result, note").eq("load_id", loadId).order("created_at"),
    supabase.from("kiln_load_photos").select("id, url, caption").eq("load_id", loadId).order("created_at"),
  ]);
  const events = ((ev ?? []) as LogEvent[]).map((e) => ({ ...e, temperature: e.temperature === null ? null : Number(e.temperature) }));
  const started = events.find((e) => e.kind === "start")?.at ?? events[0]?.at ?? null;
  const shutoff = [...events].reverse().find((e) => e.kind === "shutoff")?.at ?? null;
  const t0 = started ? Date.parse(started) : null;

  // Degrees per hour since the previous reading, in the reading's own unit.
  let prev: { at: number; f: number } | null = null;
  let peak: FiringLog["peak"] = null;
  const withRates = events.map((e) => {
    const at = Date.parse(e.at);
    let rate: number | null = null;
    if (e.kind === "temperature" && e.temperature !== null) {
      const f = toF(e.temperature, e.temperature_unit);
      if (prev && at > prev.at) {
        const perHourF = ((f - prev.f) / (at - prev.at)) * 3_600_000;
        rate = Math.round(e.temperature_unit === "celsius" ? (perHourF * 5) / 9 : perHourF);
      }
      prev = { at, f };
      if (!peak || f > toF(peak.temperature, peak.unit)) peak = { temperature: e.temperature, unit: e.temperature_unit ?? "fahrenheit" };
    }
    return { ...e, elapsed: t0 !== null ? Math.round((at - t0) / 60000) : null, rate };
  });
  const end = shutoff ?? events.at(-1)?.at ?? null;
  return {
    events: withRates,
    cones: (cones ?? []) as WitnessCone[],
    photos: (photos ?? []) as FiringPhoto[],
    started,
    shutoff,
    minutes: started && end ? Math.max(0, Math.round((Date.parse(end) - Date.parse(started)) / 60000)) : null,
    peak,
  };
}

export function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h} h ${m.toString().padStart(2, "0")} min` : `${m} min`;
}

export function formatTime(iso: string, withDay = false) {
  return new Date(iso).toLocaleString("en-CA", {
    timeZone: KILN_TZ,
    hour: "numeric",
    minute: "2-digit",
    ...(withDay && { weekday: "short", month: "short", day: "numeric" }),
  });
}
