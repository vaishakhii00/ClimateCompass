/**
 * web/src/lib/api.ts
 * 
 * ClimateCompass (formerly ClimateAdapt-Comfort) v2 API Client.
 * Connects to the local FastAPI backend (http://localhost:8000),
 * with robust, deterministic client-side fallback using precomputed repository artifacts.
 * 
 * ZERO LIVE ENERGYPLUS RUNS.
 * STRICT HONESTY & EVIDENCE TRACEABILITY.
 */

import {
  CityKey,
  BuildingType,
  UserFeel,
  CoolingType,
  ClothingType,
  UserPriority,
  LocationMatchResponse,
  EvaluationPackagesResponse,
  PassivePackage,
  CostRangeEstimate
} from "@/types";
import { CITIES_DATA } from "./constants";
import { getCityApplicability, getCityBaselines } from "./metrics";

// Static reference baselines from data/processed/reference_results.csv
import paretoJodhpur from "@/data/pareto_Jodhpur.json";
import paretoMumbai from "@/data/pareto_Mumbai.json";
import paretoDelhi from "@/data/pareto_New_Delhi.json";
import paretoBengaluru from "@/data/pareto_Bengaluru.json";
import paretoShimla from "@/data/pareto_Shimla.json";
import geometryData from "@/data/geometry.json";
import cityComfortNorms from "@/data/city_comfort_norms.json";
import citiesJson from "@/data/cities.json";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";

const PARETO_BY_CITY: Record<CityKey, any[]> = {
  Jodhpur: paretoJodhpur,
  Mumbai: paretoMumbai,
  New_Delhi: paretoDelhi,
  Bengaluru: paretoBengaluru,
  Shimla: paretoShimla
};

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function getMonthlyOutdoorTa(city: CityKey): number[] {
  const summary = (cityComfortNorms as Record<string, { monthly_climate_summary?: Array<{ dry_bulb_mean: number }> }>)[city]?.monthly_climate_summary;
  if (!Array.isArray(summary)) return [];
  return summary.map((m) => Number(m.dry_bulb_mean));
}

function getCityComfortPref(city: CityKey): string {
  const norms = (cityComfortNorms as any)[city]?.occupant_preferences_db2;
  if (!norms || !norms.has_labelled_votes || !norms.tsv_distribution_pct) {
    return "not available (no labelled votes)";
  }
  const t = norms.tsv_distribution_pct;
  return `Neutral ${t.neutral}%, Cool ${t.cool}%, Warm ${t.warm}% (N=${norms.n_rows})`;
}

const AREA_AVERAGES: Record<CityKey, {
  usually_feel: string;
  hours_occupied: string;
  cooling_available: string;
  clothing_summer: string;
}> = {
  Jodhpur: {
    usually_feel: getCityComfortPref("Jodhpur"),
    hours_occupied: "24 h/day continuous (A-001)",
    cooling_available: "Passive cross-ventilation / fan",
    clothing_summer: "Light cotton (0.5 clo)"
  },
  Mumbai: {
    usually_feel: getCityComfortPref("Mumbai"),
    hours_occupied: "24 h/day continuous (A-001)",
    cooling_available: "Passive cross-ventilation / fan",
    clothing_summer: "Light breathable (0.5 clo)"
  },
  New_Delhi: {
    usually_feel: getCityComfortPref("New_Delhi"),
    hours_occupied: "24 h/day continuous (A-001)",
    cooling_available: "Passive cross-ventilation / fan",
    clothing_summer: "Seasonal: 0.5 clo summer / 1.0 clo winter"
  },
  Bengaluru: {
    usually_feel: getCityComfortPref("Bengaluru"),
    hours_occupied: "24 h/day continuous (A-001)",
    cooling_available: "Passive cross-ventilation / fan",
    clothing_summer: "Moderate casual (0.6 clo)"
  },
  Shimla: {
    usually_feel: getCityComfortPref("Shimla"),
    hours_occupied: "24 h/day continuous (A-001)",
    cooling_available: "Passive solar heating / natural ventilation",
    clothing_summer: "Layered woolens (1.0 clo winter / 0.8 clo summer)"
  }
};

