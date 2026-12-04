import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("Model Lab: clean tabs, no Phase N, no duplicate S1-S4 cards", async () => {
  const modelsPath = path.resolve(__dirname, "../src/app/models/page.tsx");
  const content = fs.readFileSync(modelsPath, "utf-8");
  const { getSiteStats } = await import("../src/lib/stats.ts");

  // Tab labels must be exact
  assert.ok(content.includes("Comfort models"), 'Must have tab label "Comfort models"');
  assert.ok(
    content.includes("Fast estimators ({stats.surrogateTotal})") && getSiteStats().surrogateTotal === 25,
    'Must compute tab label "Fast estimators (25)" dynamically'
  );
  assert.ok(content.includes("Evidence log"), 'Must have tab label "Evidence log"');

  // No duplicated S1-S4 cards or research scorecard banner
  assert.ok(!content.includes("View S1–S4 research scorecard"), "Duplicate S1-S4 link card must be removed");
  assert.ok(!content.includes("Success Criteria S1-S4 Research Results Link"), "Duplicate S1-S4 section must be removed");

  // Evidence log must not contain "Phase N" labels (e.g. "Phase 0", "Phase 1")
  const phaseNRegex = /Phase\s+[0-9]/i;
  assert.ok(!phaseNRegex.test(content), 'Evidence log must not contain "Phase N" strings');
});

test("Model Lab: leaderboard reads from models_leaderboard.json via stats.ts, formats CI with en-dash, and checks real margin", async () => {
  const modelsPath = path.resolve(__dirname, "../src/app/models/page.tsx");
  const content = fs.readFileSync(modelsPath, "utf-8");
  const { getModelLeaderboardRows, getSiteStats } = await import("../src/lib/stats.ts");

  const stats = getSiteStats();
  const rows = getModelLeaderboardRows();
  assert.ok(rows.length >= 10, "Leaderboard must load all models and baselines from models_leaderboard.json");
  assert.ok(content.includes("getModelLeaderboardRows"), "Model Lab must read leaderboard rows from stats.ts");
  assert.ok(content.includes("stats.s1.absMargin.toFixed(4)"), "Plain statement must compute S1 margin dynamically");
  assert.ok(Math.abs(stats.s1.absMargin - 0.0154) < 0.0005, "Computed S1 margin must match models_leaderboard.json");

  // Sticky header below 64px global header
  assert.ok(content.includes("sticky top-16"), "Must contain sticky header at top-16 (below 64px header)");

  // En-dash CI formatting for ML rows & no brackets
  const mlChampionRow = rows.find((r) => r.status === "ML Champion");
  assert.ok(mlChampionRow && mlChampionRow.ci.includes("–") && !mlChampionRow.ci.includes("["), "ML Champion CI must use en-dash without brackets");

  // Status column whitespace-nowrap and min-width
  assert.ok(content.includes("whitespace-nowrap"), "Status must have whitespace-nowrap preventing wrapping");
  assert.ok(content.includes("min-w-[140px]") || content.includes("min-w-[130px]"), "Status column must have min width");

  // Numbers right aligned with 4 decimals
  assert.ok(content.includes("text-right tabular-nums"), "Numbers must be right aligned with tabular nums");
  assert.ok(content.includes(".toFixed(4)"), "Numbers must be formatted to 4 decimals");
});

test("Model Lab: surrogate matrix threshold marked and real failing cells highlighted with icon+text", async () => {
  const modelsPath = path.resolve(__dirname, "../src/app/models/page.tsx");
  const content = fs.readFileSync(modelsPath, "utf-8");
  const { getSiteStats } = await import("../src/lib/stats.ts");
  const stats = getSiteStats();

  // Dynamic threshold & failing cells computed from surrogate_metrics.json
  assert.ok(content.includes("stats.r2Threshold"), "Model Lab must read 0.95 threshold from stats.ts");
  assert.ok(content.includes("stats.surrogateFailing"), "Model Lab must render failing surrogate cells from stats.ts");
  assert.strictEqual(stats.surrogatePassing, 23);
  assert.strictEqual(stats.surrogateTotal, 25);
  assert.strictEqual(stats.surrogateFailing.length, 2);

  assert.ok(content.includes("AlertTriangle"), "Failing cells must have an alert icon");
  assert.ok(content.includes("Fail"), "Failing cells must have failure text");
});

