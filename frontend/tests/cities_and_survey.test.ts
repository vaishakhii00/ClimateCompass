import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

interface CityEntry {
  id: string;
  name: string;
  isExistingFlagship: boolean;
  hasDetailedData: boolean;
  confidence: "High" | "Medium" | "Low" | null;
  x: number;
  y: number;
  latitude: number;
  longitude: number;
}

test("cities.json contains all 30 Indian cities with valid coordinates and honest confidence tags", () => {
  const citiesPath = path.resolve(__dirname, "../src/data/cities.json");
  const cities: CityEntry[] = JSON.parse(fs.readFileSync(citiesPath, "utf-8"));

  assert.strictEqual(cities.length, 30, "cities.json must have exactly 30 cities");
  const flagship = cities.filter((c) => c.isExistingFlagship);
  const nonFlagship = cities.filter((c) => !c.isExistingFlagship);
  assert.strictEqual(flagship.length, 5, "Must mark 5 existing flagship cities");
  assert.strictEqual(nonFlagship.length, 25, "Must include 25 additional Indian cities");

  for (const c of cities) {
    assert.ok(c.x > 0 && c.x < 600, `${c.name} SVG x=${c.x} must be inside 0..600`);
    assert.ok(c.y > 0 && c.y < 680, `${c.name} SVG y=${c.y} must be inside 0..680`);
    assert.ok(typeof c.latitude === "number" && typeof c.longitude === "number", `${c.name} must have lat/lon`);
    assert.ok(c.confidence === "Low" || c.confidence === "Medium", `${c.name} must have an honest Low or Medium confidence tag (never overstated as High)`);
  }

  const byId = Object.fromEntries(cities.map((c) => [c.id, c]));
  assert.strictEqual(byId["Jodhpur"].confidence, "Low");
  assert.strictEqual(byId["New_Delhi"].confidence, "Low");
  assert.strictEqual(byId["Shimla"].confidence, "Low");
  assert.strictEqual(byId["Mumbai"].confidence, "Medium");
  assert.strictEqual(byId["Bengaluru"].confidence, "Medium");

  for (const c of nonFlagship) {
    assert.strictEqual(c.hasDetailedData, false, `${c.name} must flag missing detailed survey data`);
    assert.strictEqual(c.confidence, "Low", `${c.name} without local survey validation must remain Low confidence`);
  }
});

test("Navbar has 5 clean top-level links (Home, Design Studio, Climate Explorer, Materials, About)", () => {
  const navSrc = fs.readFileSync(path.resolve(__dirname, "../src/components/layout/Navbar.tsx"), "utf-8");
  for (const label of ['"Home"', '"Design Studio"', '"Climate Explorer"', '"Materials"', '"About"']) {
    assert.ok(navSrc.includes(label), `Navbar must contain ${label}`);
  }
  assert.ok(!navSrc.includes('<span>More</span>'), "Desktop top bar must have at most 5 items");
});

test("Home page has Start survey + Explore the map hero, 3 steps, and omits 'Before you rely on this'", () => {
  const homeSrc = fs.readFileSync(path.resolve(__dirname, "../src/app/page.tsx"), "utf-8");
  assert.ok(!homeSrc.includes("Before you rely on this"), "Home page must omit 'Before you rely on this'");
  assert.ok(homeSrc.includes("Honest note:"), "Home page must display a short honest note");
  assert.ok(homeSrc.includes("Start survey"), "Hero must have Start survey CTA");
  assert.ok(homeSrc.includes("Explore the map"), "Hero must have Explore the map CTA");
  assert.ok(homeSrc.includes("How it works"), "Home page must display How it works section");
});

test("Materials page renders existing project materials without prices and includes unfilled cost note", () => {
  const matSrc = fs.readFileSync(path.resolve(__dirname, "../src/app/materials/page.tsx"), "utf-8");
  const matJsonPath = path.resolve(__dirname, "../src/data/materials.json");
  assert.ok(fs.existsSync(matJsonPath), "frontend/src/data/materials.json must exist");
  const matJson = JSON.parse(fs.readFileSync(matJsonPath, "utf-8"));
  assert.ok(Array.isArray(matJson.materials) && matJson.materials.length >= 10, "materials.json must contain project materials");
  assert.ok(matSrc.includes("Cost data not included yet."), "Materials page must display unfilled cost note");
  assert.ok(!matSrc.includes("₹"), "Materials page must not contain rupee price values");
});