export function haversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rEarth = 6371.0;
  const dLat = ((lat2 - lat1) * Math.PI) / 180.0;
  const dLon = ((lon2 - lon1) * Math.PI) / 180.0;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180.0) *
      Math.cos((lat2 * Math.PI) / 180.0) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2.0 * Math.atan2(Math.sqrt(a), Math.sqrt(1.0 - a));
  return Math.round(rEarth * c * 10) / 10;
}

// Material cost schedule in backend/data/costs/ is currently unfilled; do not fabricate INR figures.
export function estimateEnvelopeCost(_design: {
  roof_insulation_thickness: number;
  wall_insulation_thickness: number;
  roof_solar_absorptance: number;
  shading_depth: number;
  wwr: number;
}): CostRangeEstimate {
  return {
    status: "UNAVAILABLE",
    total_envelope_cost_inr: {
      min: null,
      max: null,
      central: null
    },
    cost_per_m2_carpet: {
      min: null,
      max: null,
      central: null
    },
    breakdown: {
      roof_insulation_inr: null,
      wall_insulation_inr: null,
      cool_roof_coating_inr: null,
      shading_louvers_inr: null,
      window_glazing_inr: null
    },
    schedule_source: "Cost data not included yet",
    notes: "Cost data not included yet (material cost schedule in backend/data/costs/ is unfilled)."
  };
}

export function computeComfortFitScore(
  discomfortPct: number,
  energyKwh: number,
  userFeel: UserFeel,
  cooling: CoolingType = "none"
): number {
  const comfortShare = Math.max(0, Math.min(100, 100 - discomfortPct));
  const feelWeight = userFeel === "too hot" ? 1.15 : userFeel === "too cold" ? 0.90 : 1.0;
  // Fans are free-running: zero active HVAC energy penalty
  const isFreeRunning = cooling === "none" || cooling === "fan";
  const energyPenalty = isFreeRunning ? 0 : Math.min(25, (energyKwh / 200) * 20);
  const score = Math.round(comfortShare * 0.85 * (2 - feelWeight) - energyPenalty + 15);
  return Math.max(10, Math.min(98, score));
}

