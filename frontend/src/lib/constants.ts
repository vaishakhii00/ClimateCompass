import { CityInfo, CityKey, DesignVariables } from "../types";
import citiesJson from "../data/cities.json";
import applicabilityJson from "../data/applicability.json";
import cityComfortNormsJson from "../data/city_comfort_norms.json";
import projectMetaJson from "../data/project_meta.json";

type FlagshipJsonRow = {
  id: string;
  name: string;
  zone: string;
  latitude: number;
  longitude: number;
  elevation_m: number | null;
  epw_file: string | null;
  description: string;
  confidence: "Medium" | "Low" | null;
  spearman: number | null;
  confidenceNote?: string;
};

const META_BY_KEY: Record<CityKey, { climateCode: string }> = {
  Jodhpur: { climateCode: "BWh" },
  Mumbai: { climateCode: "Aw" },
  New_Delhi: { climateCode: "Cwa" },
  Bengaluru: { climateCode: "Cwb/Aw" },
  Shimla: { climateCode: "Cwb" },
};

const CITIES_BY_ID = new Map(
  (citiesJson as FlagshipJsonRow[]).map((c) => [c.id, c])
);

const APPLICABILITY_BY_CITY = new Map(
  (
    applicabilityJson as Array<{
      city: string;
      zone: string;
      all_features_in_envelope_pct: number;
      adaptive_90_valid_pct: number;
    }>
  ).map((a) => [a.city, a])
);

const NORMS = cityComfortNormsJson as Record<
  string,
  {
    occupant_preferences_db2?: { n_rows?: number; has_labelled_votes?: boolean };
  }
>;

function buildFlagshipCityInfo(city: CityKey): CityInfo {
  const row = CITIES_BY_ID.get(city);
  const app = APPLICABILITY_BY_CITY.get(city);
  const norms = NORMS[city];

  if (!row || !app) {
    throw new Error(`Missing source JSON metadata for flagship city: ${city}`);
  }

  let envelopeAlert = row.confidenceNote || "";
  if (city === "Mumbai") {
    envelopeAlert = `${row.confidenceNote || ""} (${app.all_features_in_envelope_pct.toFixed(1)}% within DB II feature envelope).`.trim();
  } else if (city === "Shimla") {
    const nRows = norms?.occupant_preferences_db2?.n_rows ?? 0;
    envelopeAlert = `Extrapolation regime: ${nRows} DB II records in Shimla lacked sensation votes; ${app.adaptive_90_valid_pct.toFixed(2)}% of hours fall within Adaptive 90% limits.`;
  } else if (city === "Bengaluru") {
    envelopeAlert = `${row.confidenceNote || ""} (${app.adaptive_90_valid_pct.toFixed(0)}% Adaptive 90% validity).`.trim();
  }

  return {
    key: city,
    name: row.name,
    zone: app.zone,
    climateCode: META_BY_KEY[city].climateCode,
    epw: row.epw_file || "",
    confidence: row.confidence === "Medium" ? "Medium" : "Low",
    spearman: row.spearman ?? 0,
    coordinates: [row.latitude, row.longitude],
    description: row.description,
    elevation:
      row.elevation_m != null
        ? `${Math.round(row.elevation_m).toLocaleString("en-US")} m`
        : "Not available",
    envelopeAlert,
  };
}

export const CITIES_DATA: Record<CityKey, CityInfo> = {
  Jodhpur: buildFlagshipCityInfo("Jodhpur"),
  Mumbai: buildFlagshipCityInfo("Mumbai"),
  New_Delhi: buildFlagshipCityInfo("New_Delhi"),
  Bengaluru: buildFlagshipCityInfo("Bengaluru"),
  Shimla: buildFlagshipCityInfo("Shimla"),
};

function getMetaVarDefault(id: string): unknown {
  return projectMetaJson.design_variables.find((v) => v.id === id)?.default;
}

const rawRoofDef = Number(getMetaVarDefault("roof_insulation_thickness") ?? 50);
const rawWallDef = Number(getMetaVarDefault("wall_insulation_thickness") ?? 50);

export const DEFAULT_DESIGN: DesignVariables = {
  roof_insulation_thickness: Math.round(rawRoofDef / 25) * 25,
  wall_insulation_thickness: Math.round(rawWallDef / 25) * 25,
  wall_mass_class: String(getMetaVarDefault("wall_mass_class") ?? "medium") as
    | "light"
    | "medium"
    | "heavy",
  roof_solar_absorptance: Number(getMetaVarDefault("roof_solar_absorptance") ?? 0.5),
  wwr: Number(getMetaVarDefault("wwr") ?? 15),
  orientation: Number(getMetaVarDefault("orientation") ?? 0),
  shading_depth: Math.max(0.3, Number(getMetaVarDefault("shading_depth") ?? 0.4)),
  ventilation_ach: Number(getMetaVarDefault("ventilation_ach") ?? 5.0),
};

export const COLOR_PALETTE = {
  bg: "var(--bg)",
  surface: "var(--surface)",
  surface2: "var(--surface-2)",
  line: "var(--line)",
  ink: "var(--ink)",
  ink2: "var(--ink-2)",
  primary: "var(--primary)",
  link: "var(--link)",
  good: "var(--good)",
  warn: "var(--warn)",
  bad: "var(--bad)",
  cool: "var(--cool)",
  hot: "var(--hot)",
};

export const PIPELINE_CONSTANTS = {
  ENERGYPLUS_VERSION: "26.2.0",
  SEED: 42,
  TOTAL_SIMULATIONS: projectMetaJson.kpis.total_simulations,
  COMPLETED_SIMULATIONS:
    (projectMetaJson.kpis as { completed_simulations?: number }).completed_simulations ??
    projectMetaJson.kpis.valid_paired_designs * 2,
  TOTAL_SURVEY_VOTES: projectMetaJson.kpis.survey_records,
  COMPLETE_CASES: projectMetaJson.kpis.clean_complete_case,
};
