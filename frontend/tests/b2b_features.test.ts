import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const FRONTEND_ROOT = path.resolve(__dirname, "..");
const SRC_ROOT = path.join(FRONTEND_ROOT, "src");

test("B2B Routes: all requested workspace, report, business, and 404 routes exist", () => {
  const requiredPages = [
    "app/dashboard/page.tsx",
    "app/projects/page.tsx",
    "app/evaluate/page.tsx",
    "app/reports/page.tsx",
    "app/team/page.tsx",
    "app/help/page.tsx",
    "app/billing/page.tsx",
    "app/settings/page.tsx",
    "app/onboarding/page.tsx",
    "app/share/[token]/page.tsx",
    "app/not-found.tsx",
  ];

  for (const rel of requiredPages) {
    assert.ok(fs.existsSync(path.join(SRC_ROOT, rel)), `Missing route file: ${rel}`);
  }
});

test("B2B Typed API Client: CONTROL_API_MAP maps Person 1 endpoints cleanly", async () => {
  const { CONTROL_API_MAP } = await import("../src/lib/api/client.ts");
  const endpoints = CONTROL_API_MAP.map((m) => m.endpoint);
  for (const expected of [
    "/api/v1/health",
    "/api/v1/cities",
    "/api/v1/match",
    "/api/v1/profile/evaluate",
    "/api/v1/designs/pareto",
    "/api/v1/export/pdf",
  ]) {
    assert.ok(endpoints.includes(expected), `CONTROL_API_MAP must document ${expected}`);
  }
});

test("B2B Templates & Glossary: 5 templates and expanded physics terms exist", async () => {
  const { PROJECT_TEMPLATES } = await import("../src/lib/api/mock_b2b.ts");
  for (const tpl of ["house", "apartment", "school", "clinic", "shelter"] as const) {
    assert.ok(PROJECT_TEMPLATES[tpl], `Missing project template: ${tpl}`);
  }

  const { GLOSSARY } = await import("../src/lib/glossary.ts");
  for (const term of ["uValue", "shgc", "thermalMass", "pmv", "adaptiveComfort", "coolingLoad"]) {
    assert.ok(GLOSSARY[term]?.definition.length > 10, `Missing glossary definition: ${term}`);
  }
});

test("B2B Bilingual EN + HI dictionary covers sidebar, topbar, dashboard, and states", async () => {
  const { B2B_TEXT } = await import("../src/lib/b2b_i18n.ts");
  for (const lang of ["en", "hi"] as const) {
    assert.ok(B2B_TEXT[lang].nav.dashboard);
    assert.ok(B2B_TEXT[lang].nav.projects);
    assert.ok(B2B_TEXT[lang].nav.designStudio);
    assert.ok(B2B_TEXT[lang].nav.reports);
    assert.ok(B2B_TEXT[lang].nav.team);
    assert.ok(B2B_TEXT[lang].nav.help);
    assert.ok(B2B_TEXT[lang].nav.billing);
    assert.ok(B2B_TEXT[lang].nav.settings);
    assert.ok(B2B_TEXT[lang].topbar.beginnerMode);
    assert.ok(B2B_TEXT[lang].topbar.expertMode);
  }
});

test("B2B ROI Engine: strictly null-gated by default (D-025) and computes demo ROI when explicitly enabled", async () => {
  const { computeDemoRoi } = await import("../src/lib/api/roi.ts");
  const { evaluateQuestionnaire } = await import("../src/lib/api.ts");

  const evalRes = await evaluateQuestionnaire({
    city: "Jodhpur",
    building_type: "shelter_v1",
    usually_feel: "too hot",
    hours_occupied: 24,
    has_cooling: "AC",
    summer_clothing: "light",
    winter_clothing: "normal",
    priority: "balanced",
    future_climate: false,
  });

  const dims = { length_m: 10, width_m: 6, floor_height_m: 3.1, floors: 1 };
  const strict = computeDemoRoi(evalRes.packages.balanced, 279.5, dims, false);
  assert.strictEqual(strict.status, "UNAVAILABLE");
  assert.strictEqual(strict.capexMinInr, null);
  assert.strictEqual(strict.paybackYears, null);

  const demo = computeDemoRoi(evalRes.packages.balanced, 279.5, dims, true);
  assert.strictEqual(demo.status, "DEMO_ESTIMATE");
  assert.ok((demo.capexMinInr ?? 0) > 0 && (demo.paybackYears ?? 0) > 0);
});

test("Preloader is mounted in layout.tsx with accessible status, slogan, and SVG logo", () => {
  const layoutSrc = fs.readFileSync(path.join(SRC_ROOT, "app/layout.tsx"), "utf-8");
  const preloaderSrc = fs.readFileSync(path.join(SRC_ROOT, "components/common/Preloader.tsx"), "utf-8");
  const cssSrc = fs.readFileSync(path.join(SRC_ROOT, "app/globals.css"), "utf-8");

  assert.ok(layoutSrc.includes("<Preloader />"), "RootLayout must mount <Preloader />");
  assert.ok(preloaderSrc.includes('id="loader"') && preloaderSrc.includes("#0F6E56"), "Preloader must use #loader and teal #0F6E56");
  assert.ok(preloaderSrc.includes('role="status"') && preloaderSrc.includes('aria-live="polite"'));
  assert.ok(preloaderSrc.includes("Shelter") && preloaderSrc.includes("climate"));
  assert.ok(preloaderSrc.includes("3000") && preloaderSrc.includes("8000") && preloaderSrc.includes("400"));
  assert.ok(cssSrc.includes("#1D9E75") && cssSrc.includes("prefers-reduced-motion:reduce"));
});
