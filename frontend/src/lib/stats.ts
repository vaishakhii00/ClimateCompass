/**
 * frontend/src/lib/stats.ts
 *
 * Single computed statistics & dataset introspection module.
 * All site counts, totals, SHAP attributions, and leaderboard rows are computed
 * directly from frontend/src/data/*.json rather than typed by hand.
 */

import citiesJson from "../data/cities.json";
import results30CitiesJson from "../data/results_30_cities.json";
import projectMetaJson from "../data/project_meta.json";
import s3EvaluationJson from "../data/s3_evaluation.json";
import cityComfortNormsJson from "../data/city_comfort_norms.json";
import applicabilityJson from "../data/applicability.json";
import surrogateMetricsJson from "../data/surrogate_metrics.json";
import modelsLeaderboardJson from "../data/models_leaderboard.json";
import shapSummaryJson from "../data/shap_summary.json";
import materialsJson from "../data/materials.json";
import geometryJson from "../data/geometry.json";
import referenceResultsJson from "../data/reference_results.json";
import table2Json from "../data/table2_flagship_robustness.json";
import table3Json from "../data/table3_spearman_rho.json";
import table4Json from "../data/table4_reference_vs_optimized.json";
import table5Json from "../data/table5_weather_provenance.json";
import indiaMapSoiJson from "../data/india_map_soi.json";
import paretoBengaluru from "../data/pareto_Bengaluru.json";
import paretoJodhpur from "../data/pareto_Jodhpur.json";
import paretoMumbai from "../data/pareto_Mumbai.json";
import paretoNewDelhi from "../data/pareto_New_Delhi.json";
import paretoShimla from "../data/pareto_Shimla.json";

export interface ModelLeaderboardRow {
  key: string;
  name: string;
  type: string;
  cvF1: number;
  holdoutF1: number;
  ci: string;
  status: string;
}

export interface DataSourceCatalogEntry {
  id: string;
  file: string;
  backendOrigin: string;
  recordCount: string;
  contains: string;
}