test("Footer includes methodology/research links, computed copyright year, no contact placeholder, and estimates notice", () => {
  const footerSrc = fs.readFileSync(path.resolve(__dirname, "../src/components/layout/Footer.tsx"), "utf-8");
  for (const href of ["/about", "/pareto", "/explain", "/models", "/materials"]) {
    assert.ok(footerSrc.includes(href), `Footer must link to ${href}`);
  }
  assert.ok(!footerSrc.includes("Contact: add your email here"), "Footer must not display unfinished contact placeholder");
  assert.ok(!footerSrc.includes("TODO"), "Footer must not leave TODO markers");
  assert.ok(footerSrc.includes("new Date().getFullYear()"), "Footer must compute copyright year dynamically");
  assert.ok(footerSrc.includes("Results are computer estimates"), "Footer must display estimates notice");
});

test("Survey has 15 questions, progress bar, Back/Next controls, and thank-you result screen", () => {
  const recSrc = fs.readFileSync(path.resolve(__dirname, "../src/app/recommender/page.tsx"), "utf-8");
  assert.ok(recSrc.includes("TOTAL_QUESTIONS = 15"), "Survey must have 15 questions");
  assert.ok(recSrc.includes("Question ${questionIndex} of ${TOTAL_QUESTIONS}"), "Survey must display Question X of 15");
  assert.ok(recSrc.includes("Thank you!"), "Survey must end with a friendly thank-you screen");
});

test("Shelter3DViewer uses Three.js WebGL with OrbitControls, ResizeObserver, loading indicator, and fallback", () => {
  const viewerSrc = fs.readFileSync(path.resolve(__dirname, "../src/components/shelter/Shelter3DViewer.tsx"), "utf-8");
  assert.ok(viewerSrc.includes('from "three"'), "3D viewer must use Three.js");
  assert.ok(viewerSrc.includes("OrbitControls"), "3D viewer must use OrbitControls");
  assert.ok(viewerSrc.includes("ResizeObserver"), "3D viewer must use ResizeObserver for responsive sizing");
  assert.ok(viewerSrc.includes("Loading 3D home model"), "3D viewer must show loading indicator");
  assert.ok(viewerSrc.includes("renderError"), "3D viewer must include fallback error handling");
});

test("IndiaClimateMap supports Data not available fallback and unique 25-city descriptions", () => {
  const mapSrc = fs.readFileSync(path.resolve(__dirname, "../src/components/maps/IndiaClimateMap.tsx"), "utf-8");
  assert.ok(mapSrc.includes("Data not available"), "Map must show 'Data not available' for missing fields");

  const citiesPath = path.resolve(__dirname, "../src/data/cities.json");
  const cities: Array<{ isExistingFlagship: boolean; description: string; zone: string }> = JSON.parse(
    fs.readFileSync(citiesPath, "utf-8")
  );
  const batchDescriptions = cities.filter((c) => !c.isExistingFlagship).map((c) => c.description);
  const uniqueDescriptions = new Set(batchDescriptions);
  assert.strictEqual(uniqueDescriptions.size, 25, "Each of the 25 new cities must have a unique data-based description");
});

test("Phase 2: CityCard renders zone SVG illustration, elevation, and aria-pressed", () => {
  const cardSrc = fs.readFileSync(path.resolve(__dirname, "../src/components/cities/CityCard.tsx"), "utf-8");
  for (const zone of ["Hot-dry", "Warm-humid", "Composite", "Temperate", "Cold"]) {
    assert.ok(cardSrc.includes(zone), `CityCard must support zone ${zone}`);
  }
  assert.ok(cardSrc.includes("<svg"), "CityCard must include lightweight inline SVG illustration");
  assert.ok(cardSrc.includes("aria-pressed={isSelected}"), "CityCard must set aria-pressed");
  assert.ok(cardSrc.includes("elevation_m"), "CityCard must show elevation");
});

