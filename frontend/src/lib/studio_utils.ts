import { CITIES_DATA } from "./constants";
import { getParetoDesigns } from "./data";
import { clampDesignVariables, SAMPLER_BOUNDS } from "./design_params";
import { CityKey, DesignVariables, ParetoDesign } from "@/types";

export const SAVED_DESIGNS_STORAGE_KEY = "comfort_studio_saved_designs";
export const MAX_SAVED_DESIGNS = 5;
export const ESTIMATES_NOTICE =
  "Results are computer estimates to help you compare home designs, not exact site measurements or contractor quotes.";

export interface SavedStudioDesign {
  id: string;
  name: string;
  city: CityKey;
  variables: DesignVariables;
  savedAt: string;
}

export function loadSavedDesigns(): SavedStudioDesign[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SAVED_DESIGNS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.name === "string" && item.variables)
      .slice(0, MAX_SAVED_DESIGNS)
      .map((item) => ({
        id: String(item.id || `${item.name}-${item.savedAt || ""}`),
        name: item.name.trim() || "Saved design",
        city: item.city && item.city in CITIES_DATA ? (item.city as CityKey) : "Jodhpur",
        variables: clampDesignVariables(item.variables),
        savedAt: typeof item.savedAt === "string" ? item.savedAt : new Date().toISOString().slice(0, 10),
      }));
  } catch {
    return [];
  }
}

