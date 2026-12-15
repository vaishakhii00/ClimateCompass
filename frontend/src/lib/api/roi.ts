/**
 * frontend/src/lib/api/roi.ts
 *
 * Material contribution & indicative ROI helper for B2B Reports.
 *
 * STRICT HONESTY RULE (Decision D-025):
 * Person 1's `backend/data/costs/dsr_rates.json` currently has null rates (`RATE_IS_NULL`).
 * By default `allowDemoRates` is false and all INR fields remain null ("Cost data not included yet").
 * When the user explicitly enables Demo ROI Preview, clearly-badged mock indicative estimates
 * are returned so businesses can preview payback & ROI flows.
 *
 * // TODO(Person-1-API): Replace demo DSR & monthly indoor curve estimates once Person 1
 * populates `dsr_rates.json` and exports monthly EnergyPlus indoor temperatures.
 */

import shapSummary from "@/data/shap_summary.json";
import cityComfortNorms from "@/data/city_comfort_norms.json";
import { CityKey, PassivePackage } from "@/types";
import { BuildingDimensions } from "@/types/b2b";

export interface MaterialContributionRow {
  featureKey: string;
  materialLabel: string;
  shapSharePct: number;
  estimatedEnergySavingKwhM2: number;
  demoCostInr: number | null;
  costNote: string;
}

export interface MonthlyChartPoint {
  month: string;
  outdoorTa: number;
  baselineIndoorEst: number | null;
  optimizedIndoorEst: number | null;
}

const FEATURE_TO_MATERIAL: Record<string, string> = {
  roof_solar_absorptance: "Cool Roof Coating (SRI >= 104)",
  roof_insulation_thickness: "Roof Thermal Insulation (EPS / Mineral Wool)",
  wall_insulation_thickness: "Exterior Wall Insulation",
  wall_mass_class: "Masonry / Wall Thermal Mass",
  wwr: "Window-to-Wall Glazing Assembly",
  shading_depth: "Exterior Overhangs & Louvres",
  ventilation_ach: "Operable Cross-Ventilation Louvres",
  orientation: "Solar Orientation & Massing",
};

// TODO(Person-1-API): Replace with verified monthly indoor dry-bulb arrays from EnergyPlus output.
export function buildMonthlyChartSeries(
  city: CityKey,
  pkg: PassivePackage,
  includeDemoIndoorCurves: boolean
): MonthlyChartPoint[] {
  const norms = (cityComfortNorms as Record<string, { monthly_climate_summary?: Array<{ month_name?: string; dry_bulb_mean: number }> }>)[city];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const summary = norms?.monthly_climate_summary || [];

  return months.map((m, i) => {
    const outdoor = Number(summary[i]?.dry_bulb_mean ?? 26);
    if (!includeDemoIndoorCurves) {
      return {
        month: m,
        outdoorTa: Number(outdoor.toFixed(1)),
        baselineIndoorEst: null,
        optimizedIndoorEst: null,
      };
    }
    // Indicative demo-only delta showing envelope damping relative to outdoor mean
    const roofCoolBonus = pkg.design_variables.roof_solar_absorptance <= 0.4 ? 1.6 : 0.6;
    const insBonus = Math.min(1.8, (pkg.design_variables.roof_insulation_thickness / 150) * 1.4);
    const baseIndoor = Number((outdoor + 1.4).toFixed(1));
    const optIndoor = Number((baseIndoor - roofCoolBonus - insBonus).toFixed(1));
    return {
      month: m,
      outdoorTa: Number(outdoor.toFixed(1)),
      baselineIndoorEst: baseIndoor,
      optimizedIndoorEst: optIndoor,
    };
  });
}

