import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const DATA_DIR = path.resolve(__dirname, "../src/data");
const SRC_DIR = path.resolve(__dirname, "../src");

function readJson<T = any>(filename: string): T {
  return JSON.parse(fs.readFileSync(path.join(DATA_DIR, filename), "utf-8")) as T;
}

test("Phase 3 guard: Home page stats recompute from source JSON files and contain zero typed literals", async () => {
  const cities = readJson<Array<{ id: string; confidence: string | null; zone_source?: string }>>("cities.json");
  const norms = readJson<Record<string, { occupant_preferences_db2?: { has_labelled_votes?: boolean } }>>("city_comfort_norms.json");
  const meta = readJson<{ kpis: { total_simulations: number; completed_simulations: number; verified_in_energyplus: number } }>("project_meta.json");
  const s3 = readJson<Array<{ n_designs_beating_both: number }>>("s3_evaluation.json");
  const applicability = readJson<Array<{ n_hourly_samples: number }>>("applicability.json");

  const { getSiteStats } = await import("../src/lib/stats.ts");
  const stats = getSiteStats();

  assert.strictEqual(stats.totalCities, cities.length);
  assert.strictEqual(stats.lowConfidenceCount, cities.filter((c) => c.confidence === "Low").length);
  assert.strictEqual(stats.mediumConfidenceCount, cities.filter((c) => c.confidence === "Medium").length);
  assert.strictEqual(
    stats.surveyCitiesWithVotesCount,
    Object.values(norms).filter((n) => n.occupant_preferences_db2?.has_labelled_votes === true).length
  );
  assert.strictEqual(stats.totalSimulations, meta.kpis.total_simulations);
  assert.strictEqual(stats.completedSimulations, meta.kpis.completed_simulations);
  assert.strictEqual(stats.verifiedDesignsTotal, meta.kpis.verified_in_energyplus);
  assert.strictEqual(
    stats.verifiedBeatingBoth,
    s3.reduce((sum, row) => sum + row.n_designs_beating_both, 0)
  );
  const expectedMillions = (applicability.reduce((s, r) => s + r.n_hourly_samples, 0) / 1_000_000).toFixed(2);
  assert.strictEqual(stats.hourlyRecordsMillions, expectedMillions);
  assert.strictEqual(stats.hourlyRecordsMillions, "43.71");

  const homeSrc = fs.readFileSync(path.join(SRC_DIR, "app/page.tsx"), "utf-8");
  assert.ok(homeSrc.includes("getSiteStats"), "Home page must read counts via getSiteStats()");
  for (const forbidden of ["10,000", "value={10000}", "9,988", 'suffix=" / 50"', "value={36}", "28 of 30", "43.69"]) {
    assert.ok(!homeSrc.includes(forbidden), `Home page must not contain hardcoded literal '${forbidden}'`);
  }
});

test("Phase 3 guard: zone_source present on all 30 cities and all map cities exist in results_30_cities.json", () => {
  const cities = readJson<Array<{ id: string; zone_source?: string }>>("cities.json");
  const results30 = readJson<Array<{ city: string }>>("results_30_cities.json");

  assert.strictEqual(cities.length, 30);
  const resultNames = new Set(results30.map((r) => r.city));

  for (const c of cities) {
    assert.ok(
      c.zone_source === "STANDARD" || c.zone_source === "ASSUMED",
      `City ${c.id} missing valid zone_source`
    );
    assert.ok(resultNames.has(c.id), `City ${c.id} in cities.json missing from results_30_cities.json`);
  }

  assert.strictEqual(cities.filter((c) => c.zone_source === "ASSUMED").length, 8);
});

test("Phase 3 guard: zero fabricated INR costs, DSR rates, monthly indoor curves, or warm/cool split ratios", async () => {
  const apiSrc = fs.readFileSync(path.join(SRC_DIR, "lib/api.ts"), "utf-8");
  const surrogateSrc = fs.readFileSync(path.join(SRC_DIR, "lib/surrogate.ts"), "utf-8");
  const materialsSrc = fs.readFileSync(path.join(SRC_DIR, "app/materials/page.tsx"), "utf-8");

  for (const forbiddenCost of ["₹", "385.40", "420.00", "145.00", "1850.00", "2200.00", "MONTHLY_OUTDOOR_TA"]) {
    assert.ok(!apiSrc.includes(forbiddenCost), `api.ts must not contain '${forbiddenCost}'`);
  }
  assert.ok(!materialsSrc.includes("₹"), "materials page must not contain rupee amounts");

  for (const forbiddenRatio of ["0.88", "0.72", "0.85", "0.55", "0.65"]) {
    assert.ok(!surrogateSrc.includes(forbiddenRatio), `surrogate.ts must not contain heuristic ratio '${forbiddenRatio}'`);
  }

  const { predictDesignObjectives } = await import("../src/lib/surrogate.ts");
  const { DEFAULT_DESIGN } = await import("../src/lib/constants.ts");
  const pred = predictDesignObjectives("Jodhpur", DEFAULT_DESIGN);
  assert.strictEqual(pred.warm_ml, null);
  assert.strictEqual(pred.cool_ml, null);
});

test("Phase 3 guard: canonical Spearman rank correlations match phase4b across constants, cities.json, and metrics", async () => {
  const cities = readJson<Array<{ id: string; spearman: number | null }>>("cities.json");
  const { CITIES_DATA } = await import("../src/lib/constants.ts");
  const { getCityApplicability } = await import("../src/lib/metrics.ts");

  const expected: Record<string, number> = {
    Jodhpur: 0.109,
    Mumbai: 0.945,
    New_Delhi: 0.195,
    Bengaluru: 0.943,
    Shimla: 0.868,
  };

  for (const [city, rho] of Object.entries(expected)) {
    const jsonRow = cities.find((c) => c.id === city);
    assert.strictEqual(jsonRow?.spearman, rho, `cities.json spearman mismatch for ${city}`);
    assert.strictEqual(CITIES_DATA[city as keyof typeof CITIES_DATA].spearman, rho, `CITIES_DATA spearman mismatch for ${city}`);
    assert.strictEqual(getCityApplicability(city as keyof typeof CITIES_DATA).spearman, rho, `getCityApplicability spearman mismatch for ${city}`);
  }
});

test("Phase 3 guard: About page has Data sources section backed by existing files", async () => {
  const aboutSrc = fs.readFileSync(path.join(SRC_DIR, "app/about/page.tsx"), "utf-8");
  assert.ok(aboutSrc.includes('id="data-sources"'), "About page must expose #data-sources section");
  assert.ok(aboutSrc.includes("phase4a_coupling_output.txt"), "About page must disclose earlier coupling Spearman run");

  const { getDataSourcesCatalog } = await import("../src/lib/stats.ts");
  const catalog = getDataSourcesCatalog();
  assert.ok(catalog.length >= 10, "Data sources catalog must list all frontend data JSON files");
  for (const entry of catalog) {
    if (!entry.file.includes("*") && !entry.file.includes("{")) {
      const resolved = path.resolve(__dirname, "../../", entry.file);
      assert.ok(fs.existsSync(resolved), `Catalog entry file must exist on disk: ${entry.file}`);
    }
  }
});
