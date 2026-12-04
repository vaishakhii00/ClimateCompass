import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const FRONTEND_ROOT = path.resolve(__dirname, "..");
const SRC_ROOT = path.join(FRONTEND_ROOT, "src");

function collectCodeFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "data") continue; // Do not alter frozen data JSON files
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectCodeFiles(full));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

test("Brand rename: Navbar, Footer, Home hero, and metadata render ClimateCompass with tagline", () => {
  const navbar = fs.readFileSync(path.join(SRC_ROOT, "components/layout/Navbar.tsx"), "utf-8");
  const footer = fs.readFileSync(path.join(SRC_ROOT, "components/layout/Footer.tsx"), "utf-8");
  const layout = fs.readFileSync(path.join(SRC_ROOT, "app/layout.tsx"), "utf-8");
  const home = fs.readFileSync(path.join(SRC_ROOT, "app/page.tsx"), "utf-8");

  assert.ok(navbar.includes("ClimateCompass"), "Navbar must show ClimateCompass");
  assert.ok(navbar.includes("Navigate your design choices, city by city"), "Navbar must show new tagline");
  assert.ok(navbar.includes("Compass"), "Navbar must use compass icon");
  assert.ok(navbar.includes('aria-label="ClimateCompass compass logo"'));
  assert.ok(!navbar.includes("Cooler Homes for India"), "Old tagline must be removed from Navbar");

  assert.ok(footer.includes("ClimateCompass"), "Footer must show ClimateCompass");
  assert.ok(footer.includes("Navigate your design choices, city by city"), "Footer must include tagline");

  assert.ok(layout.includes("ClimateCompass | Navigate your design choices, city by city"));
  assert.ok(layout.includes('template: "%s | ClimateCompass"'));
  assert.ok(layout.includes("openGraph:") && layout.includes("twitter:"));

  assert.ok(home.includes("ClimateCompass — Navigate your design choices, city by city"));
});

test("Brand rename: all sub-routes expose per-page title layouts and icon.svg exists", () => {
  assert.ok(fs.existsSync(path.join(SRC_ROOT, "app/icon.svg")), "Compass SVG favicon must exist");

  const routeTitles: Record<string, string> = {
    cities: "Climate Explorer",
    evaluate: "Design Studio",
    materials: "Materials",
    about: "About",
    recommender: "Comfort Survey",
    pareto: "Trade-offs Explorer",
    explain: "Why It Works",
    models: "Research Models",
  };

  for (const [route, expectedTitle] of Object.entries(routeTitles)) {
    const layoutPath = path.join(SRC_ROOT, "app", route, "layout.tsx");
    assert.ok(fs.existsSync(layoutPath), `Missing per-route layout metadata for /${route}`);
    const content = fs.readFileSync(layoutPath, "utf-8");
    assert.ok(content.includes(expectedTitle), `/${route}/layout.tsx must set title '${expectedTitle}'`);
  }
});

test("Brand rename: package.json name is climatecompass and exports use ClimateCompass", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(FRONTEND_ROOT, "package.json"), "utf-8"));
  assert.strictEqual(pkg.name, "climatecompass");

  const utils = fs.readFileSync(path.join(SRC_ROOT, "lib/studio_utils.ts"), "utf-8");
  const evalSrc = fs.readFileSync(path.join(SRC_ROOT, "app/evaluate/page.tsx"), "utf-8");
  const paretoSrc = fs.readFileSync(path.join(SRC_ROOT, "app/pareto/page.tsx"), "utf-8");
  const recSrc = fs.readFileSync(path.join(SRC_ROOT, "app/recommender/page.tsx"), "utf-8");

  assert.ok(utils.includes("ClimateCompass — Design Summary"));
  assert.ok(evalSrc.includes("ClimateCompass_Summary_"));
  assert.ok(paretoSrc.includes("ClimateCompass_Design_") && paretoSrc.includes("ClimateCompass_Pareto_"));
  assert.ok(recSrc.includes("ClimateCompass — Your Home Comfort Plan"));
});

test("Brand rename guard: no 'ClimateAdapt' in user-facing UI text outside explicit 'formerly' note", () => {
  const about = fs.readFileSync(path.join(SRC_ROOT, "app/about/page.tsx"), "utf-8");
  assert.ok(
    /formerly ClimateAdapt-Comfort/i.test(about),
    "/about must retain '(formerly ClimateAdapt-Comfort)' note for research traceability"
  );

  const files = collectCodeFiles(SRC_ROOT);
  const violations: string[] = [];

  for (const file of files) {
    const lines = fs.readFileSync(file, "utf-8").split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!/Climate\s*Adapt|Cooler Homes/i.test(line)) continue;
      // Allow explicit "formerly ClimateAdapt-Comfort" provenance notes cleanly
      if (/formerly\s+ClimateAdapt/i.test(line)) continue;
      violations.push(`${path.relative(FRONTEND_ROOT, file)}:${i + 1}: ${line.trim()}`);
    }
  }

  assert.deepStrictEqual(
    violations,
    [],
    `Found unexpected old brand references:\n${violations.join("\n")}`
  );
});