test("About: Mandatory Limitations is the first content section", () => {
  const aboutPath = path.resolve(__dirname, "../src/app/about/page.tsx");
  const content = fs.readFileSync(aboutPath, "utf-8");

  // Limitations must appear before architecture, assumptions, decisions, licences, and reproduction
  const limitationsIdx = content.indexOf('id="limitations"');
  const architectureIdx = content.indexOf('id="architecture"');
  const assumptionsIdx = content.indexOf('id="assumptions"');
  const decisionsIdx = content.indexOf('id="decisions"');
  const licencesIdx = content.indexOf('id="licences"');
  const reproductionIdx = content.indexOf('id="reproduction"');

  assert.ok(limitationsIdx !== -1, "Must contain limitations section");
  assert.ok(architectureIdx !== -1, "Must contain architecture section");
  assert.ok(assumptionsIdx !== -1, "Must contain assumptions section");
  assert.ok(decisionsIdx !== -1, "Must contain decisions section");
  assert.ok(licencesIdx !== -1, "Must contain licences section");
  assert.ok(reproductionIdx !== -1, "Must contain reproduction section");

  assert.ok(limitationsIdx < architectureIdx, "Limitations must come before architecture");
  assert.ok(limitationsIdx < assumptionsIdx, "Limitations must come before assumptions");
  assert.ok(limitationsIdx < decisionsIdx, "Limitations must come before decisions");
  assert.ok(limitationsIdx < licencesIdx, "Limitations must come before licences");
  assert.ok(limitationsIdx < reproductionIdx, "Limitations must come before reproduction");
});

test("About: Scenario Assumptions has A-001 · Title format with description below", () => {
  const aboutPath = path.resolve(__dirname, "../src/app/about/page.tsx");
  const content = fs.readFileSync(aboutPath, "utf-8");

  // Must have title format with dot separator
  assert.ok(content.includes("{a.id}"), "Must render assumption id");
  assert.ok(content.includes("·"), "Must render centered dot separator in assumption title");
  assert.ok(content.includes("{a.name}"), "Must render assumption name");
  assert.ok(content.includes("{a.value}"), "Must render assumption description below");
});

test("About: Decision search filter works and reproduction commands have no && and OS venv paths", () => {
  const aboutPath = path.resolve(__dirname, "../src/app/about/page.tsx");
  const content = fs.readFileSync(aboutPath, "utf-8");

  // Decision filter
  assert.ok(content.includes("decisionFilter"), "Must have decision filter state");
  assert.ok(content.includes("filteredDecisions"), "Must compute filtered decisions");

  // Two shell tabs: PowerShell and Bash
  assert.ok(content.includes("PowerShell (Windows)"), "Must have PowerShell tab");
  assert.ok(content.includes("Bash (macOS / Linux)"), "Must have Bash tab");

  // Copy button
  assert.ok(content.includes("handleCopy"), "Must have copy handler");
  assert.ok(content.includes("navigator.clipboard.writeText"), "Must write to clipboard");

  // Zero && in reproduction commands list
  const reproductionSection = content.substring(content.indexOf('id="reproduction"'));
  assert.ok(!reproductionSection.includes("&&"), 'Reproduction commands must not contain "&&"');

  // OS-specific venv paths
  assert.ok(content.includes("Scripts\\\\python.exe") || content.includes("Scripts\\python.exe"), "PowerShell commands must use Scripts\\python.exe");
  assert.ok(content.includes("./.venv/bin/python"), "Bash commands must use ./.venv/bin/python");
});

test("About: Two-column desktop layout with sticky TOC and single-column mobile", () => {
  const aboutPath = path.resolve(__dirname, "../src/app/about/page.tsx");
  const content = fs.readFileSync(aboutPath, "utf-8");

  // Desktop TOC
  assert.ok(content.includes("hidden lg:block"), "TOC must be hidden on mobile and visible on desktop");
  assert.ok(content.includes("sticky top-20"), "TOC must be sticky on desktop");
  assert.ok(content.includes("lg:flex lg:gap-8"), "Main container must use flex on desktop");
});
