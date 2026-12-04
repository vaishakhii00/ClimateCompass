"use client";

import React, { useState, useMemo } from "react";
import { getShapSummary } from "@/lib/data";
import { getSurrogateShapFeatures } from "@/lib/metrics";
import { getDb2ShapImportance, getSurrogateNormalizedImportance } from "@/lib/stats";
import { CITIES_DATA } from "@/lib/constants";
import { CityKey } from "@/types";
import {
  Sparkles,
  Layers,
  Thermometer,
  Table as TableIcon,
  BarChart3,
  MapPin,
  Target,
  FileCode,
  Info
} from "lucide-react";

interface HorizontalBarItem {
  key: string;
  name: string;
  value: number;
  pct?: number;
  cool?: number;
  displayValue: string;
  detail: string;
  extra?: string;
}

export default function ExplainPage() {
  const shapData = getShapSummary();
  const [selectedCity, setSelectedCity] = useState<CityKey>("Jodhpur");
  const [selectedTarget, setSelectedTarget] = useState<"O1_ml" | "O1_adapt" | "O2">("O1_ml");

  const [showDb2Table, setShowDb2Table] = useState(false);
  const [showEnvelopeTable, setShowEnvelopeTable] = useState(false);
  const [showCityTable, setShowCityTable] = useState(false);

  // 1. ML Champion Comfort Model Feature Importance from shap_summary.json:champion_db2
  const db2Items = useMemo(() => getDb2ShapImportance(), []);

  // 2. Normalized mean |SHAP| across all 25 surrogate models from shap_summary.json:surrogates
  const envelopeItems = useMemo(() => getSurrogateNormalizedImportance(), []);

  // 3. City-specific empirical surrogate feature drivers from shap_summary.json
  const cityFeaturesRaw = useMemo(() => {
    return getSurrogateShapFeatures(selectedCity, selectedTarget);
  }, [selectedCity, selectedTarget]);

  const readableFeatureName = (rawName: string): string => {
    const map: Record<string, string> = {
      "wwr": "Window-to-wall ratio (WWR)",
      "wall_insulation_thickness": "Wall insulation thickness",
      "roof_insulation_thickness": "Roof insulation thickness",
      "shading_depth": "Overhang shading depth",
      "roof_solar_absorptance": "Roof solar absorptance",
      "ventilation_ach": "Natural ventilation rate",
      "wall_mass_light": "Wall mass: Light (sheet)",
      "orientation": "Orientation (azimuth)",
      "wall_mass_heavy": "Wall mass: Heavy (concrete)",
      "wall_mass_medium": "Wall mass: Medium (clay brick)"
    };
    return map[rawName] || rawName;
  };

  const cityItems: HorizontalBarItem[] = useMemo(() => {
    return cityFeaturesRaw.map(f => ({
      key: f.feature,
      name: readableFeatureName(f.feature),
      value: f.mean_abs_shap,
      displayValue: f.mean_abs_shap.toFixed(2),
      detail: `Empirical sensitivity driver for ${selectedCity} under ${selectedTarget} surrogate evaluation.`
    })).sort((a, b) => b.value - a.value);
  }, [cityFeaturesRaw, selectedCity, selectedTarget]);

  const targetLabel = selectedTarget === "O1_ml"
    ? "Discomfort (ML Judge)"
    : selectedTarget === "O1_adapt"
    ? "Discomfort (Adaptive 90%)"
    : "HVAC Energy";

  const targetUnit = selectedTarget === "O2" ? "kWh/m²/yr" : "% discomfort";

  return (
    <div className="space-y-8 pb-16">
      {/* Header */}
      <div className="border-b border-[var(--line)] pb-4">
        <h1 className="text-3xl font-semibold text-[var(--ink)] tracking-tight flex items-center space-x-3">
          <Sparkles className="w-7 h-7 text-[var(--primary)]" />
          <span>Explainability & SHAP Feature Attribution</span>
        </h1>
        <p className="text-sm text-[var(--ink-2)] mt-1.5 max-w-3xl leading-relaxed">
          TreeExplainer SHAP values quantify feature contributions for the champion comfort model and surrogate estimators.
          Attributions indicate the relative impact of physiological variables and envelope parameters on discomfort hours and HVAC energy.
        </p>
      </div>

      {/* Grid: Global Model SHAP & Surrogate Sensitivity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Card 1: Comfort Model Physiological SHAP */}
        <div className="min-w-0 rounded-[8px] border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--primary)] tracking-wide uppercase">
                Phase 6 global attribution
              </span>
              <button
                onClick={() => setShowDb2Table(!showDb2Table)}
                className="text-xs font-medium text-[var(--link)] hover:underline flex items-center space-x-1"
                aria-expanded={showDb2Table}
              >
                {showDb2Table ? <BarChart3 className="w-3.5 h-3.5" /> : <TableIcon className="w-3.5 h-3.5" />}
                <span>{showDb2Table ? "Show as chart" : "Show as table"}</span>
              </button>
            </div>
            <h2 className="text-lg font-semibold text-[var(--ink)]">
              ML champion comfort model feature importance
            </h2>
            <p className="text-xs text-[var(--ink-2)]">
              Mean absolute SHAP impact computed across ASHRAE DB II complete-case evaluation records.
            </p>
            <div className="text-[13px] text-[var(--ink-2)] bg-[var(--surface-2)] p-2.5 rounded-[6px] border border-[var(--line)]">
              <span className="font-semibold text-[var(--ink)]">How to read this: </span>
              Bars represent the average magnitude of change (|SHAP|) that each physiological variable causes in predicted thermal comfort.
            </div>
          </div>

          {/* Chart or Table */}
          {showDb2Table ? (
            <div className="overflow-x-auto rounded-[var(--radius)] border border-[var(--line)]">
              <table className="w-full text-left text-[13px] border-collapse">
                <thead>
                  <tr className="bg-[var(--surface-2)] border-b border-[var(--line)] text-[var(--ink)] font-semibold">
                    <th className="py-2.5 px-3">Physiological variable</th>
                    <th className="py-2.5 px-3 text-right">Mean |SHAP|</th>
                    <th className="py-2.5 px-3">Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {db2Items.map((item) => (
                    <tr key={item.key} className="hover:bg-[var(--surface-2)] transition-colors">
                      <td className="py-2 px-3 font-medium text-[var(--ink)]">{item.name}</td>
                      <td className="py-2 px-3 text-right font-mono font-semibold text-[var(--ink)] tabular-nums">
                        {item.displayValue}
                      </td>
                      <td className="py-2 px-3 text-xs text-[var(--ink-2)]">{item.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto pb-1">
              <div className="min-w-[440px] sm:min-w-0 space-y-2.5 py-2">
                {db2Items.map((item) => {
                  const maxVal = Math.max(0.35, ...db2Items.map((d) => d.value));
                  const widthPct = Math.min(100, Math.max(3, (item.value / maxVal) * 100));
                  return (
                    <div key={item.key} className="flex items-center space-x-3 text-[13px]">
                      <div
                        className="w-[210px] min-w-[210px] shrink-0 text-right font-medium text-[var(--ink)] line-clamp-2 leading-snug"
                        title={item.name}
                      >
                        {item.name}
                      </div>
                      <div className="flex-1 flex items-center space-x-2">
                        <div className="flex-1 bg-[var(--surface-2)] h-7 rounded-[4px] overflow-hidden flex items-center p-0.5">
                          <div
                            style={{ width: `${widthPct}%` }}
                            className="h-full bg-[var(--link)] rounded-[3px] transition-all duration-300"
                          />
                        </div>
                        <span className="w-12 shrink-0 text-left font-mono font-semibold text-[13px] text-[var(--ink)] tabular-nums">
                          {item.displayValue}
                        </span>
                      </div>
                    </div>
                  );
                })}

                {/* X-Axis Scale & Title */}
                <div className="pt-2 pl-[222px] pr-12">
                  <div className="flex justify-between text-[11px] font-mono text-[var(--ink-2)] border-t border-[var(--line)] pt-1">
                    <span>0.00</span>
                    <span>0.10</span>
                    <span>0.20</span>
                    <span>0.30</span>
                    <span>0.35</span>
                  </div>
                  <div className="text-left text-[13px] font-semibold text-[var(--ink-2)] mt-1.5">
                    Mean |SHAP| (impact on prediction)
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Neutral Scientific Insight */}
          <div className="p-3 rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)] text-xs text-[var(--ink)] space-y-1">
            <div className="font-semibold text-[var(--ink)] flex items-center space-x-1.5">
              <Thermometer className="w-3.5 h-3.5 text-[var(--primary)]" />
              <span>Key physiological finding (Decision D-005):</span>
            </div>
            <p className="text-[12px] leading-relaxed text-[var(--ink-2)]">
              {(() => {
                const tr = db2Items.find((d) => d.key === "tr");
                const ta = db2Items.find((d) => d.key === "ta");
                if (!tr || !ta) return "SHAP attributions are loaded from shap_summary.json.";
                return `Mean radiant temperature (Tr) exhibits a mean |SHAP| impact of ${tr.value.toFixed(3)} overall and ${tr.cool.toFixed(3)} under cool sensation conditions, comparable to indoor air temperature (Ta = ${ta.value.toFixed(3)} overall). This indicates why assuming Tr equals Ta obscures radiative heat transfer in thermal comfort models.`;
              })()}
            </p>
          </div>
        </div>

        {/* Card 2: Envelope Design Variable Sensitivity */}
        <div className="min-w-0 rounded-[8px] border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--primary)] tracking-wide uppercase">
                Surrogate model sensitivity
              </span>
              <button
                onClick={() => setShowEnvelopeTable(!showEnvelopeTable)}
                className="text-xs font-medium text-[var(--link)] hover:underline flex items-center space-x-1"
                aria-expanded={showEnvelopeTable}
              >
                {showEnvelopeTable ? <BarChart3 className="w-3.5 h-3.5" /> : <TableIcon className="w-3.5 h-3.5" />}
                <span>{showEnvelopeTable ? "Show as chart" : "Show as table"}</span>
              </button>
            </div>
            <h2 className="text-lg font-semibold text-[var(--ink)]">
              Envelope design variables importance ranking
            </h2>
            <p className="text-xs text-[var(--ink-2)]">
              Normalized mean |SHAP| shares across all 25 XGBoost surrogate models (5 cities × 5 targets).
            </p>
            <div className="text-[13px] text-[var(--ink-2)] bg-[var(--surface-2)] p-2.5 rounded-[6px] border border-[var(--line)]">
              <span className="font-semibold text-[var(--ink)]">How it is computed: </span>
              For each surrogate model in <code>shap_summary.json</code>, feature mean |SHAP| is divided by the model&apos;s total mean |SHAP| (combining wall mass levels), then averaged equally across all 25 models.
            </div>
          </div>

          {/* Chart or Table */}
          {showEnvelopeTable ? (
            <div className="overflow-x-auto rounded-[var(--radius)] border border-[var(--line)]">
              <table className="w-full text-left text-[13px] border-collapse">
                <thead>
                  <tr className="bg-[var(--surface-2)] border-b border-[var(--line)] text-[var(--ink)] font-semibold">
                    <th className="py-2.5 px-3">Envelope variable</th>
                    <th className="py-2.5 px-3 text-right">Normalized share</th>
                    <th className="py-2.5 px-3">Physical mechanism</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {envelopeItems.map((item) => (
                    <tr key={item.key} className="hover:bg-[var(--surface-2)] transition-colors">
                      <td className="py-2 px-3 font-medium text-[var(--ink)]">{item.name}</td>
                      <td className="py-2 px-3 text-right font-mono font-semibold text-[var(--ink)] tabular-nums">
                        {item.displayValue}
                      </td>
                      <td className="py-2 px-3 text-xs text-[var(--ink-2)]">{item.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto pb-1">
              <div className="min-w-[440px] sm:min-w-0 space-y-2.5 py-2">
                {envelopeItems.map((item) => {
                  const maxVal = 0.40;
                  const widthPct = Math.min(100, Math.max(3, (item.value / maxVal) * 100));
                  return (
                    <div key={item.key} className="flex items-center space-x-3 text-[13px]">
                      <div
                        className="w-[210px] min-w-[210px] shrink-0 text-right font-medium text-[var(--ink)] line-clamp-2 leading-snug"
                        title={item.name}
                      >
                        {item.name}
                      </div>
                      <div className="flex-1 flex items-center space-x-2">
                        <div className="flex-1 bg-[var(--surface-2)] h-7 rounded-[4px] overflow-hidden flex items-center p-0.5">
                          <div
                            style={{ width: `${widthPct}%` }}
                            className="h-full bg-[var(--primary)] rounded-[3px] transition-all duration-300"
                          />
                        </div>
                        <span className="w-12 shrink-0 text-left font-mono font-semibold text-[13px] text-[var(--ink)] tabular-nums">
                          {item.displayValue}
                        </span>
                      </div>
                    </div>
                  );
                })}

                {/* X-Axis Scale & Title */}
                <div className="pt-2 pl-[222px] pr-12">
                  <div className="flex justify-between text-[11px] font-mono text-[var(--ink-2)] border-t border-[var(--line)] pt-1">
                    <span>0%</span>
                    <span>10%</span>
                    <span>20%</span>
                    <span>30%</span>
                    <span>40%</span>
                  </div>
                  <div className="text-left text-[13px] font-semibold text-[var(--ink-2)] mt-1.5">
                    Normalized mean |SHAP| share (%)
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Neutral Scientific Insight */}
          <div className="p-3 rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)] text-xs text-[var(--ink)] space-y-1">
            <div className="font-semibold text-[var(--ink)] flex items-center space-x-1.5">
              <Layers className="w-3.5 h-3.5 text-[var(--primary)]" />
              <span>Architectural insight:</span>
            </div>
            <p className="text-[12px] leading-relaxed text-[var(--ink-2)]">
              {envelopeItems.length >= 2
                ? `${envelopeItems[0].name} (${envelopeItems[0].displayValue}) and ${envelopeItems[1].name} (${envelopeItems[1].displayValue}) together account for ${(envelopeItems[0].pct + envelopeItems[1].pct).toFixed(1)}% of average normalized SHAP attribution across the 25 surrogate models.`
                : "Surrogate attributions are computed from shap_summary.json."}
            </p>
          </div>
        </div>
      </div>

      {/* Section 3: City-Specific Empirical Surrogate Sensitivities */}
      <div className="min-w-0 rounded-[8px] border border-[var(--line)] bg-[var(--surface)] p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--line)] pb-4">
          <div>
            <span className="text-xs font-semibold text-[var(--primary)] tracking-wide uppercase">
              City-specific sensitivity
            </span>
            <h2 className="text-lg font-semibold text-[var(--ink)] mt-0.5">
              Empirical surrogate feature drivers in {CITIES_DATA[selectedCity]?.name || selectedCity}
            </h2>
            <p className="text-xs text-[var(--ink-2)] mt-0.5">
              Target: <span className="font-semibold text-[var(--ink)]">{targetLabel}</span> ({targetUnit}).
            </p>
          </div>

          {/* City Selector Buttons */}
          <div className="flex flex-wrap items-center gap-1.5 bg-[var(--surface-2)] p-1 rounded-[6px] border border-[var(--line)]">
            {(Object.keys(CITIES_DATA) as CityKey[]).map((cityKey) => {
              const active = selectedCity === cityKey;
              return (
                <button
                  key={cityKey}
                  onClick={() => setSelectedCity(cityKey)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-[4px] transition-all flex items-center space-x-1 ${
                    active
                      ? "bg-[var(--surface)] text-[var(--primary)] font-semibold shadow-sm border border-[var(--line)]"
                      : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                  }`}
                >
                  <MapPin className="w-3 h-3" />
                  <span>{CITIES_DATA[cityKey].name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Target Switcher & Table Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[var(--ink)] flex items-center space-x-1">
              <Target className="w-3.5 h-3.5 text-[var(--primary)]" />
              <span>Objective:</span>
            </span>
            <div className="inline-flex flex-wrap rounded-[6px] border border-[var(--line)] bg-[var(--surface-2)] p-0.5 text-xs">
              <button
                onClick={() => setSelectedTarget("O1_ml")}
                className={`px-2.5 py-1 rounded-[4px] font-medium transition-colors ${
                  selectedTarget === "O1_ml"
                    ? "bg-[var(--surface)] text-[var(--ink)] font-semibold shadow-sm"
                    : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                }`}
              >
                Discomfort (ML)
              </button>
              <button
                onClick={() => setSelectedTarget("O1_adapt")}
                className={`px-2.5 py-1 rounded-[4px] font-medium transition-colors ${
                  selectedTarget === "O1_adapt"
                    ? "bg-[var(--surface)] text-[var(--ink)] font-semibold shadow-sm"
                    : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                }`}
              >
                Discomfort (Adaptive)
              </button>
              <button
                onClick={() => setSelectedTarget("O2")}
                className={`px-2.5 py-1 rounded-[4px] font-medium transition-colors ${
                  selectedTarget === "O2"
                    ? "bg-[var(--surface)] text-[var(--ink)] font-semibold shadow-sm"
                    : "text-[var(--ink-2)] hover:text-[var(--ink)]"
                }`}
              >
                HVAC Energy (O2)
              </button>
            </div>
          </div>

          <button
            onClick={() => setShowCityTable(!showCityTable)}
            className="text-xs font-medium text-[var(--link)] hover:underline flex items-center space-x-1 self-start sm:self-auto"
            aria-expanded={showCityTable}
          >
            {showCityTable ? <BarChart3 className="w-3.5 h-3.5" /> : <TableIcon className="w-3.5 h-3.5" />}
            <span>{showCityTable ? "Show as chart" : "Show as table"}</span>
          </button>
        </div>

        <div className="text-[13px] text-[var(--ink-2)] bg-[var(--surface-2)] p-2.5 rounded-[6px] border border-[var(--line)]">
          <span className="font-semibold text-[var(--ink)]">How to read this: </span>
          Bars quantify the empirical mean absolute SHAP impact of each design variable on {targetLabel.toLowerCase()} in {CITIES_DATA[selectedCity]?.name}.
        </div>

        {/* City Chart or Table */}
        {showCityTable ? (
          <div className="overflow-x-auto rounded-[var(--radius)] border border-[var(--line)]">
            <table className="w-full text-left text-[13px] border-collapse">
              <thead>
                <tr className="bg-[var(--surface-2)] border-b border-[var(--line)] text-[var(--ink)] font-semibold">
                  <th className="py-2.5 px-3">Design parameter</th>
                  <th className="py-2.5 px-3 text-right">Mean |SHAP|</th>
                  <th className="py-2.5 px-3">Context</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {cityItems.map((item, idx) => (
                  <tr key={item.key} className="hover:bg-[var(--surface-2)] transition-colors">
                    <td className="py-2 px-3 font-medium text-[var(--ink)]">
                      <span className="text-xs text-[var(--ink-2)] font-mono mr-2">#{idx + 1}</span>
                      {item.name}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-semibold text-[var(--ink)] tabular-nums">
                      {item.displayValue}
                    </td>
                    <td className="py-2 px-3 text-xs text-[var(--ink-2)]">{item.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto pb-1">
            <div className="min-w-[440px] sm:min-w-0 space-y-2.5 py-2">
              {cityItems.map((item) => {
                const maxVal = Math.max(...cityItems.map(c => c.value), 1.0);
                const widthPct = Math.min(100, Math.max(3, (item.value / maxVal) * 100));
                return (
                  <div key={item.key} className="flex items-center space-x-3 text-[13px]">
                    <div
                      className="w-[210px] min-w-[210px] shrink-0 text-right font-medium text-[var(--ink)] line-clamp-2 leading-snug"
                      title={item.name}
                    >
                      {item.name}
                    </div>
                    <div className="flex-1 flex items-center space-x-2">
                      <div className="flex-1 bg-[var(--surface-2)] h-7 rounded-[4px] overflow-hidden flex items-center p-0.5">
                        <div
                          style={{ width: `${widthPct}%` }}
                          className="h-full bg-[var(--good)] rounded-[3px] transition-all duration-300"
                        />
                      </div>
                      <span className="w-16 shrink-0 text-left font-mono font-semibold text-[13px] text-[var(--ink)] tabular-nums">
                        {item.displayValue}
                      </span>
                    </div>
                  </div>
                );
              })}

              {/* Scale Label */}
              <div className="pt-2 pl-[222px] pr-16 text-left text-[13px] font-semibold text-[var(--ink-2)] border-t border-[var(--line)]">
                Mean |SHAP| (impact on prediction)
              </div>
            </div>
          </div>
        )}

        {/* City Insight */}
        {cityItems.length > 0 && (
          <div className="p-3 rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)] text-xs text-[var(--ink)] space-y-1">
            <span className="font-semibold text-[var(--ink)]">Regional sensitivity summary:</span>
            <p className="text-[12px] leading-relaxed text-[var(--ink-2)]">
              In {CITIES_DATA[selectedCity]?.name}, {cityItems[0]?.name.toLowerCase()} is the leading sensitivity driver with a mean |SHAP| of {cityItems[0]?.displayValue} on {targetLabel.toLowerCase()}.
              This suggests that passive interventions in this climate zone should prioritize {cityItems[0]?.name.toLowerCase()} to modulate thermal performance.
            </p>
          </div>
        )}

        {/* Section 4: Transparent Disclosure on Local Waterfall Attribution */}
        <div className="rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <FileCode className="w-4 h-4 text-[var(--warn)]" />
              <h3 className="text-sm font-semibold text-[var(--ink)]">
                Local Instance Attribution (Micro-Waterfall Decomposition)
              </h3>
            </div>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[var(--surface)] border border-[var(--line)] text-[var(--ink-2)]">
              Status: Not available in static export
            </span>
          </div>

          <p className="text-xs text-[var(--ink-2)] leading-relaxed">
            Single-building additive micro-waterfalls require evaluating candidate design vectors against Reference R2 baselines using live TreeExplainer tree-path traversal.
            The client-side bundle serves offline static JSON artifacts from <code className="text-[11px]">shap_summary.json</code> to adhere to Decision S4 offline operation rules.
          </p>

          <div className="text-xs text-[var(--ink)] bg-[var(--surface)] p-3 rounded-[6px] border border-[var(--line)] space-y-2">
            <div className="font-semibold text-[var(--ink)] flex items-center space-x-1.5">
              <Info className="w-3.5 h-3.5 text-[var(--primary)]" />
              <span>Pipeline specification for export_web_data.py:</span>
            </div>
            <ol className="list-decimal pl-5 space-y-1 text-[12px] text-[var(--ink-2)]">
              <li>
                <strong>Model persistence:</strong> Serialize and load all 25 XGBoost surrogate models (<code className="text-[11px]">models/surrogate_[city]_[target].joblib</code>).
              </li>
              <li>
                <strong>Baseline vector evaluation:</strong> Compute TreeExplainer attributions on Reference R2 Conventional shelter vector <code className="text-[11px]">x_base</code>.
              </li>
              <li>
                <strong>Design vector evaluation:</strong> Compute TreeExplainer attributions on verified candidate design vector <code className="text-[11px]">x_design</code>.
              </li>
              <li>
                <strong>Exact additivity verification:</strong> Assert that delta contributions sum to headline delta within machine tolerance (<code className="text-[11px]">|sum(delta_shap) - delta_pred| &lt; 1e-4</code>).
              </li>
              <li>
                <strong>Static export:</strong> Emit verified attribution arrays to <code className="text-[11px]">web/public/data/waterfall_[city].json</code>.
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