// Fallback Package Builder using local JSON Pareto Fronts
function buildLocalPackages(
  city: CityKey,
  bldgType: BuildingType,
  userFeel: UserFeel,
  priority: UserPriority,
  futureClimate: boolean,
  hoursOccupied: number = 24,
  cooling: CoolingType = "none"
): EvaluationPackagesResponse {
  const paretoRows = PARETO_BY_CITY[city] || PARETO_BY_CITY["Jodhpur"];
  const cityInfo = CITIES_DATA[city];
  const areaAvg = AREA_AVERAGES[city];
  const outdoorTa = getMonthlyOutdoorTa(city);

  // Filter verified points from Pareto front
  const verifiedRows = paretoRows.filter(r => r.is_verified);
  const pool = verifiedRows.length > 0 ? verifiedRows : paretoRows;

  // 1. Lowest energy: min O2 (selection_role === "Best_O2" or lowest O2)
  const lowestEnergyRow =
    pool.find(r => r.selection_role === "Best_O2") ||
    [...pool].sort((a, b) => Number(a.verified_O2 ?? a.O2) - Number(b.verified_O2 ?? b.O2))[0];

  // 2. Balanced: Knee point
  const balancedRow =
    pool.find(r => r.selection_role === "Knee_Point") ||
    pool[Math.floor(pool.length / 2)];

  // 3. Lowest discomfort: min O1 (selection_role === "Best_O1_ml" or lowest O1_ml)
  const lowestDiscomfortRow =
    pool.find(r => r.selection_role === "Best_O1_ml") ||
    [...pool].sort((a, b) => Number(a.verified_O1_ml ?? a.O1_ml) - Number(b.verified_O1_ml ?? b.O1_ml))[0];

  function formatPackage(
    row: any,
    id: "pkg_budget" | "pkg_balanced" | "pkg_best_comfort",
    name: string,
    desc: string
  ): PassivePackage {
    const design = {
      roof_insulation_thickness: Number(row.roof_insulation_thickness || 0.05),
      wall_insulation_thickness: Number(row.wall_insulation_thickness || 0.03),
      roof_solar_absorptance: Number(row.roof_solar_absorptance || 0.4),
      wwr: Number(row.wwr || 0.15),
      orientation: Number(row.orientation || 0),
      shading_depth: Number(row.shading_depth || 0.5),
      ventilation_ach: Number(row.ventilation_ach || 6.0),
      wall_mass_class: (row.wall_mass_class || "medium") as "light" | "medium" | "heavy"
    };

    const costInfo = estimateEnvelopeCost(design);
    const discomfort = Math.round(Number(row.verified_O1_ml ?? row.O1_ml ?? 40.0) * 10) / 10;
    const mlDiscomfort = discomfort;
    const rawO2 = Number(row.verified_O2 ?? row.O2 ?? 50.0);
    const energy = Math.round(rawO2 * 10) / 10;
    const fitScore = computeComfortFitScore(discomfort, energy, userFeel, cooling);

    const roofMm = Math.round(design.roof_insulation_thickness * 1000);
    const wallMm = Math.round(design.wall_insulation_thickness * 1000);
    const wwrPct = Math.round(design.wwr > 1 ? design.wwr : design.wwr * 100);
    const carpetArea = geometryData.shelter_v1.carpet_area_m2; // 20.0 m2 (5m x 4m)
    const grossWallArea = geometryData.shelter_v1.gross_wall_area_m2; // 54.0 m2
    const windowArea = Math.round((grossWallArea * (wwrPct / 100)) * 10) / 10;
    const netWallArea = Math.round((grossWallArea - windowArea) * 10) / 10;

    const quantities = {
      roof_insulation_mm: roofMm,
      wall_insulation_mm: wallMm,
      roof_area_m2: carpetArea,
      wall_area_m2: netWallArea,
      wwr_pct: wwrPct,
      overhang_m: Math.round(design.shading_depth * 100) / 100,
      ventilation_ach: Math.round(design.ventilation_ach * 10) / 10,
      wall_mass: design.wall_mass_class
    };

    const materials = [
      `Roof: ${roofMm} mm Expanded Polystyrene (EPS) over ${carpetArea} m² roof slab`,
      `Roof Finish: Reflective high-SRI coating (absorptance: ${design.roof_solar_absorptance.toFixed(2)})`,
      `Exterior Walls: ${wallMm} mm mineral wool over ${netWallArea} m² net exterior wall area`,
      `Wall Construction: 200 mm ${design.wall_mass_class} mass masonry`,
      `Fenestration: ${wwrPct}% WWR (${windowArea} m² glazing) with ${design.shading_depth.toFixed(2)} m exterior overhang projection`,
      `Ventilation: Operable louvers providing ${design.ventilation_ach.toFixed(1)} ACH natural cross-ventilation`
    ];

    const hoursScored = Math.round(hoursOccupied * 365);
    const annualDiscomfortHours = Math.round(hoursScored * (discomfort / 100));

    const isVerifiedDirect = Boolean(row.is_verified || row.value_source === "energyplus");
    const valueSource: "energyplus" | "surrogate" = isVerifiedDirect ? "energyplus" : "surrogate";
    const badge = isVerifiedDirect ? "EnergyPlus verified" : "Estimated (Surrogate)";
    const isFreeRunning = cooling === "none" || cooling === "fan";

    return {
      id,
      name,
      description: desc,
      pareto_id: row.pareto_id || "P_VERIFIED",
      selection_role: row.selection_role || (id === "pkg_budget" ? "Best_O2" : id === "pkg_balanced" ? "Knee_Point" : "Best_O1_ml"),
      comfort_fit_score: fitScore,
      comfort_gain_vs_baseline_pts: Math.max(0, Math.round((getCityBaselines(city).r2.discomfort_ml_pct - discomfort) * 10) / 10),
      energy_reduction_pct: Math.max(
        0,
        Math.round(
          ((getCityBaselines(city).r2.energy_kwh_per_m2_yr - energy) /
            getCityBaselines(city).r2.energy_kwh_per_m2_yr) *
            1000
        ) / 10
      ),
      discomfort_pct: discomfort,
      ml_discomfort_pct: mlDiscomfort,
      annual_energy_kwh_per_m2: isFreeRunning ? 0.0 : energy,
      annual_discomfort_hours: annualDiscomfortHours,
      hours_scored: hoursScored,
      cooling_mode: (cooling === "AC" || cooling === "ac")
        ? "Active cooling (Ideal-loads HVAC)"
        : cooling === "fan"
        ? "Free-running (fan effect not yet modelled)"
        : "Free-running (0 HVAC energy)",
      is_verified: isVerifiedDirect,
      value_source: valueSource,
      badge: badge,
      o2_raw_pred: row.o2_raw_pred ?? row.pred_O2 ?? rawO2,
      o2_was_clipped: Boolean(row.o2_was_clipped ?? ((row.o2_raw_pred ?? row.pred_O2 ?? 0) < 0)),
      design_variables: design,
      quantities,
      materials_list: materials,
      cost_range: costInfo,
      monthly_performance: {
        months: MONTH_NAMES,
        outdoor_ta: outdoorTa,
        indoor_ta_baseline_r2: null,
        indoor_ta_recommended: null
      }
    };
  }

  const pkgBudget = formatPackage(
    lowestEnergyRow,
    "pkg_budget",
    "Lowest energy",
    "Minimizes active heating and cooling demand (min O2) on the verified Pareto front through envelope thermal protection."
  );

  const pkgBalanced = formatPackage(
    balancedRow,
    "pkg_balanced",
    "Balanced",
    "Pareto knee-point design offering the best balance between uncomfortable hours and active energy demand."
  );

  const pkgBestComfort = formatPackage(
    lowestDiscomfortRow,
    "pkg_best_comfort",
    "Lowest discomfort",
    "Minimizes annual uncomfortable hours (min O1) on the verified Pareto front with maximized thermal stability."
  );

  return {
    city,
    building_type: bldgType,
    climate_zone: cityInfo.zone,
    confidence_tier: cityInfo.confidence,
    confidence_reason: cityInfo.envelopeAlert || "Precomputed EnergyPlus surrogate prediction.",
    adaptive_validity: `${getCityApplicability(city).adaptive_validity_pct.toFixed(1)}%`,
    future_climate_applied: futureClimate,
    packages: {
      budget: pkgBudget,
      balanced: pkgBalanced,
      best_comfort: pkgBestComfort
    },
    area_average: areaAvg,
    user_comparison: {
      user_feel: userFeel,
      area_feel: areaAvg.usually_feel,
      user_occupied_hours: hoursOccupied,
      area_occupied_hours: areaAvg.hours_occupied,
      user_cooling: cooling,
      area_cooling: areaAvg.cooling_available
    },
    disclaimer: "Simulation-based estimate, not a measured result or a construction quote.",
    cost_disclaimer: "Cost data not included yet."
  };
}