test("Phase 2: Glossary covers all 7 required terms (<= 2 sentences) and Tooltip supports tap/focus/Escape", async () => {
  const { GLOSSARY } = await import("../src/lib/glossary.ts");
  for (const key of ["thermalComfort", "discomfortHours", "humidity", "insulation", "adaptiveComfort", "confidence", "pareto"]) {
    const entry = GLOSSARY[key];
    assert.ok(entry && entry.definition.length > 10, `Glossary must define ${key}`);
    const sentenceCount = entry.definition.split(".").filter((s) => s.trim().length > 0).length;
    assert.ok(sentenceCount <= 2, `${key} definition must be <= 2 sentences (got ${sentenceCount})`);
  }
  const tipSrc = fs.readFileSync(path.resolve(__dirname, "../src/components/ui/Tooltip.tsx"), "utf-8");
  assert.ok(tipSrc.includes("onClick"), "Tooltip must toggle on tap/click");
  assert.ok(tipSrc.includes("onFocus"), "Tooltip must open on keyboard focus");
  assert.ok(tipSrc.includes('"Escape"'), "Tooltip must close on Escape");
});

test("Phase 2: LoadingCardState, ErrorEmptyState retry buttons, and Survey missing-answer check exist", () => {
  const stateSrc = fs.readFileSync(path.resolve(__dirname, "../src/components/common/StateFeedback.tsx"), "utf-8");
  assert.ok(stateSrc.includes("Loading climate data..."), "StateFeedback must display default loading text");
  assert.ok(stateSrc.includes("onRetry"), "ErrorEmptyState must support a retry handler");

  const recSrc = fs.readFileSync(path.resolve(__dirname, "../src/app/recommender/page.tsx"), "utf-8");
  assert.ok(recSrc.includes("findMissingQuestion"), "Survey must validate incomplete answers");
  assert.ok(recSrc.includes("scrollToSurveyQuestion"), "Survey must scroll to incomplete question");

  const viewerSrc = fs.readFileSync(path.resolve(__dirname, "../src/components/shelter/Shelter3DViewer.tsx"), "utf-8");
  assert.ok(viewerSrc.includes("Retry 3D preview"), "Shelter3DViewer error fallback must include Retry button");
});

test("Phase 3: Survey shows section names, radiogroup semantics, and hours/day unit badge", () => {
  const recSrc = fs.readFileSync(path.resolve(__dirname, "../src/app/recommender/page.tsx"), "utf-8");
  for (const sec of ["Location & Home", "Comfort & Cooling", "Sun, Roof & Shade", "Airflow & Goals"]) {
    assert.ok(recSrc.includes(sec), `Survey must include section '${sec}'`);
  }
  assert.ok(recSrc.includes('role="radiogroup"'), "Survey tap choices must expose radiogroup role");
  assert.ok(recSrc.includes("h/day"), "Survey hours slider must show visible unit badge");
});

test("Phase 3: Design Studio groups sliders into 5 sections, places 3D above controls on mobile, and guards Reset/Load example", async () => {
  const evalSrc = fs.readFileSync(path.resolve(__dirname, "../src/app/evaluate/page.tsx"), "utf-8");
  for (const grp of ["1. Walls", "2. Roof", "3. Windows", "4. Orientation", "5. Ventilation"]) {
    assert.ok(evalSrc.includes(grp), `Design Studio must display section '${grp}'`);
  }
  assert.ok(evalSrc.includes("lg:col-start-7") && evalSrc.includes("lg:col-start-1"), "3D must appear first on mobile and beside controls on desktop");
  assert.ok(evalSrc.includes("Better than standard home"), "Result cards must indicate comparison vs standard home");
  assert.ok(evalSrc.includes("Reset to defaults") && evalSrc.includes("Load example"), "Design Studio must include Reset to defaults and Load example buttons");
  assert.ok(evalSrc.includes("pendingPresetAction"), "Reset/Load example must confirm if unsaved edits exist");

  const { SAMPLE_DESIGNS } = await import("../src/lib/sample_designs.ts");
  assert.strictEqual(SAMPLE_DESIGNS.length, 3, "Must define 3 sample designs");
});

