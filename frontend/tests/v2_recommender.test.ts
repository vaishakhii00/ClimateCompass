import test from "node:test";
import assert from "node:assert/strict";
import {
  haversineDistanceKm,
  estimateEnvelopeCost,
  computeComfortFitScore,
  matchLocation,
  evaluateQuestionnaire
} from "../src/lib/api";
import { TRANSLATIONS } from "../src/lib/i18n";
import { CITIES_DATA } from "../src/lib/constants";

test("haversineDistanceKm calculates accurate geographic distances between Indian cities", () => {
  // Mumbai (19.0760, 72.8777) to Pune (18.5204, 73.8567) is ~120-150 km
  const dist = haversineDistanceKm(19.0760, 72.8777, 18.5204, 73.8567);
  assert.ok(dist > 100 && dist < 160, `Distance unexpected: ${dist} km`);

  // Direct station distance should be 0.0 km
  const zeroDist = haversineDistanceKm(26.2389, 73.0243, 26.2389, 73.0243);
  assert.equal(zeroDist, 0.0);
});

test("estimateEnvelopeCost returns UNAVAILABLE without fabricated INR figures", () => {
  const design = {
    roof_insulation_thickness: 0.075, // 75 mm
    wall_insulation_thickness: 0.050, // 50 mm
    roof_solar_absorptance: 0.40,     // cool roof
    shading_depth: 0.50,              // overhangs
    wwr: 0.15                         // 15%
  };

  const cost = estimateEnvelopeCost(design);
  assert.equal(cost.status, "UNAVAILABLE");
  assert.equal(cost.total_envelope_cost_inr.central, null);
  assert.equal(cost.total_envelope_cost_inr.min, null);
  assert.equal(cost.total_envelope_cost_inr.max, null);
  assert.equal(cost.cost_per_m2_carpet.central, null);
  assert.equal(cost.schedule_source, "Cost data not included yet");
  assert.equal(cost.breakdown.roof_insulation_inr, null);
  assert.equal(cost.breakdown.wall_insulation_inr, null);
  assert.equal(cost.breakdown.cool_roof_coating_inr, null);
});

test("computeComfortFitScore calculates deterministic score bounded between 10 and 98", () => {
  const score1 = computeComfortFitScore(20.0, 50.0, "about right", "Hot-Dry");
  assert.ok(score1 >= 10 && score1 <= 98, `Score out of bounds: ${score1}`);

  const scoreHighDiscomfort = computeComfortFitScore(85.0, 200.0, "too hot", "Hot-Dry");
  assert.ok(scoreHighDiscomfort < score1, "Higher discomfort should yield lower fit score");
});

test("matchLocation accurately falls back and attaches nearest station notice for external cities", async () => {
  const resPune = await matchLocation("Pune, Maharashtra");
  assert.equal(resPune.matched_city_key, "Mumbai");
  assert.ok(!resPune.is_direct_station, "Pune should not be direct station");
  assert.ok(resPune.nearest_match_notice?.includes("Mumbai"));
  assert.ok(resPune.distance_km > 50);

  const resJodhpur = await matchLocation("Jodhpur");
  assert.equal(resJodhpur.matched_city_key, "Jodhpur");
  assert.ok(resJodhpur.is_direct_station);
});

test("evaluateQuestionnaire returns 3 packages with weather-file outdoor temps and null unsimulated indoor curves", async () => {
  const normalRes = await evaluateQuestionnaire({
    city: "Jodhpur",
    building_type: "house",
    usually_feel: "too hot",
    hours_occupied: 18,
    has_cooling: "fan",
    summer_clothing: "light",
    winter_clothing: "normal",
    priority: "balanced",
    future_climate: false
  });

  assert.ok(normalRes.packages.budget);
  assert.ok(normalRes.packages.balanced);
  assert.ok(normalRes.packages.best_comfort);
  assert.equal(normalRes.packages.budget.monthly_performance.months.length, 12);
  assert.equal(normalRes.packages.balanced.monthly_performance.outdoor_ta.length, 12);
  assert.equal(normalRes.packages.balanced.monthly_performance.indoor_ta_baseline_r2, null);
  assert.equal(normalRes.packages.balanced.monthly_performance.indoor_ta_recommended, null);
  assert.equal(normalRes.cost_disclaimer, "Cost data not included yet.");
});

test("Bilingual dictionary covers all required v2 keys in both English and Hindi", () => {
  const en = TRANSLATIONS.en;
  const hi = TRANSLATIONS.hi;

  const requiredKeys = [
    "appName", "disclaimerSimulation", "disclaimerCost", "simpleMode",
    "expertMode", "futureClimateToggle", "step1Title", "step2Title",
    "step3Title", "step4Title", "step5Title", "comfortFitScore",
    "envelopeMaterials", "costBreakdown", "monthlyPerformanceChart"
  ] as const;

  for (const k of requiredKeys) {
    assert.ok(en[k], `Missing English key ${k}`);
    assert.ok(hi[k], `Missing Hindi key ${k}`);
  }
});