// -----------------------------------------------------------------------------
// Exported API Client Functions
// -----------------------------------------------------------------------------

export async function matchLocation(query: string, lat?: number, lon?: number): Promise<LocationMatchResponse> {
  // Deterministic client-side matching across bundled station coordinates
  let targetLat = lat;
  let targetLon = lon;
  const qLower = query.toLowerCase().trim();

  if (targetLat === undefined || targetLon === undefined) {
    const matchedInDataset = citiesJson.find(
      (c) => qLower.includes(c.name.toLowerCase()) || qLower.includes(c.id.toLowerCase().replace("_", " "))
    );
    if (matchedInDataset) {
      targetLat = matchedInDataset.latitude;
      targetLon = matchedInDataset.longitude;
    } else if (qLower.includes("pune")) {
      targetLat = 18.5204; targetLon = 73.8567; // ~120 km from Mumbai
    } else if (qLower.includes("goa")) {
      targetLat = 15.2993; targetLon = 74.1240;
    } else if (qLower.includes("noida") || qLower.includes("gurgaon") || qLower.includes("gurugram")) {
      targetLat = 28.4595; targetLon = 77.0266;
    } else if (qLower.includes("mysore")) {
      targetLat = 12.2958; targetLon = 76.6394;
    } else if (qLower.includes("bangalore")) {
      const blr = citiesJson.find((c) => c.id === "Bengaluru");
      targetLat = blr?.latitude ?? 12.9716; targetLon = blr?.longitude ?? 77.5946;
    } else if (qLower.includes("manali")) {
      targetLat = 32.2432; targetLon = 77.1892;
    } else if (qLower.includes("dharamshala")) {
      targetLat = 32.2190; targetLon = 76.3234;
    } else if (qLower.includes("dehradun")) {
      targetLat = 30.3165; targetLon = 78.0322;
    } else {
      const defCity = citiesJson.find((c) => c.id === "Jodhpur");
      targetLat = defCity?.latitude ?? 26.2389; targetLon = defCity?.longitude ?? 73.0243;
    }
  }

  let minDistance = Infinity;
  let nearestCity: CityKey = "Jodhpur";

  (Object.keys(CITIES_DATA) as CityKey[]).forEach(cKey => {
    const [cLat, cLon] = CITIES_DATA[cKey].coordinates;
    const dist = haversineDistanceKm(targetLat!, targetLon!, cLat, cLon);
    if (dist < minDistance) {
      minDistance = dist;
      nearestCity = cKey;
    }
  });

  const isDirect = minDistance < 20.0;
  const notice = !isDirect
    ? `Nearest simulated climate station is ${CITIES_DATA[nearestCity].name} (${minDistance} km away). Local elevation and microclimate may cause differences.`
    : null;

  return {
    searched_query: query,
    matched_city_key: nearestCity,
    matched_city_name: CITIES_DATA[nearestCity].name,
    climate_zone: CITIES_DATA[nearestCity].zone,
    confidence_tier: CITIES_DATA[nearestCity].confidence,
    distance_km: minDistance,
    is_direct_station: isDirect,
    nearest_match_notice: notice,
    disclaimer: "Simulation-based estimate, not a measured result or a construction quote."
  };
}