export function getSiteStats() {
  const cities = citiesJson as Array<{
    id: string;
    name: string;
    isExistingFlagship: boolean;
    hasDetailedData: boolean;
    confidence: string | null;
    zone_source?: string;
    spearman: number | null;
  }>;

  const norms = cityComfortNormsJson as Record<
    string,
    {
      city: string;
      occupant_preferences_db2?: {
        has_labelled_votes?: boolean;
        n_rows?: number;
        n_buildings?: number;
      };
    }
  >;

  const totalCities = cities.length;
  const flagshipCitiesCount = cities.filter((c) => c.isExistingFlagship).length;
  const batchCitiesCount = cities.filter((c) => !c.isExistingFlagship).length;

  const surveyCitiesWithVotes = Object.values(norms).filter(
    (entry) => entry.occupant_preferences_db2?.has_labelled_votes === true
  );
  const surveyCitiesWithoutVotes = Object.values(norms)
    .filter((entry) => entry.occupant_preferences_db2?.has_labelled_votes === false)
    .map((entry) => entry.city);

  const lowConfidenceCount = cities.filter((c) => c.confidence === "Low").length;
  const mediumConfidenceCount = cities.filter((c) => c.confidence === "Medium").length;
  const assumedZoneCount = cities.filter((c) => c.zone_source === "ASSUMED").length;

  const kpis = projectMetaJson.kpis as {
    survey_records: number;
    clean_complete_case: number;
    total_simulations: number;
    completed_simulations?: number;
    valid_paired_designs: number;
    surrogate_models: number;
    pareto_designs: number;
    verified_in_energyplus: number;
  };

  const totalSimulations = kpis.total_simulations;
  const completedSimulations = kpis.completed_simulations ?? kpis.valid_paired_designs * 2;
  const completionPct = Number(((completedSimulations / totalSimulations) * 100).toFixed(2));
  const validPairedDesigns = kpis.valid_paired_designs;

  const s3Rows = s3EvaluationJson as Array<{
    city: string;
    s3_status: string;
    n_designs_beating_both: number;
  }>;
  const verifiedBeatingBoth = s3Rows.reduce((sum, row) => sum + row.n_designs_beating_both, 0);
  const verifiedDesignsTotal = kpis.verified_in_energyplus;

  const appRows = applicabilityJson as Array<{
    city: string;
    n_hourly_samples: number;
    spearman: number;
    adaptive_90_valid_pct: number;
  }>;
  const hourlyRecordsTotal = appRows.reduce((sum, row) => sum + row.n_hourly_samples, 0);
  const hourlyRecordsMillions = (hourlyRecordsTotal / 1_000_000).toFixed(2);

  const surrRows = surrogateMetricsJson as Array<{
    city: string;
    target: string;
    r2: number;
    mae: number;
    nmae_pct: number;
    s2_status: string;
  }>;
  const r2Threshold = 0.95;
  const surrogateTotal = surrRows.length;
  const surrogatePassing = surrRows.filter((m) => m.r2 >= r2Threshold).length;
  const surrogateFailing = surrRows.filter((m) => m.r2 < r2Threshold);
  const o2Surrogates = surrRows.filter((m) => m.target === "O2");
  const meanO2R2 =
    o2Surrogates.reduce((sum, m) => sum + m.r2, 0) / Math.max(1, o2Surrogates.length);

  const mlMeta = modelsLeaderboardJson.ml_models;
  const d017Criterion = projectMetaJson.decisions.find((d) => d.id === "D-017");
  const s1Criterion = projectMetaJson.success_criteria.find((s) => s.id === "S1");

  return {
    totalCities,
    flagshipCitiesCount,
    batchCitiesCount,
    surveyCitiesWithVotesCount: surveyCitiesWithVotes.length,
    surveyCitiesWithoutVotes,
    lowConfidenceCount,
    mediumConfidenceCount,
    assumedZoneCount,
    surveyRecords: kpis.survey_records,
    cleanCompleteCase: kpis.clean_complete_case,
    totalSimulations,
    completedSimulations,
    completionPct,
    validPairedDesigns,
    surrogateModelsCount: surrogateTotal,
    paretoDesignsCount: kpis.pareto_designs,
    verifiedDesignsTotal,
    verifiedBeatingBoth,
    hourlyRecordsTotal,
    hourlyRecordsMillions,
    r2Threshold,
    surrogateTotal,
    surrogatePassing,
    surrogateFailing,
    meanO2R2,
    spearmanThresholdD017: 0.8,
    adaptiveValidityThresholdD017: 80,
    d017Description: d017Criterion?.description || "",
    s1: {
      bestMlScore: mlMeta.best_ml_score,
      bestBaselineScore: mlMeta.best_baseline_score,
      margin: mlMeta.margin,
      absMargin: Math.abs(mlMeta.margin),
      threshold: s1Criterion?.threshold || "",
      status: s1Criterion?.status || (mlMeta.s1_pass ? "PASS" : "FAIL"),
    },
  };
}

export function getDb2ShapImportance() {
  const db2 = shapSummaryJson.champion_db2 || [];
  const metaByKey: Record<string, { name: string; detail: string }> = {
    ta: {
      name: "Indoor air temperature (Ta)",
      detail: "Direct convective heat transfer and sensation trigger across occupant survey records.",
    },
    t_outdoor: {
      name: "Running mean outdoor temperature",
      detail: "Governs seasonal physiological and behavioral adaptation history over previous 7 days.",
    },
    tr: {
      name: "Mean radiant temperature (Tr)",
      detail: "Primary driver of radiative discomfort boundaries across indoor surfaces.",
    },
    met: {
      name: "Metabolic rate",
      detail: "Internal human heat production baseline during seated and sedentary shelter activities.",
    },
    vel: {
      name: "Air velocity",
      detail: "Convective heat loss and sweat evaporation enhancement at elevated indoor air speeds.",
    },
    rh: {
      name: "Relative humidity",
      detail: "Inhibits evaporative skin cooling under warm-humid conditions when vapor pressure is high.",
    },
    clo: {
      name: "Clothing insulation",
      detail: "Thermal resistance barrier between occupant skin surface and ambient indoor environment.",
    },
  };

  return db2
    .map((row) => ({
      key: row.feature,
      name: metaByKey[row.feature]?.name || row.feature_name,
      value: row.mean_abs_shap_overall,
      cool: row.mean_abs_shap_cool,
      warm: row.mean_abs_shap_warm,
      neutral: row.mean_abs_shap_neutral,
      displayValue: row.mean_abs_shap_overall.toFixed(3),
      detail: metaByKey[row.feature]?.detail || row.feature_name,
      extra: `Cool: ${row.mean_abs_shap_cool.toFixed(3)} | Warm: ${row.mean_abs_shap_warm.toFixed(3)} | Neutral: ${row.mean_abs_shap_neutral.toFixed(3)}`,
    }))
    .sort((a, b) => b.value - a.value);
}

