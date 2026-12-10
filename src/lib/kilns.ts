import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Firing logs are shown in the studio's local time. */
export const KILN_TZ = "America/Toronto";

/** How a kiln is controlled; a kiln can have several (e.g. switches and a sitter). */
export const KILN_CONTROLS = {
  switches: "Manual switches or dials",
  sitter: "Kiln sitter",
  timer: "Backup timer",
  controller: "Digital controller",
  other: "Other",
} as const;
export type KilnControl = keyof typeof KILN_CONTROLS;

/** How full a load was: 10% steps. */
export const FULLNESS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100] as const;
export function fullnessLabel(n: number) {
  const word = ({ 25: "a quarter", 50: "half", 75: "three quarters", 100: "full" } as Record<number, string>)[n];
  return n === 100 ? "Full" : `${n}% full${word ? ` (${word})` : ""}`;
}

export const SWITCH_SETTINGS = ["Off", "Low", "Medium", "High"] as const;

/** How a manual kiln's switches work. */
export const SWITCH_KINDS = { on_off: "On/off switches", dial: "Dials with settings" } as const;
export type SwitchKind = keyof typeof SWITCH_KINDS;

/** What a switch can be set to on this kiln, for the firing log. */
export function switchSettings(k: Pick<StudioKiln, "switch_kind" | "dial_settings"> | null): string[] {
  if (k?.switch_kind === "on_off") return ["On", "Off"];
  if (k?.switch_kind === "dial" && k.dial_settings.length) return ["Off", ...k.dial_settings];
  return [...SWITCH_SETTINGS];
}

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
  switch_kind: SwitchKind | null;
  dial_settings: string[];
  elements_replaced_on: string | null;
  notes: string | null;
  retired: boolean;
};

const KILN = "id, collection_id, name, kiln_type, controls, switches, switch_kind, dial_settings, elements_replaced_on, notes, retired";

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
    // A load that wasn't a real firing doesn't count; one ended early does (the kiln ran).
    .or("stats_excluded.is.null,stats_excluded.neq.not_real")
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