export async function evaluateQuestionnaire(params: {
  city: CityKey;
  building_type: BuildingType;
  usually_feel: UserFeel;
  hours_occupied: number;
  has_cooling: CoolingType;
  summer_clothing: ClothingType;
  winter_clothing: ClothingType;
  priority: UserPriority;
  future_climate: boolean;
}): Promise<EvaluationPackagesResponse> {
  return buildLocalPackages(
    params.city,
    params.building_type,
    params.usually_feel,
    params.priority,
    params.future_climate,
    params.hours_occupied,
    params.has_cooling
  );
}

export async function downloadBuilderPdf(
  packageData: any,
  profile?: any,
  language: string = "en"
): Promise<void> {
  const payload = {
    package_data: packageData,
    profile: profile || null,
    language: language,
    project_title: "ClimateCompass — Passive Climate Design Specification"
  };

  const endpoints = [
    `${API_BASE}/export/pdf`,
    `${API_BASE}/v1/export/pdf`,
    "http://localhost:8000/api/v1/export/pdf",
    "http://localhost:8000/export/pdf"
  ];

  let res: Response | null = null;
  for (const ep of endpoints) {
    try {
      const attempt = await fetch(ep, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (attempt.ok) {
        res = attempt;
        break;
      }
    } catch {}
  }

  if (!res || !res.ok) {
    window.print();
    return;
  }

  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const cityName = packageData.city || "Design";
  const pkgName = packageData.name || packageData.package_name || "Package";
  a.download = `Passive_Specification_${cityName}_${pkgName}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
}