export function getSurrogateNormalizedImportance() {
  const surrogates = shapSummaryJson.surrogates || [];
  const groups = new Map<string, Array<{ feature: string; mean_abs_shap: number }>>();

  for (const row of surrogates) {
    const key = `${row.city}::${row.target}`;
    const list = groups.get(key) || [];
    list.push({ feature: row.feature, mean_abs_shap: row.mean_abs_shap });
    groups.set(key, list);
  }

  const labelMap: Record<string, { name: string; detail: string }> = {
    wwr: {
      name: "Window-to-wall ratio (WWR)",
      detail: "Governs solar heat gain coefficient apertures and conductive envelope thermal transfer.",
    },
    wall_insulation_thickness: {
      name: "Wall insulation thickness",
      detail: "Provides conductive thermal resistance along exterior walls.",
    },
    roof_insulation_thickness: {
      name: "Roof insulation thickness",
      detail: "Reduces conductive heat flux through roof slab in extreme summer heat and winter cold.",
    },
    ventilation_ach: {
      name: "Natural ventilation rate",
      detail: "Flushes nocturnal indoor heat when outdoor temperatures fall below indoor air.",
    },
    shading_depth: {
      name: "Overhang shading depth",
      detail: "Intercepts high-elevation solar radiation during hot summer hours.",
    },
    roof_solar_absorptance: {
      name: "Roof solar absorptance",
      detail: "Determines solar radiation absorbed by the roof slab; lower values act as cool roofs.",
    },
    wall_mass: {
      name: "Wall thermal mass (light / medium / heavy)",
      detail: "Combined SHAP contribution of wall mass one-hot features affecting thermal inertia.",
    },
    orientation: {
      name: "Orientation (azimuth)",
      detail: "Controls solar exposure angle on east/west/south/north facades.",
    },
  };

  const totals = new Map<string, number>();
  for (const rows of groups.values()) {
    const groupSum = rows.reduce((s, r) => s + r.mean_abs_shap, 0) || 1;
    for (const r of rows) {
      const normalizedKey = r.feature.startsWith("wall_mass_") ? "wall_mass" : r.feature;
      totals.set(normalizedKey, (totals.get(normalizedKey) || 0) + r.mean_abs_shap / groupSum);
    }
  }

  const nModels = groups.size || 1;
  return Array.from(totals.entries())
    .map(([key, sumShare]) => {
      const meanShare = sumShare / nModels;
      const pct = meanShare * 100;
      return {
        key,
        name: labelMap[key]?.name || key,
        value: meanShare,
        pct,
        displayValue: `${pct.toFixed(1)}%`,
        detail: labelMap[key]?.detail || key,
      };
    })
    .sort((a, b) => b.value - a.value);
}