export function saveDesignLocally(
  name: string,
  city: CityKey,
  variables: DesignVariables
): { ok: boolean; designs: SavedStudioDesign[]; error?: string } {
  const cleanName = name.trim().slice(0, 48);
  if (!cleanName) {
    return { ok: false, designs: loadSavedDesigns(), error: "Please enter a name for this design." };
  }

  const current = loadSavedDesigns();
  const existingIdx = current.findIndex((d) => d.name.toLowerCase() === cleanName.toLowerCase());
  if (existingIdx === -1 && current.length >= MAX_SAVED_DESIGNS) {
    return {
      ok: false,
      designs: current,
      error: `You can save up to ${MAX_SAVED_DESIGNS} designs. Delete one to save a new design.`,
    };
  }

  const entry: SavedStudioDesign = {
    id: existingIdx >= 0
      ? current[existingIdx].id
      : `saved-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: cleanName,
    city,
    variables: clampDesignVariables(variables as unknown as Record<string, unknown>),
    savedAt: new Date().toISOString().slice(0, 10),
  };

  const next =
    existingIdx >= 0
      ? current.map((d, i) => (i === existingIdx ? entry : d))
      : [entry, ...current].slice(0, MAX_SAVED_DESIGNS);

  try {
    if (typeof window === "undefined") {
      return { ok: false, designs: current, error: "Browser storage is unavailable." };
    }
    window.localStorage.setItem(SAVED_DESIGNS_STORAGE_KEY, JSON.stringify(next));
    return { ok: true, designs: next };
  } catch {
    return { ok: false, designs: current, error: "Could not save locally (browser storage may be blocked)." };
  }
}

export function deleteSavedDesign(id: string): SavedStudioDesign[] {
  const next = loadSavedDesigns().filter((d) => d.id !== id);
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(SAVED_DESIGNS_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // Storage blocked: return filtered list for UI state
  }
  return next;
}

export function getRecommendedCityDesign(city: CityKey): ParetoDesign | null {
  try {
    const designs = getParetoDesigns(city);
    if (!Array.isArray(designs) || designs.length === 0) return null;
    const verified = designs.filter((d) => d.is_verified);
    const knee =
      verified.find((d) => d.preset_tag === "Balanced (Knee Point)") ||
      designs.find((d) => d.preset_tag === "Balanced (Knee Point)");
    return knee || verified[0] || designs[0] || null;
  } catch {
    return null;
  }
}

export function buildPlainTextSummary(params: {
  cityName: string;
  climateZone: string;
  design: DesignVariables;
  prediction: { O1_ml: number; O1_adapt: number; O2: number; warm_ml?: number | null; cool_ml?: number | null };
  dateStr?: string;
}): string {
  const date = params.dateStr || new Date().toISOString().slice(0, 10);
  const { design, prediction } = params;
  return [
    "ClimateCompass — Design Summary",
    `Date: ${date}`,
    `City: ${params.cityName} (${params.climateZone})`,
    "",
    "Design Settings:",
    `- Wall insulation thickness: ${design.wall_insulation_thickness} mm`,
    `- Wall mass class: ${design.wall_mass_class}`,
    `- Roof insulation thickness: ${design.roof_insulation_thickness} mm`,
    `- Roof solar absorptance: ${design.roof_solar_absorptance.toFixed(2)}`,
    `- Window-to-wall ratio (WWR): ${design.wwr}%`,
    `- Overhang shading depth: ${design.shading_depth.toFixed(2)} m`,
    `- Orientation: ${design.orientation} deg`,
    `- Natural ventilation rate: ${design.ventilation_ach.toFixed(1)} ACH`,
    "",
    "Estimated Results:",
    `- Discomfort hours (ML model): ${prediction.O1_ml}% of year`,
    `- Adaptive discomfort (ASHRAE 55): ${prediction.O1_adapt}% of year`,
    `- Heating & cooling energy: ${prediction.O2.toFixed(1)} kWh/m2/yr`,
    "",
    `Notice: ${ESTIMATES_NOTICE}`,
  ].join("\n");
}

export function buildCsvSummary(params: {
  cityName: string;
  climateZone: string;
  design: DesignVariables;
  prediction: { O1_ml: number; O1_adapt: number; O2: number; warm_ml?: number | null; cool_ml?: number | null };
  dateStr?: string;
}): string {
  const date = params.dateStr || new Date().toISOString().slice(0, 10);
  const { design, prediction } = params;
  const rows: Array<[string, string, string]> = [
    ["Field", "Value", "Unit / Note"],
    ["Date", date, "YYYY-MM-DD"],
    ["City", params.cityName, params.climateZone],
    ["Wall insulation thickness", String(design.wall_insulation_thickness), "mm"],
    ["Wall mass class", design.wall_mass_class, "light/medium/heavy"],
    ["Roof insulation thickness", String(design.roof_insulation_thickness), "mm"],
    ["Roof solar absorptance", design.roof_solar_absorptance.toFixed(2), "0.30-0.90"],
    ["Window-to-wall ratio", String(design.wwr), "%"],
    ["Overhang shading depth", design.shading_depth.toFixed(2), "m"],
    ["Orientation", String(design.orientation), "deg"],
    ["Natural ventilation rate", design.ventilation_ach.toFixed(1), "ACH"],
    ["Discomfort hours (ML)", String(prediction.O1_ml), "% of year"],
    ["Adaptive discomfort", String(prediction.O1_adapt), "% of year"],
    ["Heating & cooling energy", prediction.O2.toFixed(1), "kWh/m2/yr"],
    ["Notice", ESTIMATES_NOTICE, "Computer estimate"],
  ];
  return rows.map((r) => r.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(",")).join("\n");
}

export function buildShareSearchParams(city: CityKey, design: DesignVariables): URLSearchParams {
  // Intentionally encodes ONLY city + 8 design variables (no survey answers)
  return new URLSearchParams({
    city,
    roof_ins: String(design.roof_insulation_thickness),
    wall_ins: String(design.wall_insulation_thickness),
    mass: design.wall_mass_class,
    absorp: design.roof_solar_absorptance.toFixed(2),
    wwr: String(design.wwr),
    orient: String(design.orientation),
    shading: design.shading_depth.toFixed(2),
    vent: design.ventilation_ach.toFixed(1),
  });
}

export function parseAndValidateShareUrl(rawParams: Record<string, string>): {
  city: CityKey;
  design: DesignVariables;
  issues: string[];
} {
  const issues: string[] = [];
  const rawCity = rawParams.city;
  let city: CityKey = "Jodhpur";

  if (rawCity !== undefined) {
    if (rawCity in CITIES_DATA) {
      city = rawCity as CityKey;
    } else {
      issues.push(`City "${rawCity}" is unavailable in the studio estimator (switched to Jodhpur).`);
    }
  }

  const checkNum = (
    key: string,
    label: string,
    min: number,
    max: number,
    allowFractionToPct = false
  ) => {
    const valStr = rawParams[key];
    if (valStr === undefined) return;
    let num = Number(valStr);
    if (!Number.isFinite(num)) {
      issues.push(`${label} ("${valStr}") was invalid and reset to safe bounds.`);
      return;
    }
    if (allowFractionToPct && num > 0 && num < 1.0) {
      num = num * 100;
    }
    if (num < min || num > max) {
      issues.push(`${label} (${valStr}) was outside ${min}–${max} and clamped to allowed limits.`);
    }
  };

  checkNum("roof_ins", "Roof insulation", SAMPLER_BOUNDS.roof_insulation_thickness.min, SAMPLER_BOUNDS.roof_insulation_thickness.max);
  checkNum("wall_ins", "Wall insulation", SAMPLER_BOUNDS.wall_insulation_thickness.min, SAMPLER_BOUNDS.wall_insulation_thickness.max);
  checkNum("absorp", "Roof solar absorptance", SAMPLER_BOUNDS.roof_solar_absorptance.min, SAMPLER_BOUNDS.roof_solar_absorptance.max);
  checkNum("wwr", "Window-to-wall ratio", SAMPLER_BOUNDS.wwr.min, SAMPLER_BOUNDS.wwr.max, true);
  checkNum("orient", "Orientation", SAMPLER_BOUNDS.orientation.min, SAMPLER_BOUNDS.orientation.max);
  checkNum("shading", "Overhang shading", SAMPLER_BOUNDS.shading_depth.min, SAMPLER_BOUNDS.shading_depth.max);
  checkNum("vent", "Ventilation rate", SAMPLER_BOUNDS.ventilation_ach.min, SAMPLER_BOUNDS.ventilation_ach.max);

  if (rawParams.mass !== undefined) {
    const m = rawParams.mass.toLowerCase();
    if (!(SAMPLER_BOUNDS.wall_mass_class as readonly string[]).includes(m)) {
      issues.push(`Wall mass ("${rawParams.mass}") was invalid and reset to medium.`);
    }
  }

  const safeParams: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawParams)) {
    // Clamp NaN strings cleanly by dropping non-numeric values before clampDesignVariables
    if (["roof_ins", "wall_ins", "absorp", "wwr", "orient", "shading", "vent"].includes(k)) {
      if (Number.isFinite(Number(v))) safeParams[k] = v;
    } else if (k === "mass") {
      safeParams[k] = v;
    }
  }

  return {
    city,
    design: clampDesignVariables(safeParams),
    issues,
  };
}