export function kilnSummary(k: Pick<StudioKiln, "kiln_type" | "controls" | "switches" | "switch_kind" | "dial_settings">) {
  const n = k.switches.length;
  const what = k.switch_kind === "dial" ? (n === 1 ? "dial" : "dials") : k.switch_kind === "on_off" ? (n === 1 ? "on/off switch" : "on/off switches") : "switches";
  return [
    k.kiln_type && `${k.kiln_type.charAt(0).toUpperCase()}${k.kiln_type.slice(1)}`,
    k.controls.map((c) => KILN_CONTROLS[c]).join(" + "),
    n ? (k.switch_kind ? `${n} ${what}: ${k.switches.join(", ")}` : `switches: ${k.switches.join(", ")}`) : null,
    k.switch_kind === "dial" && k.dial_settings.length ? `settings: ${k.dial_settings.join(", ")}` : null,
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
  /** Only the day is known (e.g. a kiln sitter that dropped overnight). */
  time_unknown: boolean;
};

export type WitnessCone = { id: string; position: string | null; cone: string; result: ConeResult; note: string | null };
export type FiringPhoto = { id: string; url: string; caption: string | null };

export type FiringLog = {
  events: (LogEvent & { elapsed: number | null; rate: number | null })[];
  cones: WitnessCone[];
  photos: FiringPhoto[];
  started: string | null;
  shutoff: string | null;
  /** The shut-off's day is known but not its time. */
  shutoffTimeUnknown: boolean;
  /** Minutes from start to shut-off (or to the last entry while it's still firing). */
  minutes: number | null;
  /** When the shut-off time isn't known: minutes is only up to the last timed entry. */
  minutesAtLeast: boolean;
  peak: { temperature: number; unit: "fahrenheit" | "celsius" } | null;
};

const toF = (t: number, unit: string | null) => (unit === "celsius" ? (t * 9) / 5 + 32 : t);

export async function firingLog(loadId: string): Promise<FiringLog> {
  const supabase = await createClient();
  const [{ data: ev }, { data: cones }, { data: photos }] = await Promise.all([
    supabase.from("kiln_load_events")
      .select("id, kind, at, temperature, temperature_unit, switch_name, switch_setting, note, time_unknown")
      .eq("load_id", loadId).order("at").order("created_at"),
    supabase.from("kiln_load_cones").select("id, position, cone, result, note").eq("load_id", loadId).order("created_at"),
    supabase.from("kiln_load_photos").select("id, url, caption").eq("load_id", loadId).order("created_at"),
  ]);
  const events = ((ev ?? []) as LogEvent[]).map((e) => ({ ...e, temperature: e.temperature === null ? null : Number(e.temperature) }));
  const started = events.find((e) => e.kind === "start")?.at ?? events[0]?.at ?? null;
  const shutoffEvent = [...events].reverse().find((e) => e.kind === "shutoff") ?? null;
  const shutoff = shutoffEvent?.at ?? null;
  const timed = events.filter((e) => !e.time_unknown);
  const t0 = started ? Date.parse(started) : null;

  // Degrees per hour since the previous reading, in the reading's own unit.
  let prev: { at: number; f: number } | null = null;
  let peak: FiringLog["peak"] = null;
  const withRates = events.map((e) => {
    const at = Date.parse(e.at);
    let rate: number | null = null;
    if (e.time_unknown) return { ...e, elapsed: null, rate: null };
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
  const endUnknown = !!shutoffEvent?.time_unknown;
  const end = endUnknown ? (timed.at(-1)?.at ?? null) : (shutoff ?? events.at(-1)?.at ?? null);
  return {
    events: withRates,
    cones: (cones ?? []) as WitnessCone[],
    photos: (photos ?? []) as FiringPhoto[],
    started,
    shutoff,
    shutoffTimeUnknown: endUnknown,
    minutesAtLeast: endUnknown,
    minutes: started && end ? Math.max(0, Math.round((Date.parse(end) - Date.parse(started)) / 60000)) : null,
    peak,
  };
}

export function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h} h ${m.toString().padStart(2, "0")} min` : `${m} min`;
}

export function formatDay(iso: string) {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: KILN_TZ, weekday: "short", month: "short", day: "numeric" });
}

export function formatTime(iso: string, withDay = false) {
  return new Date(iso).toLocaleString("en-CA", {
    timeZone: KILN_TZ,
    hour: "numeric",
    minute: "2-digit",
    ...(withDay && { weekday: "short", month: "short", day: "numeric" }),
  });
}

// ---------------------------------------------------------------------------
// Kiln health: how each firing went, firing after firing
// ---------------------------------------------------------------------------

export type Unit = "fahrenheit" | "celsius";
export const fromF = (f: number, unit: Unit) => (unit === "celsius" ? ((f - 32) * 5) / 9 : f);
/** A rate of change (degrees per hour) in the given unit. */
export const rateIn = (perHourF: number, unit: Unit) => (unit === "celsius" ? (perHourF * 5) / 9 : perHourF);
export const unitSign = (unit: Unit) => (unit === "celsius" ? "°C" : "°F");

export type FiringStat = {
  id: string;
  name: string;
  fired_on: string;
  firing_type: "bisque" | "glaze";
  cone: string | null;
  /** Average climb from the first reading to the peak, °F per hour. */
  rateF: number | null;
  peakF: number | null;
  /** Start to peak, in minutes. */
  toPeak: number | null;
  /** Start to shut-off, in minutes (only when both times are known). */
  minutes: number | null;
  afterElements: boolean;
  /** Left out of the trend and averages (ended early, or not a real firing). */
  excluded: "ended_early" | "not_real" | null;
};

export type KilnHealth = {
  firings: FiringStat[];
  unit: Unit;
  /** What the trend says, if there's enough to say anything. */
  verdict: { level: "ok" | "watch" | "unknown"; text: string };
};

/** Each kiln's fired loads with what their logs say: heating rate, peak, firing time. */
export async function kilnHealth(kilns: StudioKiln[]): Promise<Record<string, KilnHealth>> {
  if (!kilns.length) return {};
  const supabase = await createClient();
  const { data: loads } = await supabase
    .from("kiln_loads")
    .select("id, name, kiln_id, firing_type, cone, fired_on, stats_excluded")
    .in("kiln_id", kilns.map((k) => k.id))
    .eq("status", "fired")
    .order("fired_on")
    .limit(2000);
  const ids = (loads ?? []).map((l) => l.id);
  const { data: events } = ids.length
    ? await supabase
        .from("kiln_load_events")
        .select("load_id, kind, at, temperature, temperature_unit, time_unknown")
        .in("load_id", ids)
        .order("at")
        .limit(50000)
    : { data: [] };
  type Ev = { load_id: string; kind: string; at: string; temperature: number | null; temperature_unit: Unit | null; time_unknown: boolean };
  const byLoad = new Map<string, Ev[]>();
  for (const e of (events ?? []) as Ev[]) byLoad.set(e.load_id, [...(byLoad.get(e.load_id) ?? []), e]);

  const out: Record<string, KilnHealth> = {};
  for (const k of kilns) {
    const units: Record<Unit, number> = { fahrenheit: 0, celsius: 0 };
    const firings: FiringStat[] = [];
    for (const l of (loads ?? []).filter((x) => x.kiln_id === k.id && x.fired_on)) {
      const evs = (byLoad.get(l.id) ?? []).filter((e) => !e.time_unknown);
      const readings = evs
        .filter((e) => e.temperature !== null)
        .map((e) => {
          if (e.temperature_unit) units[e.temperature_unit]++;
          return { at: Date.parse(e.at), f: toF(Number(e.temperature), e.temperature_unit) };
        });
      const start = Date.parse((evs.find((e) => e.kind === "start") ?? evs[0])?.at ?? "") || null;
      const shut = evs.findLast((e) => e.kind === "shutoff");
      const peak = readings.reduce<{ at: number; f: number } | null>((p, r) => (!p || r.f > p.f ? r : p), null);
      const first = readings[0];
      const hours = peak && first ? (peak.at - first.at) / 3_600_000 : 0;
      firings.push({
        id: l.id,
        name: l.name,
        fired_on: l.fired_on!,
        firing_type: l.firing_type,
        cone: l.cone,
        rateF: peak && first && hours >= 0.5 && peak.f > first.f ? Math.round((peak.f - first.f) / hours) : null,
        peakF: peak ? Math.round(peak.f) : null,
        toPeak: peak && start ? Math.round((peak.at - start) / 60000) : null,
        minutes: start && shut ? Math.max(0, Math.round((Date.parse(shut.at) - start) / 60000)) : null,
        afterElements: !k.elements_replaced_on || l.fired_on! >= k.elements_replaced_on,
        excluded: l.stats_excluded ?? null,
      });
    }
    out[k.id] = { firings, unit: units.celsius > units.fahrenheit ? "celsius" : "fahrenheit", verdict: verdict(firings) };
  }
  return out;
}

/**
 * Worn elements heat more slowly. Compare the latest firings' heating rate with
 * the first ones since the elements were replaced, firing type by firing type.
 */
function verdict(firings: FiringStat[]): KilnHealth["verdict"] {
  const notes: string[] = [];
  let watch = false;
  for (const type of ["glaze", "bisque"] as const) {
    const rated = firings.filter((f) => f.firing_type === type && f.afterElements && f.rateF !== null && !f.excluded);
    if (rated.length < 6) continue;
    const avg = (xs: FiringStat[]) => xs.reduce((s, f) => s + f.rateF!, 0) / xs.length;
    const early = avg(rated.slice(0, 3));
    const late = avg(rated.slice(-3));
    const change = Math.round(((late - early) / early) * 100);
    if (change <= -15) {
      watch = true;
      notes.push(`${type === "glaze" ? "Glaze" : "Bisque"} firings are heating ${-change}% slower than when the elements were new. The elements may be wearing out: worth checking them.`);
    } else {
      notes.push(`${type === "glaze" ? "Glaze" : "Bisque"} firings are heating about as fast as when the elements were new (${change > 0 ? "+" : ""}${change}%).`);
    }
  }
  if (!notes.length) {
    return { level: "unknown", text: "Log temperatures in at least 6 firings of the same kind (since the elements were replaced) to see a trend." };
  }
  return { level: watch ? "watch" : "ok", text: notes.join(" ") };
}
