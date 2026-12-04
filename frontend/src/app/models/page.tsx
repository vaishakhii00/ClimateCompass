"use client";

import React, { useState, useMemo } from "react";
import { getSurrogateMetrics } from "@/lib/data";
import { getModelLeaderboardRows, getSiteStats } from "@/lib/stats";
import { CITIES_DATA } from "@/lib/constants";
import { CityKey } from "@/types";
import { Badge } from "@/components/ui/Badge";
import {
  Activity,
  Award,
  FileText,
  Info,
  AlertTriangle,
  ArrowUpDown,
  ArrowUp,
  ArrowDown
} from "lucide-react";

type SortKey = "name" | "type" | "cvF1" | "holdoutF1" | "ci" | "status";

export default function ModelLabPage() {
  const surrMetrics = getSurrogateMetrics();
  const stats = useMemo(() => getSiteStats(), []);
  const rawModels = useMemo(() => getModelLeaderboardRows(), []);
  const [activeTab, setActiveTab] = useState<"leaderboard" | "surrogates" | "phases">("leaderboard");

  // Sorting state for leaderboard
  const [sortKey, setSortKey] = useState<SortKey>("holdoutF1");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir(key === "cvF1" || key === "holdoutF1" ? "desc" : "asc");
    }
  };

  const sortedModels = useMemo(() => {
    return [...rawModels].sort((a, b) => {
      let cmp = 0;
      if (sortKey === "cvF1" || sortKey === "holdoutF1") {
        cmp = a[sortKey] - b[sortKey];
      } else {
        cmp = a[sortKey].localeCompare(b[sortKey]);
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [rawModels, sortKey, sortDir]);

  // 5 Cities x 5 Targets Matrix
  const cities: CityKey[] = ["Jodhpur", "Mumbai", "New_Delhi", "Bengaluru", "Shimla"];
  const targets = ["O1_ml", "warm_ml", "cool_ml", "O1_adapt", "O2"] as const;

  const targetLabels: Record<string, string> = {
    O1_ml: "O1 ML Discomfort (%)",
    warm_ml: "Warm ML (%)",
    cool_ml: "Cool ML (%)",
    O1_adapt: "O1 Adapt Discomfort (%)",
    O2: "O2 HVAC Energy (kWh/m²)"
  };

  const getMetric = (city: CityKey, target: string) => {
    return surrMetrics.find((m) => m.city === city && m.target === target);
  };

  // Evidence log milestones timeline without "Phase N"
  const milestones = [
    {
      title: "Data Audit & Integrity",
      status: "DONE",
      evidence: "E-001..E-003",
      details: `${stats.surveyRecords.toLocaleString("en-US")} DB II rows verified. Indian EPW weather provenance checked and EnergyPlus smoke test passed.`
    },
    {
      title: "EDA & Baseline Recalculation",
      status: "DONE",
      evidence: "E-004..E-007",
      details: "3-class TSV balance audited. Imputation of radiant temperature strictly banned (D-005)."
    },
    {
      title: "Clean Data & Comfort Models",
      status: "DONE",
      evidence: "E-008..E-015",
      details: `${stats.cleanCompleteCase.toLocaleString("en-US")} complete cases isolated. S1 evaluated as ${stats.s1.status} (${stats.s1.margin.toFixed(4)} margin vs Adaptive 90%). ML Champion serialized.`
    },
    {
      title: "Batch Simulation Engine",
      status: "DONE",
      evidence: "E-016..E-017",
      details: `${stats.totalSimulations.toLocaleString("en-US")} EnergyPlus runs dispatched across ${stats.flagshipCitiesCount} flagship cities with ${stats.completionPct}% completion (${stats.completedSimulations.toLocaleString("en-US")} successful runs).`
    },
    {
      title: "Coupling & XGBoost Surrogates",
      status: "DONE",
      evidence: "E-018..E-019",
      details: `${stats.hourlyRecordsMillions}M hourly series scored by dual judges. ${stats.surrogateTotal} surrogates tuned with Optuna; S2 PARTIAL (${stats.surrogatePassing}/${stats.surrogateTotal} pass).`
    },
    {
      title: "NSGA-II Multi-Objective Optimization",
      status: "DONE",
      evidence: "E-020",
      details: `${stats.paretoDesignsCount} Pareto designs derived. ${stats.verifiedDesignsTotal} verified in EnergyPlus (${stats.verifiedBeatingBoth}/${stats.verifiedDesignsTotal} beat both baselines). S3 PASS confirmed across all ${stats.flagshipCitiesCount} climate zones.`
    },
    {
      title: "TreeExplainer SHAP & Dashboard",
      status: "DONE",
      evidence: "E-021",
      details: "Global SHAP attributions and interactive decision-support web app built with automated verification checks."
    },
    {
      title: "Packaging & Claims Audit",
      status: "DONE (FROZEN)",
      evidence: "E-022..E-024",
      details: "Numerical outputs linked to source JSON artifacts and literal evidence logs."
    }
  ];

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-[var(--ink-2)]/60 shrink-0" />;
    }
    return sortDir === "asc" ? (
      <ArrowUp className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" />
    );
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="border-b border-[var(--line)] pb-4">
        <h1 className="text-3xl font-semibold text-[var(--ink)] tracking-tight flex items-center space-x-3">
          <Activity className="w-7 h-7 text-[var(--primary)]" />
          <span>Model Lab & Benchmark Registry</span>
        </h1>
        <p className="text-sm text-[var(--ink-2)] mt-1 max-w-2xl">
          Empirical classification benchmarks, XGBoost surrogate response surfaces, and literal verification evidence.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex items-center space-x-1 p-1 bg-[var(--surface-2)] border border-[var(--line)] rounded-[8px]">
        <button
          onClick={() => setActiveTab("leaderboard")}
          className={`py-2 px-4 rounded-[6px] font-medium text-xs transition ${
            activeTab === "leaderboard"
              ? "bg-[var(--surface)] text-[var(--ink)] font-semibold shadow-sm border border-[var(--line)]"
              : "text-[var(--ink-2)] hover:text-[var(--ink)]"
          }`}
        >
          Comfort models
        </button>
        <button
          onClick={() => setActiveTab("surrogates")}
          className={`py-2 px-4 rounded-[6px] font-medium text-xs transition ${
            activeTab === "surrogates"
              ? "bg-[var(--surface)] text-[var(--ink)] font-semibold shadow-sm border border-[var(--line)]"
              : "text-[var(--ink-2)] hover:text-[var(--ink)]"
          }`}
        >
          Fast estimators ({stats.surrogateTotal})
        </button>
        <button
          onClick={() => setActiveTab("phases")}
          className={`py-2 px-4 rounded-[6px] font-medium text-xs transition ${
            activeTab === "phases"
              ? "bg-[var(--surface)] text-[var(--ink)] font-semibold shadow-sm border border-[var(--line)]"
              : "text-[var(--ink-2)] hover:text-[var(--ink)]"
          }`}
        >
          Evidence log
        </button>
      </div>

      {/* TAB 1: Comfort Model Leaderboard */}
      {activeTab === "leaderboard" && (
        <div className="rounded-[8px] border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-[var(--ink)]">
                Comfort sensation models evaluated on identical complete cases ({stats.cleanCompleteCase.toLocaleString("en-US")} rows)
              </h2>
              <p className="text-xs text-[var(--ink-2)] mt-0.5">
                Evaluation under GroupKFold and Leave-One-Köppen-Group-Out cross-validation from <code>models_leaderboard.json</code>.
              </p>
            </div>
          </div>

          {/* Plain statement above table */}
          <div className="p-4 rounded-[var(--radius)] bg-[var(--surface-2)] border border-[var(--line)] text-[13px] text-[var(--ink)] flex items-start space-x-2.5">
            <Info className="w-4 h-4 text-[var(--primary)] shrink-0 mt-0.5" />
            <p className="font-medium leading-relaxed">
              The best ML model scored {stats.s1.absMargin.toFixed(4)} lower than the adaptive baseline, so it is not claimed to be better.
            </p>
          </div>

          <div className="overflow-x-auto rounded-[var(--radius)] border border-[var(--line)]">
            <table className="w-full text-xs tabular-nums text-left divide-y divide-[var(--line)] border-collapse">
              <thead>
                <tr className="bg-[var(--surface-2)] text-[var(--ink-2)] sticky top-16 z-10 shadow-sm border-b border-[var(--line)]">
                  <th
                    onClick={() => handleSort("name")}
                    className="py-3 px-4 text-left cursor-pointer hover:text-[var(--ink)] select-none bg-[var(--surface-2)]"
                  >
                    <div className="flex items-center space-x-1.5">
                      <span>Model name</span>
                      {renderSortIcon("name")}
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort("type")}
                    className="py-3 px-4 text-left cursor-pointer hover:text-[var(--ink)] select-none bg-[var(--surface-2)]"
                  >
                    <div className="flex items-center space-x-1.5">
                      <span>Type</span>
                      {renderSortIcon("type")}
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort("cvF1")}
                    className="py-3 px-4 text-right cursor-pointer hover:text-[var(--ink)] select-none bg-[var(--surface-2)]"
                  >
                    <div className="flex items-center justify-end space-x-1.5">
                      <span>CV Macro-F1</span>
                      {renderSortIcon("cvF1")}
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort("holdoutF1")}
                    className="py-3 px-4 text-right cursor-pointer hover:text-[var(--ink)] select-none bg-[var(--surface-2)]"
                  >
                    <div className="flex items-center justify-end space-x-1.5">
                      <span>Holdout Macro-F1</span>
                      {renderSortIcon("holdoutF1")}
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort("ci")}
                    className="py-3 px-4 text-right cursor-pointer hover:text-[var(--ink)] select-none bg-[var(--surface-2)]"
                  >
                    <div className="flex items-center justify-end space-x-1.5">
                      <span>95% Bootstrap CI</span>
                      {renderSortIcon("ci")}
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort("status")}
                    className="py-3 px-4 text-left cursor-pointer hover:text-[var(--ink)] select-none min-w-[140px] whitespace-nowrap bg-[var(--surface-2)]"
                  >
                    <div className="flex items-center space-x-1.5">
                      <span>Status</span>
                      {renderSortIcon("status")}
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)] text-[var(--ink)] bg-[var(--surface)]">
                {sortedModels.map((m, idx) => (
                  <tr
                    key={idx}
                    className={`transition hover:bg-[var(--surface-2)]/60 ${
                      m.status === "Best Baseline"
                        ? "font-semibold bg-[var(--surface-2)]/30"
                        : m.status === "ML Champion"
                        ? "font-semibold"
                        : ""
                    }`}
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center space-x-2">
                        {m.status === "Best Baseline" && <Award className="w-4 h-4 text-[var(--warn)] shrink-0" />}
                        {m.status === "ML Champion" && <Award className="w-4 h-4 text-[var(--primary)] shrink-0" />}
                        <span>{m.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[var(--ink-2)]">{m.type}</td>
                    <td className="py-3 px-4 text-right tabular-nums">{m.cvF1.toFixed(4)}</td>
                    <td className="py-3 px-4 text-right tabular-nums font-semibold">{m.holdoutF1.toFixed(4)}</td>
                    <td className="py-3 px-4 text-right tabular-nums text-[var(--ink-2)]">{m.ci}</td>
                    <td className="py-3 px-4 min-w-[140px] whitespace-nowrap">
                      <span className="inline-block whitespace-nowrap px-2.5 py-0.5 rounded-[4px] text-[13px] bg-[var(--surface-2)] border border-[var(--line)] font-medium">
                        {m.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Surrogate Accuracy Heatmap Matrix */}
      {activeTab === "surrogates" && (
        <div className="rounded-[8px] border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[var(--ink)]">
                {stats.surrogateTotal} XGBoost surrogate accuracy matrix (R² test scores)
              </h2>
              <p className="text-xs text-[var(--ink-2)] mt-0.5">
                Target: R² ≥ {stats.r2Threshold.toFixed(2)} on held-out test designs. S2 status: <strong>PARTIAL ({stats.surrogatePassing}/{stats.surrogateTotal} PASS)</strong>. Mean O2 R² = {stats.meanO2R2.toFixed(3)}.
              </p>
            </div>
            <div className="flex items-center space-x-2 text-xs shrink-0">
              <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-[4px] bg-[var(--good)]/10 text-[var(--good)] border border-[var(--good)]/30 font-medium">
                <span>Passing: R² ≥ {stats.r2Threshold.toFixed(2)}</span>
              </span>
              <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-[4px] bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-500/40 font-medium">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>Failing: R² &lt; {stats.r2Threshold.toFixed(2)}</span>
              </span>
            </div>
          </div>

          <div className="overflow-x-auto rounded-[var(--radius)] border border-[var(--line)]">
            <table className="w-full text-xs tabular-nums text-left divide-y divide-[var(--line)] border-collapse">
              <thead>
                <tr className="bg-[var(--surface-2)] text-[var(--ink-2)] sticky top-16 z-10 shadow-sm border-b border-[var(--line)]">
                  <th className="py-3 px-4 text-left bg-[var(--surface-2)]">Climate zone station</th>
                  {targets.map((t) => (
                    <th key={t} className="py-3 px-4 text-right bg-[var(--surface-2)]">{targetLabels[t]}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)] text-[var(--ink)] bg-[var(--surface)]">
                {cities.map((city) => (
                  <tr key={city} className="hover:bg-[var(--surface-2)]/60 transition">
                    <td className="py-3 px-4 text-left font-semibold">
                      <div className="flex items-center space-x-2">
                        <span>{CITIES_DATA[city].name}</span>
                        <span className="text-[13px] text-[var(--ink-2)] font-normal">({CITIES_DATA[city].climateCode})</span>
                      </div>
                    </td>
                    {targets.map((t) => {
                      const m = getMetric(city, t);
                      const r2 = m?.r2 ?? 0;
                      const passes = r2 >= stats.r2Threshold;

                      if (!passes) {
                        return (
                          <td key={t} className="py-3 px-4 text-right">
                            <span
                              className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-[4px] font-semibold text-xs bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-500/40 shadow-sm"
                              title={`MAE: ${m?.mae?.toFixed(2) ?? '—'}, NMAE: ${m?.nmae_pct?.toFixed(1) ?? '—'}% (Below ${stats.r2Threshold.toFixed(2)} threshold)`}
                            >
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                              <span>{r2.toFixed(4)}</span>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">Fail</span>
                            </span>
                          </td>
                        );
                      }

                      // Heatmap shading for passing cells
                      const isHighAccuracy = r2 >= 0.985;
                      return (
                        <td key={t} className="py-3 px-4 text-right">
                          <span
                            className={`inline-block px-2.5 py-1 rounded-[4px] font-semibold text-xs ${
                              isHighAccuracy
                                ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30"
                                : "bg-[var(--good)]/10 text-[var(--good)] border border-[var(--good)]/30"
                            }`}
                            title={`MAE: ${m?.mae?.toFixed(2) ?? '—'}, NMAE: ${m?.nmae_pct?.toFixed(1) ?? '—'}%`}
                          >
                            {r2.toFixed(4)}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="p-4 rounded-[var(--radius)] bg-[var(--surface-2)] border border-[var(--line)] text-xs text-[var(--ink-2)] flex items-start space-x-2.5">
            <Info className="w-4 h-4 text-[var(--warn)] shrink-0 mt-0.5" />
            <span className="text-[13px] leading-relaxed">
              <strong>Threshold rule: R² ≥ {stats.r2Threshold.toFixed(2)}</strong>. Targets falling below {stats.r2Threshold.toFixed(2)} are highlighted above:{" "}
              <strong>
                {stats.surrogateFailing.map((f) => `${f.city.replace("_", " ")} ${f.target} (R² = ${f.r2.toFixed(4)})`).join(", ")}
              </strong>. All {cities.length} annual HVAC energy surrogates (O2) achieved mean R² = {stats.meanO2R2.toFixed(3)}.
            </span>
          </div>
        </div>
      )}

      {/* TAB 3: Evidence Log without Phase N */}
      {activeTab === "phases" && (
        <div className="space-y-4">
          <div className="rounded-[8px] border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4">
            <h2 className="text-lg font-semibold text-[var(--ink)] flex items-center space-x-2">
              <FileText className="w-5 h-5 text-[var(--primary)]" />
              <span>Project milestones & verification evidence log</span>
            </h2>
            <p className="text-xs text-[var(--ink-2)]">
              Strict evidence gating contract: zero claims without literal command execution logs in <code>reports/evidence/</code>.
            </p>

            <div className="divide-y divide-[var(--line)]">
              {milestones.map((m, idx) => (
                <div key={idx} className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2">
                      <span className="font-semibold text-sm text-[var(--ink)]">{m.title}</span>
                      <Badge variant="good">
                        {m.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-[var(--ink-2)]">{m.details}</p>
                  </div>

                  <div className="flex items-center space-x-2 text-xs text-[var(--ink-2)] shrink-0">
                    <FileText className="w-3.5 h-3.5 text-[var(--ink-2)]" />
                    <span>Evidence: <code className="text-[var(--ink)] font-medium">[{m.evidence}]</code></span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