test("Phase 4: studio_utils handles localStorage (max 5 & blocked safety), summaries, recommended design, and URL validation", async () => {
  const utils = await import("../src/lib/studio_utils.ts");
  const { DEFAULT_DESIGN } = await import("../src/lib/constants.ts");

  // 1. Safe when window/localStorage unavailable
  assert.deepStrictEqual(utils.loadSavedDesigns(), []);

  // Mock browser localStorage temporarily for max-5 save/load/delete test
  const store: Record<string, string> = {};
  (globalThis as unknown as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => (k in store ? store[k] : null),
      setItem: (k: string, v: string) => { store[k] = v; },
    },
  };
  try {
    for (let i = 1; i <= 5; i++) {
      const r = utils.saveDesignLocally(`Design ${i}`, "Jodhpur", DEFAULT_DESIGN);
      assert.strictEqual(r.ok, true);
    }
    const sixth = utils.saveDesignLocally("Design 6", "Jodhpur", DEFAULT_DESIGN);
    assert.strictEqual(sixth.ok, false, "Must enforce max 5 saved designs");
    assert.strictEqual(utils.loadSavedDesigns().length, 5);
    const afterDelete = utils.deleteSavedDesign(utils.loadSavedDesigns()[0].id);
    assert.strictEqual(afterDelete.length, 4);
  } finally {
    delete (globalThis as unknown as { window?: unknown }).window;
  }

  // 2. Plain text & CSV summaries include metrics, units, date, and notice
  const txt = utils.buildPlainTextSummary({
    cityName: "Jodhpur",
    climateZone: "Hot-dry (BWh)",
    design: DEFAULT_DESIGN,
    prediction: { O1_ml: 60.2, O1_adapt: 20.1, O2: 45.3, warm_ml: 50.0, cool_ml: 10.2 },
    dateStr: "2026-12-04",
  });
  assert.ok(txt.includes("Jodhpur") && txt.includes("2026-12-04") && txt.includes("kWh/m2/yr") && txt.includes("Results are computer estimates"));

  const csv = utils.buildCsvSummary({
    cityName: "Jodhpur",
    climateZone: "Hot-dry (BWh)",
    design: DEFAULT_DESIGN,
    prediction: { O1_ml: 60.2, O1_adapt: 20.1, O2: 45.3, warm_ml: 50.0, cool_ml: 10.2 },
    dateStr: "2026-12-04",
  });
  assert.ok(csv.includes('"Field","Value","Unit / Note"') && csv.includes("Jodhpur"));

  // 3. Model-backed city recommendation exists
  const rec = utils.getRecommendedCityDesign("Jodhpur");
  assert.ok(rec && rec.pareto_id.length > 0, "Jodhpur must return a model-backed recommendation");

  // 4. Share URL validation encodes only design+city (no personal survey fields) and catches invalid links
  const qs = utils.buildShareSearchParams("Mumbai", DEFAULT_DESIGN);
  assert.strictEqual(qs.get("city"), "Mumbai");
  assert.strictEqual(qs.get("summerFeel"), null, "Must never encode personal survey answers");

  const parsedBad = utils.parseAndValidateShareUrl({
    city: "InvalidCity99",
    roof_ins: "999",
    absorp: "abc",
    mass: "invalid_mass",
  });
  assert.strictEqual(parsedBad.city, "Jodhpur");
  assert.strictEqual(parsedBad.design.roof_insulation_thickness, 150);
  assert.ok(parsedBad.issues.length >= 3, "Invalid/out-of-range share params must produce issues");

  const evalSrc = fs.readFileSync(path.resolve(__dirname, "../src/app/evaluate/page.tsx"), "utf-8");
  assert.ok(evalSrc.includes("Copy results") && evalSrc.includes("Download summary") && evalSrc.includes("Compare two designs"));
});