export function getModelLeaderboardRows(): ModelLeaderboardRow[] {
  const { ml_models: ml, baselines } = modelsLeaderboardJson;
  const rows: ModelLeaderboardRow[] = [];

  const baselineMeta: Array<{ key: "adapt90" | "adapt80" | "pmv"; name: string; type: string; status: string }> = [
    { key: "adapt90", name: "Adaptive 90% (ASHRAE 55)", type: "Physical Baseline", status: "Best Baseline" },
    { key: "adapt80", name: "Adaptive 80% (ASHRAE 55)", type: "Physical Baseline", status: "Baseline" },
    { key: "pmv", name: "PMV / PPD (Fanger Model)", type: "Physical Baseline", status: "Baseline" },
  ];

  for (const b of baselineMeta) {
    rows.push({
      key: b.key,
      name: b.name,
      type: b.type,
      cvF1: baselines.gkf_mean[b.key],
      holdoutF1: baselines.mean_holdout_ab[b.key],
      ci: "Not in JSON",
      status: b.status,
    });
  }

  const mlMeta: Record<string, { name: string; type: string; status: string }> = {
    Ablation_A3_OutdoorTemp: { name: "Ablation A3 (Outdoor Temp)", type: "ML Champion (XGBoost)", status: "ML Champion" },
    Ablation_A2_CoolingType: { name: "Ablation A2 (Cooling Type)", type: "ML Model (XGBoost)", status: "Ablation" },
    Ablation_A1_NoTr: { name: "Ablation A1 (Without Tr)", type: "ML Model (XGBoost)", status: "Ablation" },
    XGBoost_CC: { name: "XGBoost Complete-Case", type: "ML Model (XGBoost)", status: "ML Baseline" },
    XGBoost_NaN_Tolerant_D004a: { name: "XGBoost (D-004a NaN-Tolerant)", type: "ML Model (XGBoost)", status: "ML Model" },
    RandomForest: { name: "Random Forest Classifier", type: "ML Model (Scikit-Learn)", status: "ML Baseline" },
    MLP: { name: "Multi-Layer Perceptron (MLP)", type: "ML Model (Neural Net)", status: "ML Baseline" },
    LogisticRegression: { name: "Multinomial Logistic Regression", type: "Linear Model", status: "ML Baseline" },
  };

  for (const [k, evalData] of Object.entries(ml.all_eval_results)) {
    const gkfArr = evalData.gkf || [];
    const cvF1 = gkfArr.reduce((s, x) => s + x, 0) / Math.max(1, gkfArr.length);
    const holdoutF1 = (ml.d012_scores as Record<string, number>)[k] ?? 0;
    const ciA = evalData.holdouts?.A?.ci;
    const ciB = evalData.holdouts?.B?.ci;
    const ciLow = ciA && ciB ? Math.min(ciA[0], ciB[0]) : ciA?.[0];
    const ciHigh = ciA && ciB ? Math.max(ciA[1], ciB[1]) : ciA?.[1];
    const ci =
      ciLow != null && ciHigh != null
        ? `${ciLow.toFixed(4)}–${ciHigh.toFixed(4)}`
        : "Not in JSON";

    rows.push({
      key: k,
      name: mlMeta[k]?.name || k,
      type: mlMeta[k]?.type || "ML Model",
      cvF1,
      holdoutF1,
      ci,
      status: mlMeta[k]?.status || (k === ml.best_ml_model ? "ML Champion" : "ML Model"),
    });
  }

  return rows;
}