export function buildMaterialBreakdown(
  city: CityKey,
  pkg: PassivePackage,
  dimensions: BuildingDimensions,
  baselineEnergyKwhM2: number,
  includeDemoCosts: boolean
): MaterialContributionRow[] {
  const citySurr = (shapSummary as any)?.surrogate_feature_importance?.[city]?.O2 as
    | Array<{ feature: string; importance: number }>
    | undefined;

  const fallbackWeights: Array<{ feature: string; importance: number }> = [
    { feature: "roof_solar_absorptance", importance: 0.28 },
    { feature: "roof_insulation_thickness", importance: 0.22 },
    { feature: "wall_insulation_thickness", importance: 0.16 },
    { feature: "shading_depth", importance: 0.14 },
    { feature: "wwr", importance: 0.10 },
    { feature: "wall_mass_class", importance: 0.05 },
    { feature: "ventilation_ach", importance: 0.03 },
    { feature: "orientation", importance: 0.02 },
  ];

  const rows = citySurr && citySurr.length > 0 ? citySurr : fallbackWeights;
  const totalImp = rows.reduce((s, r) => s + Number(r.importance || 0), 0) || 1;
  const totalSavedPerM2 = Math.max(0, baselineEnergyKwhM2 - pkg.annual_energy_kwh_per_m2);
  const floorArea = Math.max(20, dimensions.length_m * dimensions.width_m * dimensions.floors);

  // TODO(Person-1-API): Replace indicative demo unit costs with official CPWD DSR rates from backend/data/costs/dsr_rates.json
  const demoUnitRatesPerM2: Record<string, number> = {
    roof_solar_absorptance: 240,
    roof_insulation_thickness: 520,
    wall_insulation_thickness: 460,
    shading_depth: 310,
    wwr: 680,
    wall_mass_class: 180,
    ventilation_ach: 140,
    orientation: 0,
  };

  return rows.map((r) => {
    const share = (Number(r.importance || 0) / totalImp) * 100;
    const saved = (totalSavedPerM2 * share) / 100;
    const rate = demoUnitRatesPerM2[r.feature] ?? 200;
    return {
      featureKey: r.feature,
      materialLabel: FEATURE_TO_MATERIAL[r.feature] || r.feature,
      shapSharePct: Number(share.toFixed(1)),
      estimatedEnergySavingKwhM2: Number(saved.toFixed(1)),
      demoCostInr: includeDemoCosts ? Math.round(rate * floorArea) : null,
      costNote: includeDemoCosts
        ? "Demo indicative estimate (pending CPWD DSR)"
        : "Unpopulated in CPWD DSR (Decision D-025)",
    };
  });
}

export function computeDemoRoi(
  pkg: PassivePackage,
  baselineEnergyKwhM2: number,
  dimensions: BuildingDimensions,
  includeDemoCosts: boolean
): {
  status: "UNAVAILABLE" | "DEMO_ESTIMATE";
  capexMinInr: number | null;
  capexMaxInr: number | null;
  annualElectricitySavingsInr: number | null;
  paybackYears: number | null;
} {
  if (!includeDemoCosts) {
    return {
      status: "UNAVAILABLE",
      capexMinInr: null,
      capexMaxInr: null,
      annualElectricitySavingsInr: null,
      paybackYears: null,
    };
  }

  // TODO(Person-1-API): Replace with real CPWD DSR BOM estimate & tariff engine
  const area = Math.max(20, dimensions.length_m * dimensions.width_m * dimensions.floors);
  const pkgMultiplier = pkg.id === "pkg_budget" ? 1350 : pkg.id === "pkg_balanced" ? 1750 : 2250;
  const central = area * pkgMultiplier;
  const savedKwhPerYr = Math.max(12, baselineEnergyKwhM2 - pkg.annual_energy_kwh_per_m2) * area;
  const tariffInrPerKwh = 8.0; // Indicative commercial/residential India tariff
  const annualSavings = Math.round(savedKwhPerYr * tariffInrPerKwh);
  const payback = annualSavings > 0 ? Number((central / annualSavings).toFixed(1)) : null;

  return {
    status: "DEMO_ESTIMATE",
    capexMinInr: Math.round(central * 0.85),
    capexMaxInr: Math.round(central * 1.15),
    annualElectricitySavingsInr: annualSavings,
    paybackYears: payback,
  };
}
