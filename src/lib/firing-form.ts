import "server-only";
import { CONES } from "@/lib/catalog";
import { ATMOSPHERES, KILN_TYPES } from "@/lib/project-options";

export type FiringRow = {
  firing_type: "bisque" | "glaze";
  cone: string | null;
  temperature: number | null;
  temperature_unit: "fahrenheit" | "celsius" | null;
  atmosphere: string | null;
  kiln_type: string | null;
  schedule_notes: string | null;
};

function pick<T extends string>(formData: FormData, key: string, options: readonly T[]): T | null {
  const v = String(formData.get(key) ?? "");
  return (options as readonly string[]).includes(v) ? (v as T) : null;
}

/** Reads the shared firing fields (type, cone or temperature, atmosphere, kiln, schedule), or an error message. */
export function parseFiring(formData: FormData): FiringRow | string {
  const firing_type = pick(formData, "firing_type", ["bisque", "glaze"] as const);
  if (!firing_type) return "Was it a bisque or a glaze firing?";
  const cone = pick(formData, "cone", CONES);
  const tempRaw = String(formData.get("temperature") ?? "").trim();
  const temperature = tempRaw ? Math.round(Number(tempRaw)) : null;
  if (temperature !== null && !(temperature >= 100 && temperature <= 3000)) return "That temperature doesn't look right.";
  if (!cone && temperature === null) return "Add the cone or the temperature it was fired to.";
  return {
    firing_type,
    cone,
    temperature,
    temperature_unit:
      temperature === null ? null : pick(formData, "temperature_unit", ["fahrenheit", "celsius"] as const) ?? "fahrenheit",
    atmosphere: pick(formData, "atmosphere", ATMOSPHERES),
    kiln_type: pick(formData, "kiln_type", KILN_TYPES),
    schedule_notes: String(formData.get("schedule_notes") ?? "").trim().slice(0, 1000) || null,
  };
}