export function getDataSourcesCatalog(): DataSourceCatalogEntry[] {
  const paretoCount =
    paretoBengaluru.length +
    paretoJodhpur.length +
    paretoMumbai.length +
    paretoNewDelhi.length +
    paretoShimla.length;

  return [
    {
      id: "cities",
      file: "frontend/src/data/cities.json",
      backendOrigin: "backend/reports/results_30_cities.csv & backend/data/processed/batch/*/baseline_results.csv",
      recordCount: `${citiesJson.length} cities`,
      contains: "Coordinates, elevations, EPW filenames, confidence tiers, zone_source flags, and summary comfort/energy metrics.",
    },
    {
      id: "results_30_cities",
      file: "frontend/src/data/results_30_cities.json",
      backendOrigin: "backend/reports/results_30_cities.csv",
      recordCount: `${results30CitiesJson.length} stations`,
      contains: "WMO station IDs, R1/R2/R3 baselines, Pareto front sizes, and best passive outcomes across 30 Indian cities.",
    },
    {
      id: "applicability",
      file: "frontend/src/data/applicability.json",
      backendOrigin: "backend/data/processed/applicability.csv",
      recordCount: `${applicabilityJson.length} flagship cities (${getSiteStats().hourlyRecordsMillions}M hourly samples)`,
      contains: "Feature-envelope share inside ASHRAE DB II bounds and ASHRAE 55 Adaptive 90% valid hour percentage.",
    },
    {
      id: "city_comfort_norms",
      file: "frontend/src/data/city_comfort_norms.json",
      backendOrigin: "backend/data/export/city_comfort_norms.json",
      recordCount: `${Object.keys(cityComfortNormsJson).length} flagship cities`,
      contains: "Monthly outdoor dry-bulb and relative humidity summaries plus DB II occupant thermal sensation distributions (Shimla unlabelled).",
    },
    {
      id: "reference_results",
      file: "frontend/src/data/reference_results.json",
      backendOrigin: "backend/data/processed/reference_results.csv",
      recordCount: `${referenceResultsJson.length} reference runs`,
      contains: "R1 (Lightweight) and R2 (Conventional clay brick) single-zone shelter baselines across the 5 flagship zones.",
    },
    {
      id: "s3_evaluation",
      file: "frontend/src/data/s3_evaluation.json",
      backendOrigin: "backend/data/processed/s3_evaluation_results.csv",
      recordCount: `${s3EvaluationJson.length} climate zones (${getSiteStats().verifiedBeatingBoth}/${getSiteStats().verifiedDesignsTotal} designs)`,
      contains: "Direct EnergyPlus S3 verification counts of verified Pareto designs beating both R1 and R2 across O1_ml, O1_adapt, and O2.",
    },
    {
      id: "pareto",
      file: "frontend/src/data/pareto_*.json",
      backendOrigin: "backend/data/export/pareto_*.json",
      recordCount: `${paretoCount} Pareto designs`,
      contains: "NSGA-II trade-off designs for Jodhpur, Mumbai, New Delhi, Bengaluru, and Shimla plus 50 verified shelter_v1 candidates.",
    },
    {
      id: "models_leaderboard",
      file: "frontend/src/data/models_leaderboard.json",
      backendOrigin: "backend/data/processed/model_results.json & baseline_results.json",
      recordCount: `${Object.keys(modelsLeaderboardJson.ml_models.all_eval_results).length} ML models + 3 physical baselines`,
      contains: "GroupKFold and Leave-One-Köppen-Group-Out macro-F1 scores and 95% bootstrap confidence intervals.",
    },
    {
      id: "surrogate_metrics",
      file: "frontend/src/data/surrogate_metrics.json",
      backendOrigin: "backend/data/processed/surrogate_metrics.csv",
      recordCount: `${surrogateMetricsJson.length} surrogate models`,
      contains: "Held-out R², MAE, and NMAE accuracy for O1_ml, warm_ml, cool_ml, O1_adapt, and O2 across 5 flagship cities.",
    },
    {
      id: "shap_summary",
      file: "frontend/src/data/shap_summary.json",
      backendOrigin: "backend/data/processed/shap_champion_db2.csv & shap_surrogates_summary.csv",
      recordCount: `${shapSummaryJson.champion_db2.length} DB II + ${shapSummaryJson.surrogates.length} surrogate rows`,
      contains: "Mean |SHAP| feature importance for the DB II comfort classifier and 25 XGBoost surrogate models.",
    },
    {
      id: "materials",
      file: "frontend/src/data/materials.json",
      backendOrigin: "backend/data/costs/materials.json",
      recordCount: `${materialsJson.materials.length} envelope materials`,
      contains: "Thermal conductivity, density, thickness, solar absorptance, glazing U/SHGC (cost and ICE carbon unpopulated).",
    },
    {
      id: "geometry",
      file: "frontend/src/data/geometry.json",
      backendOrigin: "backend/data/export/geometry.json",
      recordCount: `${Object.keys(geometryJson.typologies).length} typologies`,
      contains: "Canonical single-zone shelter dimensions (5.0 m × 4.0 m × 3.0 m) and preliminary reference geometries.",
    },
    {
      id: "tables_2_to_5",
      file: "frontend/src/data/table{2..5}_*.json",
      backendOrigin: "backend/reports/robustness_flagship_details.csv & station_registry.csv",
      recordCount: `${table2Json.length} / ${table3Json.length} / ${table4Json.length} / ${table5Json.length} rows`,
      contains: "Future-climate (+1.5°C / +3.0°C) regret, Spearman rank invariance, baseline comparisons, and EPW SHA-256 hashes.",
    },
    {
      id: "india_map_soi",
      file: "frontend/src/data/india_map_soi.json",
      backendOrigin: "DataMeet Maps (ODbL v1.0) Survey of India external boundary",
      recordCount: `${Object.keys(indiaMapSoiJson.stations).length} projection anchors`,
      contains: "SVG path and Albers projection anchors for India boundary outline.",
    },
  ];
}
