"use client";

import React, { useState, useMemo, useEffect, useRef, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { CITIES_DATA, DEFAULT_DESIGN, PIPELINE_CONSTANTS } from "@/lib/constants";
import { predictDesignObjectives } from "@/lib/surrogate";
import { getReferencesForCity, getSurrogateMetricsForCity } from "@/lib/data";
import { formatPercentagePoints, formatEnergyDelta } from "@/lib/metrics";
import {
  SAMPLER_BOUNDS,
  checkSampledRangeValidity,
  findNearestVerifiedParetoDesign
} from "@/lib/design_params";
import { CityKey, DesignVariables, ParetoDesign } from "@/types";
import { SAMPLE_DESIGNS, SampleDesignPreset } from "@/lib/sample_designs";
import {
  SavedStudioDesign,
  MAX_SAVED_DESIGNS,
  loadSavedDesigns,
  saveDesignLocally,
  deleteSavedDesign,
  getRecommendedCityDesign,
  buildPlainTextSummary,
  buildCsvSummary,
  buildShareSearchParams,
  parseAndValidateShareUrl
} from "@/lib/studio_utils";
import { Shelter3DViewer } from "@/components/shelter/Shelter3DViewer";
import { StudioB2BPanel } from "@/components/studio/StudioB2BPanel";
import { useAppContext } from "@/context/AppContext";
import { BuildingDimensions, EnvelopeExtras } from "@/types/b2b";
import { PROJECT_TEMPLATES } from "@/lib/api/mock_b2b";
import { Slider } from "@/components/ui/Slider";
import { Badge } from "@/components/ui/Badge";
import { InfoTip, GlossaryTip } from "@/components/ui/Tooltip";
import { LoadingCardState, ErrorEmptyState } from "@/components/common/StateFeedback";
import {
  Sliders,
  AlertTriangle,
  ShieldCheck,
  RotateCcw,
  Sparkles,
  Link as LinkIcon,
  Download,
  GitCompare,
  Check,
  X,
  ExternalLink,
  Layers,
  ChevronDown,
  ChevronUp,
  FolderOpen,
  Copy,
  Bookmark,
  Trash2
} from "lucide-react";

function EvaluateContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Validate and clamp URL query params (city + 8 design params only)
  const urlParse = useMemo(() => {
    const rawParams: Record<string, string> = {};
    searchParams?.forEach((val, key) => {
      rawParams[key] = val;
    });
    return parseAndValidateShareUrl(rawParams);
  }, [searchParams]);

  const [selectedCity, setSelectedCity] = useState<CityKey>(urlParse.city);
  const [urlIssues, setUrlIssues] = useState<string[]>(urlParse.issues);

  // Immediate design state for smooth 60fps slider dragging
  const [design, setDesign] = useState<DesignVariables>(urlParse.design);
  const [savedBaseline, setSavedBaseline] = useState<DesignVariables>(urlParse.design);

  // Debounced design state (60ms) for surrogate model inference & layout stability
  const [debouncedDesign, setDebouncedDesign] = useState<DesignVariables>(urlParse.design);
  const [isCalculating, setIsCalculating] = useState<boolean>(false);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Actions feedback state
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [copiedResults, setCopiedResults] = useState<boolean>(false);
  const [showCompareModal, setShowCompareModal] = useState<boolean>(false);
  const [showTechDetails, setShowTechDetails] = useState<boolean>(false);
  const [showExampleMenu, setShowExampleMenu] = useState<boolean>(false);
  const [pendingPresetAction, setPendingPresetAction] = useState<{
    label: string;
    apply: () => void;
  } | null>(null);

  // Phase 4: Local Saved Designs (max 5) & Comparison Target
  const [savedDesigns, setSavedDesigns] = useState<SavedStudioDesign[]>([]);
  const [saveNameInput, setSaveNameInput] = useState<string>("");
  const [saveFeedback, setSaveFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [compareTargetId, setCompareTargetId] = useState<string>("sample:standard_home");

  // B2B Project & 3D Dimensions/Extras State
  const { projects } = useAppContext();
  const initialProjId = searchParams?.get("project") || null;
  const [activeProjectId, setActiveProjectId] = useState<string | null>(initialProjId);
  const [dimensions, setDimensions] = useState<BuildingDimensions>({ ...PROJECT_TEMPLATES.shelter.dimensions });
  const [extras, setExtras] = useState<EnvelopeExtras>({ ...PROJECT_TEMPLATES.shelter.extras });

  useEffect(() => {
    if (!activeProjectId) return;
    const found = projects.find((p) => p.id === activeProjectId);
    if (!found) return;
    const timer = setTimeout(() => {
      setSelectedCity(found.city);
      setDesign({ ...found.design });
      setSavedBaseline({ ...found.baselineDesign });
      setDimensions({ ...found.dimensions });
      setExtras({ ...found.extras });
    }, 0);
    return () => clearTimeout(timer);
  }, [activeProjectId, projects]);

  useEffect(() => {
    const t = setTimeout(() => {
      setSavedDesigns(loadSavedDesigns());
    }, 0);
    return () => clearTimeout(t);
  }, []);

  // Sync debounced design whenever design changes
  useEffect(() => {
    setIsCalculating(true);
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      setDebouncedDesign(design);
      setIsCalculating(false);
    }, 60);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [design]);

  const cityInfo = CITIES_DATA[selectedCity] ?? CITIES_DATA.Jodhpur;
  const { r1, r2 } = getReferencesForCity(selectedCity);
  const surrMetrics = useMemo(() => getSurrogateMetricsForCity(selectedCity), [selectedCity]);
  const recommendedDesign = useMemo(() => getRecommendedCityDesign(selectedCity), [selectedCity]);

  // Surrogate R2 metrics for reliability strip
  const r2Metrics = useMemo(() => {
    const mO1 = surrMetrics.find((m) => m.target === "O1_ml")?.r2;
    const mO2 = surrMetrics.find((m) => m.target === "O2")?.r2;
    const mAdapt = surrMetrics.find((m) => m.target === "O1_adapt")?.r2;
    return {
      r2_O1_ml: mO1 != null ? mO1.toFixed(2) : "—",
      r2_O2: mO2 != null ? mO2.toFixed(2) : "—",
      r2_O1_adapt: mAdapt != null ? mAdapt.toFixed(2) : "—"
    };
  }, [surrMetrics]);

  // Sampled range validity check
  const rangeValidity = useMemo(() => checkSampledRangeValidity(design), [design]);

  // Live predicted objectives using debounced design
  const prediction = useMemo(() => {
    return predictDesignObjectives(selectedCity, debouncedDesign);
  }, [selectedCity, debouncedDesign]);

  // Selected comparison target metrics
  const comparisonTarget = useMemo(() => {
    if (compareTargetId.startsWith("saved:")) {
      const id = compareTargetId.slice("saved:".length);
      const found = savedDesigns.find((d) => d.id === id);
      if (found) {
        return {
          name: `${found.name} (Saved)`,
          variables: found.variables,
          prediction: predictDesignObjectives(selectedCity, found.variables),
        };
      }
    }
    const sampleId = compareTargetId.startsWith("sample:")
      ? compareTargetId.slice("sample:".length)
      : SAMPLE_DESIGNS[0].id;
    const sample = SAMPLE_DESIGNS.find((s) => s.id === sampleId) || SAMPLE_DESIGNS[0];
    return {
      name: sample.name,
      variables: sample.variables,
      prediction: predictDesignObjectives(selectedCity, sample.variables),
    };
  }, [compareTargetId, savedDesigns, selectedCity]);

  // Nearest verified Pareto design for side-by-side comparison
  const nearestPareto = useMemo(() => {
    return findNearestVerifiedParetoDesign(selectedCity, design);
  }, [selectedCity, design]);

  // Slider change handler
  const handleVariableChange = <K extends keyof DesignVariables>(
    key: K,
    val: DesignVariables[K]
  ) => {
    setDesign((prev) => ({ ...prev, [key]: val }));
  };

  const isDirty = useMemo(
    () =>
      design.roof_insulation_thickness !== savedBaseline.roof_insulation_thickness ||
      design.wall_insulation_thickness !== savedBaseline.wall_insulation_thickness ||
      design.wall_mass_class !== savedBaseline.wall_mass_class ||
      design.roof_solar_absorptance !== savedBaseline.roof_solar_absorptance ||
      design.wwr !== savedBaseline.wwr ||
      design.orientation !== savedBaseline.orientation ||
      design.shading_depth !== savedBaseline.shading_depth ||
      design.ventilation_ach !== savedBaseline.ventilation_ach,
    [design, savedBaseline]
  );

  // Action 1: Reset to defaults (prompts confirmation only if unsaved edits exist)
  const applyResetToDefault = () => {
    setDesign(DEFAULT_DESIGN);
    setSavedBaseline(DEFAULT_DESIGN);
    setDimensions({ ...PROJECT_TEMPLATES.shelter.dimensions });
    setExtras({ ...PROJECT_TEMPLATES.shelter.extras });
    setUrlIssues([]);
    setShowExampleMenu(false);
    router.replace(`/evaluate?city=${selectedCity}`);
  };

  const requestResetToDefault = () => {
    if (isDirty) {
      setPendingPresetAction({
        label: "Reset to defaults",
        apply: applyResetToDefault,
      });
    } else {
      applyResetToDefault();
    }
  };

  // Action 1b: Load sample example (prompts confirmation only if unsaved edits exist)
  const applySamplePreset = (preset: SampleDesignPreset) => {
    setDesign(preset.variables);
    setSavedBaseline(preset.variables);
    setShowExampleMenu(false);
  };

  const requestLoadSample = (preset: SampleDesignPreset) => {
    if (isDirty) {
      setPendingPresetAction({
        label: `Load example "${preset.name}"`,
        apply: () => applySamplePreset(preset),
      });
      setShowExampleMenu(false);
    } else {
      applySamplePreset(preset);
    }
  };

  // Action 2: Copy shareable link with query parameters (design + city only)
  const copyShareableLink = () => {
    if (typeof window === "undefined") return;
    const params = buildShareSearchParams(selectedCity, design);
    const shareUrl = `${window.location.origin}${window.location.pathname}?${params.toString()}`;
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopiedLink(true);
      window.history.replaceState(null, "", `?${params.toString()}`);
      setTimeout(() => setCopiedLink(false), 2000);
    });
  };

  // Action 2b: Copy plain-text summary results
  const handleCopyResults = () => {
    const text = buildPlainTextSummary({
      cityName: cityInfo.name,
      climateZone: cityInfo.zone,
      design,
      prediction,
    });
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedResults(true);
      setTimeout(() => setCopiedResults(false), 2000);
    });
  };

  // Action 3: Download plain-text (.txt) or spreadsheet (.csv) summary (No PDF)
  const handleDownloadSummary = (format: "txt" | "csv") => {
    const content =
      format === "csv"
        ? buildCsvSummary({ cityName: cityInfo.name, climateZone: cityInfo.zone, design, prediction })
        : buildPlainTextSummary({ cityName: cityInfo.name, climateZone: cityInfo.zone, design, prediction });
    const mime = format === "csv" ? "text/csv;charset=utf-8" : "text/plain;charset=utf-8";
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ClimateCompass_Summary_${selectedCity}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Action 4: Apply nearest verified or model-recommended design to sliders
  const applyVerifiedDesign = (pareto: ParetoDesign) => {
    const candRoofMm =
      pareto.roof_insulation_thickness <= 0.2
        ? Math.round(pareto.roof_insulation_thickness * 1000)
        : Math.round(pareto.roof_insulation_thickness);
    const candWallMm =
      pareto.wall_insulation_thickness <= 0.2
        ? Math.round(pareto.wall_insulation_thickness * 1000)
        : Math.round(pareto.wall_insulation_thickness);
    const candWwr =
      pareto.wwr <= 1.0 ? Math.round(pareto.wwr * 100) : Math.round(pareto.wwr);

    const nextVars: DesignVariables = {
      roof_insulation_thickness: candRoofMm,
      wall_insulation_thickness: candWallMm,
      wall_mass_class: pareto.wall_mass_class,
      roof_solar_absorptance: Number(pareto.roof_solar_absorptance.toFixed(2)),
      wwr: candWwr,
      orientation: Math.round(pareto.orientation),
      shading_depth: Number(pareto.shading_depth.toFixed(2)),
      ventilation_ach: Number(pareto.ventilation_ach.toFixed(1))
    };
    setDesign(nextVars);
    setSavedBaseline(nextVars);
    setShowCompareModal(false);
  };

  const handleSaveLocally = (e: React.FormEvent) => {
    e.preventDefault();
    const res = saveDesignLocally(saveNameInput, selectedCity, design);
    setSavedDesigns(res.designs);
    if (res.ok) {
      setSavedBaseline(design);
      setSaveNameInput("");
      setSaveFeedback({ type: "ok", text: "Design saved locally in your browser." });
    } else {
      setSaveFeedback({ type: "err", text: res.error || "Could not save design." });
    }
  };

  const handleDeleteSaved = (id: string) => {
    const next = deleteSavedDesign(id);
    setSavedDesigns(next);
    if (compareTargetId === `saved:${id}`) {
      setCompareTargetId("sample:standard_home");
    }
    setSaveFeedback(null);
  };

  const handleLoadSaved = (saved: SavedStudioDesign) => {
    setSelectedCity(saved.city);
    setDesign(saved.variables);
    setSavedBaseline(saved.variables);
    setSaveFeedback({ type: "ok", text: `Loaded "${saved.name}".` });
  };

  return (
    <div className="space-y-8 pb-16">
      {/* Header & City Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--line)] pb-4">
        <div>
          <h1 className="text-3xl font-semibold text-[var(--ink)] tracking-tight flex items-center space-x-3">
            <Sliders className="w-7 h-7 text-[var(--primary)]" aria-hidden="true" />
            <span>Design Studio</span>
          </h1>
          <p className="text-sm text-[var(--ink-2)] mt-1 max-w-2xl">
            Drag to rotate the 3D house and adjust walls, roof, shading, and airflow to compare comfort and energy estimates.
          </p>
        </div>

        {/* City Switcher Select */}
        <div className="flex items-center space-x-3 bg-[var(--surface-2)] border border-[var(--line)] p-2 rounded-[8px]">
          <label htmlFor="evaluate-city-select" className="text-xs text-[var(--ink-2)]">Target station:</label>
          <select
            id="evaluate-city-select"
            value={selectedCity}
            onChange={(e) => {
              const newCity = e.target.value as CityKey;
              setSelectedCity(newCity);
            }}
            className="min-h-[36px] bg-[var(--surface)] text-[var(--ink)] border border-[var(--line)] font-medium text-xs py-1.5 px-3 rounded-[6px] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
          >
            {(Object.keys(CITIES_DATA) as CityKey[]).map((c) => (
              <option key={c} value={c}>
                {CITIES_DATA[c].name} ({CITIES_DATA[c].zone})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)] text-xs">
        <div className="flex flex-wrap items-center gap-2 relative">
          <button
            type="button"
            onClick={requestResetToDefault}
            className="min-h-[44px] px-3 py-1.5 rounded-[6px] bg-[var(--surface)] hover:bg-[var(--surface-2)] text-[var(--ink)] border border-[var(--line)] transition flex items-center space-x-1.5 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            title="Reset all sliders to the standard home baseline"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[var(--ink-2)]" aria-hidden="true" />
            <span>Reset to defaults</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowExampleMenu((v) => !v)}
              aria-expanded={showExampleMenu}
              aria-haspopup="menu"
              className="min-h-[44px] px-3 py-1.5 rounded-[6px] bg-[var(--surface)] hover:bg-[var(--surface-2)] text-[var(--ink)] border border-[var(--line)] transition flex items-center space-x-1.5 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            >
              <FolderOpen className="w-3.5 h-3.5 text-[var(--primary)]" aria-hidden="true" />
              <span>Load example</span>
              <ChevronDown className="w-3.5 h-3.5 text-[var(--ink-2)]" aria-hidden="true" />
            </button>

            {showExampleMenu && (
              <div
                role="menu"
                aria-label="Sample home presets"
                className="absolute left-0 top-full mt-2 w-72 rounded-[8px] border border-[var(--line)] bg-[var(--surface)] shadow-lg p-1.5 z-30 space-y-1"
              >
                {SAMPLE_DESIGNS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    role="menuitem"
                    onClick={() => requestLoadSample(preset)}
                    className="w-full text-left p-2.5 rounded-[6px] hover:bg-[var(--surface-2)] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
                  >
                    <div className="font-semibold text-xs text-[var(--ink)]">{preset.name}</div>
                    <div className="text-[11px] text-[var(--ink-2)] leading-snug mt-0.5">{preset.description}</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={copyShareableLink}
            className="min-h-[44px] px-3 py-1.5 rounded-[6px] bg-[var(--surface)] hover:bg-[var(--surface-2)] text-[var(--ink)] border border-[var(--line)] transition flex items-center space-x-1.5 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            title="Copy shareable link with current slider parameters"
          >
            {copiedLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-[var(--good)]" aria-hidden="true" />
                <span className="text-[var(--good)] font-medium">Copied link ✓</span>
              </>
            ) : (
              <>
                <LinkIcon className="w-3.5 h-3.5 text-[var(--ink-2)]" aria-hidden="true" />
                <span>Copy link</span>
              </>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyResults}
            className="min-h-[44px] px-3 py-1.5 rounded-[6px] bg-[var(--surface)] hover:bg-[var(--surface-2)] text-[var(--ink)] border border-[var(--line)] transition flex items-center space-x-1.5 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            title="Copy a plain-text summary of settings and metrics"
          >
            {copiedResults ? (
              <>
                <Check className="w-3.5 h-3.5 text-[var(--good)]" aria-hidden="true" />
                <span className="text-[var(--good)] font-medium">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-[var(--ink-2)]" aria-hidden="true" />
                <span>Copy results</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleDownloadSummary("txt")}
            className="min-h-[44px] px-3 py-1.5 rounded-[6px] bg-[var(--surface)] hover:bg-[var(--surface-2)] text-[var(--ink)] border border-[var(--line)] transition flex items-center space-x-1.5 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            title="Download summary as a .txt file"
          >
            <Download className="w-3.5 h-3.5 text-[var(--ink-2)]" aria-hidden="true" />
            <span>Download summary</span>
          </button>

          <button
            type="button"
            onClick={() => handleDownloadSummary("csv")}
            className="min-h-[44px] px-3 py-1.5 rounded-[6px] bg-[var(--surface)] hover:bg-[var(--surface-2)] text-[var(--ink)] border border-[var(--line)] transition flex items-center space-x-1.5 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            title="Download summary as a .csv spreadsheet"
          >
            <Download className="w-3.5 h-3.5 text-[var(--ink-2)]" aria-hidden="true" />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCompareModal(true)}
            className="min-h-[44px] px-3 py-1.5 rounded-[6px] bg-[var(--surface)] hover:bg-[var(--surface-2)] text-[var(--primary)] border border-[var(--primary)]/40 font-medium transition flex items-center space-x-1.5 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            title="Compare with nearest EnergyPlus-verified Pareto design"
          >
            <GitCompare className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Compare with nearest Pareto design</span>
          </button>
        </div>
      </div>

      {/* Unsaved-Changes Confirmation Prompt */}
      {pendingPresetAction && (
        <div
          role="alertdialog"
          aria-labelledby="confirm-replace-title"
          className="rounded-[8px] border border-[var(--warn)]/50 bg-[var(--surface)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm"
        >
          <div className="space-y-0.5 text-xs">
            <p id="confirm-replace-title" className="font-semibold text-[var(--ink)]">
              You have unsaved slider edits
            </p>
            <p className="text-[var(--ink-2)]">
              Confirm if you want to discard your current edits and run <strong>{pendingPresetAction.label}</strong>.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPendingPresetAction(null)}
              className="min-h-[44px] px-4 py-2 rounded-[6px] border border-[var(--line)] bg-[var(--surface-2)] text-xs font-semibold text-[var(--ink)] hover:bg-[var(--surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            >
              Keep editing
            </button>
            <button
              type="button"
              onClick={() => {
                pendingPresetAction.apply();
                setPendingPresetAction(null);
              }}
              className="min-h-[44px] px-4 py-2 rounded-[6px] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            >
              Confirm replace
            </button>
          </div>
        </div>
      )}

      {urlIssues.length > 0 && (
        <ErrorEmptyState
          title="Invalid or out-of-range share link"
          message={urlIssues.join(" ")}
          retryLabel="Reset to defaults"
          onRetry={applyResetToDefault}
        />
      )}

      {/* Model-Backed City Recommendation (hidden automatically if none exists) */}
      {recommendedDesign && (
        <div className="rounded-[8px] border border-[var(--primary)]/30 bg-[var(--surface)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 text-xs">
            <div className="font-semibold text-[var(--ink)] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
              <span>Model-backed suggestion for {cityInfo.name} ({recommendedDesign.pareto_id})</span>
            </div>
            <p className="text-[var(--ink-2)]">
              {recommendedDesign.is_verified
                ? "Verified EnergyPlus design:"
                : "Estimated design (Surrogate):"}{" "}
              <strong>{recommendedDesign.O1_ml.toFixed(1)}%</strong> uncomfortable hours and{" "}
              <strong>{recommendedDesign.O2.toFixed(1)} kWh/m²/yr</strong> energy use.
            </p>
          </div>
          <button
            type="button"
            onClick={() => applyVerifiedDesign(recommendedDesign)}
            className="min-h-[44px] px-4 py-2 rounded-[8px] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold hover:opacity-90 shrink-0 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
          >
            Apply suggestion
          </button>
        </div>
      )}

      {/* Short Confidence Summary + Collapsible Technical Details */}
      <div className="rounded-[8px] border border-[var(--line)] bg-[var(--surface)] p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-start sm:items-center gap-2.5">
            {cityInfo.confidence === "Medium" ? (
              <ShieldCheck className="w-4 h-4 text-[var(--good)] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-[var(--warn)] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            )}
            <span className="text-[var(--ink-2)] leading-relaxed">
              {cityInfo.confidence === "Medium" ? (
                <span>
                  <strong className="text-[var(--ink)]">Medium confidence:</strong> Both comfort checks agree closely for {cityInfo.name}.
                </span>
              ) : (
                <span>
                  <strong className="text-[var(--ink)]">Low confidence for {cityInfo.name}:</strong> Treat numbers as a rough starting guide.
                </span>
              )}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="inline-flex items-center">
              <Badge variant={cityInfo.confidence === "Medium" ? "primary" : "warn"}>
                {cityInfo.confidence === "Medium" ? "Medium confidence" : "Low confidence"}
              </Badge>
              <GlossaryTip termKey="confidence" label="Confidence tier" side="bottom" />
            </span>
            <button
              type="button"
              onClick={() => setShowTechDetails((v) => !v)}
              className="text-xs font-semibold text-[var(--primary)] hover:underline inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded"
            >
              <span>{showTechDetails ? "See less" : "See more"}</span>
              {showTechDetails ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {showTechDetails && (
          <div className="pt-3 border-t border-[var(--line)] flex flex-wrap items-center gap-3 text-xs tabular-nums">
            <span className="px-2 py-0.5 rounded bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)]">
              Comfort model fit (R²) = <strong>{r2Metrics.r2_O1_ml}</strong>
            </span>
            <span className="px-2 py-0.5 rounded bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)]">
              Energy model fit (R²) = <strong>{r2Metrics.r2_O2}</strong>
            </span>
            {rangeValidity.isWithinBounds ? (
              <span className="px-2 py-0.5 rounded bg-[var(--good)]/10 text-[var(--good)] border border-[var(--good)]/30 font-medium inline-flex items-center space-x-1">
                <Check className="w-3 h-3" />
                <span>Inside tested design range</span>
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded bg-[var(--warn)]/10 text-[var(--warn)] border border-[var(--warn)]/30 font-medium inline-flex items-center space-x-1">
                <AlertTriangle className="w-3 h-3" />
                <span>Outside tested range: {rangeValidity.outOfBoundsFields.join(", ")}</span>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Main Grid: Mobile = 3D Preview -> Controls -> Results | Desktop = Controls (Left) + 3D & Results (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* 1st in DOM (Top on Mobile, Top-Right on Desktop): Responsive 3D Canvas */}
        <div className="lg:col-start-7 lg:col-span-6 lg:row-start-1">
          <Shelter3DViewer design={design} dimensions={dimensions} extras={extras} />
        </div>

        {/* 2nd in DOM (Below 3D on Mobile, Left Column on Desktop): 5 Grouped Feature Sections */}
        <div className="lg:col-start-1 lg:col-span-6 lg:row-start-1 lg:row-span-2 space-y-5">
          <div className="rounded-[8px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-[var(--line)] pb-3">
              <h2 className="text-base font-semibold text-[var(--ink)] flex items-center space-x-2">
                <Sliders className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
                <span>Adjust home features</span>
                <GlossaryTip termKey="insulation" label="Insulation" side="top" />
              </h2>
              <span className="text-xs text-[var(--ink-2)]">5 groups · 8 sliders</span>
            </div>

            {/* Group 1: Walls */}
            <fieldset className="space-y-4 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]/40 p-4">
              <legend className="px-1.5 text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
                1. Walls
              </legend>
              <Slider
                label="Wall insulation thickness"
                value={design.wall_insulation_thickness}
                min={SAMPLER_BOUNDS.wall_insulation_thickness.min}
                max={SAMPLER_BOUNDS.wall_insulation_thickness.max}
                step={SAMPLER_BOUNDS.wall_insulation_thickness.step}
                unit="mm"
                displayValue={`${design.wall_insulation_thickness} mm`}
                description="Range: 0 to 150 mm. Exterior foam layer slows heat passing through walls."
                onChange={(v) => handleVariableChange("wall_insulation_thickness", Math.round(v))}
              />

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-xs text-[var(--ink)] block">Thermal wall mass class</span>
                  <span className="text-xs text-[var(--ink-2)] capitalize font-semibold">{design.wall_mass_class}</span>
                </div>
                <p className="text-[11px] text-[var(--ink-2)]">
                  Options: Light (fiber board), Medium (clay brick), Heavy (concrete).
                </p>
                <div className="grid grid-cols-3 gap-2 pt-0.5" role="radiogroup" aria-label="Thermal wall mass class">
                  {SAMPLER_BOUNDS.wall_mass_class.map((mass) => (
                    <button
                      key={mass}
                      type="button"
                      role="radio"
                      aria-checked={design.wall_mass_class === mass}
                      onClick={() => handleVariableChange("wall_mass_class", mass)}
                      className={`min-h-[44px] py-2 px-2 sm:px-3 rounded-[6px] text-xs font-medium capitalize border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                        design.wall_mass_class === mass
                          ? "bg-[var(--surface)] border-[var(--primary)] text-[var(--ink)] font-semibold shadow-sm ring-1 ring-[var(--primary)]"
                          : "bg-[var(--surface)] border-[var(--line)] text-[var(--ink-2)] hover:text-[var(--ink)] hover:border-[var(--primary)]"
                      }`}
                    >
                      {mass} {mass === "medium" ? "(Brick)" : mass === "heavy" ? "(Concrete)" : "(Light)"}
                    </button>
                  ))}
                </div>
              </div>
            </fieldset>

            {/* Group 2: Roof */}
            <fieldset className="space-y-4 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]/40 p-4">
              <legend className="px-1.5 text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
                2. Roof
              </legend>
              <Slider
                label="Roof insulation thickness"
                value={design.roof_insulation_thickness}
                min={SAMPLER_BOUNDS.roof_insulation_thickness.min}
                max={SAMPLER_BOUNDS.roof_insulation_thickness.max}
                step={SAMPLER_BOUNDS.roof_insulation_thickness.step}
                unit="mm"
                displayValue={`${design.roof_insulation_thickness} mm`}
                description="Range: 0 to 150 mm. Blocks intense overhead roof sun from heating rooms."
                onChange={(v) => handleVariableChange("roof_insulation_thickness", Math.round(v))}
              />
              <Slider
                label="Roof solar absorptance"
                value={design.roof_solar_absorptance}
                min={SAMPLER_BOUNDS.roof_solar_absorptance.min}
                max={SAMPLER_BOUNDS.roof_solar_absorptance.max}
                step={SAMPLER_BOUNDS.roof_solar_absorptance.step}
                displayValue={design.roof_solar_absorptance.toFixed(2)}
                description="Range: 0.30 (cool reflective white coating) to 0.90 (dark heat-absorbing roof)."
                onChange={(v) => handleVariableChange("roof_solar_absorptance", Number(v.toFixed(2)))}
              />
            </fieldset>

            {/* Group 3: Windows & Shading */}
            <fieldset className="space-y-4 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]/40 p-4">
              <legend className="px-1.5 text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
                3. Windows &amp; shading
              </legend>
              <Slider
                label="Window-to-wall ratio (WWR)"
                value={design.wwr}
                min={SAMPLER_BOUNDS.wwr.min}
                max={SAMPLER_BOUNDS.wwr.max}
                step={SAMPLER_BOUNDS.wwr.step}
                unit="%"
                displayValue={`${design.wwr}%`}
                description="Range: 5% to 40%. Larger glass adds daylight but lets in more outdoor heat."
                onChange={(v) => handleVariableChange("wwr", Math.round(v))}
              />
              <Slider
                label="Overhang shading depth"
                value={design.shading_depth}
                min={SAMPLER_BOUNDS.shading_depth.min}
                max={SAMPLER_BOUNDS.shading_depth.max}
                step={SAMPLER_BOUNDS.shading_depth.step}
                unit="m"
                displayValue={`${design.shading_depth.toFixed(2)} m`}
                description="Range: 0.30 to 1.00 m. Deeper shades block direct summer sun from hitting glass."
                onChange={(v) => handleVariableChange("shading_depth", Number(v.toFixed(2)))}
              />
            </fieldset>

            {/* Group 4: Orientation */}
            <fieldset className="space-y-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]/40 p-4">
              <legend className="px-1.5 text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
                4. Orientation
              </legend>
              <div className="space-y-1.5">
                <Slider
                  label="Facing angle (0° to 360°)"
                  value={design.orientation}
                  min={SAMPLER_BOUNDS.orientation.min}
                  max={SAMPLER_BOUNDS.orientation.max}
                  step={SAMPLER_BOUNDS.orientation.step}
                  unit="°"
                  displayValue={`${design.orientation}°`}
                  description="Range: 0° to 360°. Rotates the home so main windows avoid harsh east or west sun."
                  ticks={[
                    { value: 0, label: "0° (N)" },
                    { value: 90, label: "90° (E)" },
                    { value: 180, label: "180° (S)" },
                    { value: 270, label: "270° (W)" },
                    { value: 360, label: "360° (N)" }
                  ]}
                  onChange={(v) => handleVariableChange("orientation", Math.round(v))}
                />
                <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1 text-[11px]">
                  <span className="text-[var(--ink-2)] mr-1">Snap to:</span>
                  {[
                    { deg: 0, label: "North" },
                    { deg: 90, label: "East" },
                    { deg: 180, label: "South" },
                    { deg: 270, label: "West" }
                  ].map((card) => (
                    <button
                      key={card.deg}
                      type="button"
                      onClick={() => handleVariableChange("orientation", card.deg)}
                      className="min-h-[36px] px-2.5 py-1 rounded bg-[var(--surface)] border border-[var(--line)] hover:border-[var(--primary)] text-[var(--ink)] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
                    >
                      {card.label}
                    </button>
                  ))}
                </div>
              </div>
            </fieldset>

            {/* Group 5: Ventilation */}
            <fieldset className="space-y-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]/40 p-4">
              <legend className="px-1.5 text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
                5. Ventilation
              </legend>
              <Slider
                label="Natural ventilation rate"
                value={design.ventilation_ach}
                min={SAMPLER_BOUNDS.ventilation_ach.min}
                max={SAMPLER_BOUNDS.ventilation_ach.max}
                step={SAMPLER_BOUNDS.ventilation_ach.step}
                unit="ACH"
                displayValue={`${design.ventilation_ach.toFixed(1)} ACH`}
                description="Range: 1.0 to 15.0 ACH (air changes per hour) when opening windows for breeze."
                onChange={(v) => handleVariableChange("ventilation_ach", Number(v.toFixed(1)))}
              />
            </fieldset>
          </div>
        </div>

        {/* 3rd in DOM (Bottom on Mobile, Bottom-Right on Desktop): Results Panel */}
        <div className="lg:col-start-7 lg:col-span-6 lg:row-start-2 space-y-6">
          <div className="rounded-[8px] border border-[var(--line)] bg-[var(--surface)] p-6 space-y-5">
            <div className="border-b border-[var(--line)] pb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[var(--ink)] flex items-center space-x-2">
                  <span>Estimated comfort &amp; energy</span>
                  <GlossaryTip termKey="thermalComfort" label="Thermal comfort" side="top" />
                </h2>
                <span className="text-xs text-[var(--ink-2)]">
                  {isCalculating ? "Loading climate estimates..." : "Updates live as you move any control"}
                </span>
              </div>
              {isCalculating && (
                <span role="status" className="text-[11px] font-semibold text-[var(--primary)] animate-pulse motion-reduce:animate-none">
                  Loading...
                </span>
              )}
            </div>

            {/* Metric Cards: Hours Uncomfortable */}
            <div className="space-y-2">
              <div className="flex items-center space-x-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-2)]">
                  Comfort metrics (% of year)
                </span>
                <GlossaryTip termKey="discomfortHours" label="Discomfort hours" side="top" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* ML Comfort Check Card */}
                {(() => {
                  const diffMl = r2 ? Number((prediction.O1_ml - r2.O1_ml).toFixed(1)) : null;
                  const statusText =
                    diffMl === null ? null : diffMl < -0.1 ? "Better than standard home" : diffMl > 0.1 ? "Worse than standard home" : "Matches standard home";
                  return (
                    <div className="p-4 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <span className="font-semibold text-xs text-[var(--ink)]">Discomfort hours (ML model)</span>
                        {statusText && (
                          <Badge variant={diffMl! <= 0 ? "good" : "warn"}>
                            {statusText}
                          </Badge>
                        )}
                      </div>

                      <div className="flex items-baseline space-x-1.5">
                        <span className="text-2xl font-bold text-[var(--ink)] tabular-nums">
                          {prediction.O1_ml}%
                        </span>
                        <span className="text-xs text-[var(--ink-2)]">of year</span>
                      </div>

                      <p className="text-[11px] text-[var(--ink-2)] leading-snug">
                        Annual share of hours exceeding thermal comfort bounds.
                      </p>

                      {r2 && (
                        <div className="pt-2 border-t border-[var(--line)] space-y-1 text-[11px] tabular-nums">
                          <div className="flex justify-between">
                            <span className="text-[var(--ink-2)]">vs Standard home (R2):</span>
                            <strong className={diffMl! <= 0 ? "text-[var(--good)]" : "text-[var(--hot)]"}>
                              {formatPercentagePoints(prediction.O1_ml - r2.O1_ml)}
                            </strong>
                          </div>
                          {r1 && (
                            <div className="flex justify-between">
                              <span className="text-[var(--ink-2)]">vs Lightweight (R1):</span>
                              <strong className="text-[var(--ink)]">
                                {formatPercentagePoints(prediction.O1_ml - r1.O1_ml)}
                              </strong>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Adaptive Comfort Check Card */}
                {(() => {
                  const diffAdapt = r2 ? Number((prediction.O1_adapt - r2.O1_adapt).toFixed(1)) : null;
                  const statusText =
                    diffAdapt === null ? null : diffAdapt < -0.1 ? "Better than standard home" : diffAdapt > 0.1 ? "Worse than standard home" : "Matches standard home";
                  return (
                    <div className="p-4 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <span className="font-semibold text-xs text-[var(--ink)] inline-flex items-center">
                          <span>Adaptive discomfort</span>
                          <GlossaryTip termKey="adaptiveComfort" label="Adaptive comfort" side="top" />
                        </span>
                        {statusText && (
                          <Badge variant={diffAdapt! <= 0 ? "good" : "warn"}>
                            {statusText}
                          </Badge>
                        )}
                      </div>

                      <div className="flex items-baseline space-x-1.5">
                        <span className="text-2xl font-bold text-[var(--ink)] tabular-nums">
                          {prediction.O1_adapt}%
                        </span>
                        <span className="text-xs text-[var(--ink-2)]">of year</span>
                      </div>

                      <p className="text-[11px] text-[var(--ink-2)] leading-snug">
                        Hours outside the natural-ventilation comfort band (ASHRAE 55).
                      </p>

                      {r2 && (
                        <div className="pt-2 border-t border-[var(--line)] space-y-1 text-[11px] tabular-nums">
                          <div className="flex justify-between">
                            <span className="text-[var(--ink-2)]">vs Standard home (R2):</span>
                            <strong className={diffAdapt! <= 0 ? "text-[var(--good)]" : "text-[var(--hot)]"}>
                              {formatPercentagePoints(prediction.O1_adapt - r2.O1_adapt)}
                            </strong>
                          </div>
                          {r1 && (
                            <div className="flex justify-between">
                              <span className="text-[var(--ink-2)]">vs Lightweight (R1):</span>
                              <strong className="text-[var(--ink)]">
                                {formatPercentagePoints(prediction.O1_adapt - r1.O1_adapt)}
                              </strong>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Metric Card: Heating & Cooling Energy */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-2)] inline-flex items-center">
                  <span>Heating &amp; cooling energy</span>
                  <InfoTip
                    label="Heating & cooling energy"
                    content="Estimated annual energy needed if rooms are cooled to 26°C or heated to 20°C."
                  />
                </span>
                {r2 && (
                  <Badge variant={prediction.O2 <= r2.O2 ? "good" : "warn"}>
                    {prediction.O2 < r2.O2 - 0.1
                      ? "Better than standard home"
                      : prediction.O2 > r2.O2 + 0.1
                      ? "Worse than standard home"
                      : "Matches standard home"}
                  </Badge>
                )}
              </div>

              <div className="p-4 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                  <div className="flex items-baseline space-x-2">
                    <span className="text-3xl font-bold text-[var(--ink)] tabular-nums">
                      {prediction.O2.toFixed(1)}
                    </span>
                    <span className="text-xs text-[var(--ink-2)]">kWh/m²/yr</span>
                  </div>
                  <span className="text-[11px] text-[var(--ink-2)]">
                    Annual energy to keep rooms 20°C–26°C
                  </span>
                </div>

                {r2 && (
                  <div className="pt-2 border-t border-[var(--line)] space-y-1.5 text-xs tabular-nums">
                    <div className="flex justify-between items-center text-[12px]">
                      <span className="text-[var(--ink-2)]">vs Standard home ({r2.O2.toFixed(1)} kWh/m²/yr):</span>
                      <strong className={prediction.O2 <= r2.O2 ? "text-[var(--good)]" : "text-[var(--hot)]"}>
                        {formatEnergyDelta(prediction.O2 - r2.O2)}
                      </strong>
                    </div>
                    {r1 && (
                      <div className="flex justify-between items-center text-[12px]">
                        <span className="text-[var(--ink-2)]">vs Lightweight ({r1.O2.toFixed(1)} kWh/m²/yr):</span>
                        <strong className="text-[var(--ink)]">
                          {formatEnergyDelta(prediction.O2 - r1.O2)}
                        </strong>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="pt-2 border-t border-[var(--line)] flex flex-wrap gap-2.5">
              <Link
                href={`/pareto?city=${selectedCity}`}
                className="min-h-[44px] px-3.5 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs font-semibold text-[var(--ink)] hover:border-[var(--primary)] inline-flex items-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
              >
                <Layers className="w-3.5 h-3.5 text-[var(--primary)]" aria-hidden="true" />
                <span>Compare Trade-offs</span>
              </Link>
              <Link
                href="/explain"
                className="min-h-[44px] px-3.5 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs font-semibold text-[var(--ink)] hover:border-[var(--primary)] inline-flex items-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
              >
                <Sparkles className="w-3.5 h-3.5 text-[var(--primary)]" aria-hidden="true" />
                <span>See What Drives Comfort</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Phase 4: Side-by-Side Comparison & Local Saved Designs (up to 5) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6" aria-label="Compare and save designs">
        {/* Card A: Compare Two Designs Side-by-Side */}
        <div className="rounded-[8px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
            <div>
              <h2 className="text-base font-semibold text-[var(--ink)] flex items-center gap-2">
                <GitCompare className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
                <span>Compare two designs</span>
              </h2>
              <p className="text-xs text-[var(--ink-2)]">
                Current sliders vs a sample or saved design in {cityInfo.name}.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="compare-target-select" className="text-xs text-[var(--ink-2)] sr-only">
                Choose design to compare against current settings
              </label>
              <select
                id="compare-target-select"
                value={compareTargetId}
                onChange={(e) => setCompareTargetId(e.target.value)}
                className="min-h-[44px] px-3 py-1.5 rounded-[6px] border border-[var(--line)] bg-[var(--surface-2)] text-xs font-medium text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              >
                <optgroup label="Sample designs">
                  {SAMPLE_DESIGNS.map((s) => (
                    <option key={s.id} value={`sample:${s.id}`}>
                      Sample: {s.name}
                    </option>
                  ))}
                </optgroup>
                {savedDesigns.length > 0 && (
                  <optgroup label="Your saved designs">
                    {savedDesigns.map((d) => (
                      <option key={d.id} value={`saved:${d.id}`}>
                        Saved: {d.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs tabular-nums">
            {/* Metric 1: ML Discomfort */}
            {(() => {
              const diff = Number((prediction.O1_ml - comparisonTarget.prediction.O1_ml).toFixed(1));
              return (
                <div className="p-3.5 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] space-y-1.5">
                  <div className="font-semibold text-[var(--ink)]">Discomfort (ML)</div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-2)]">Current:</span>
                    <strong>{prediction.O1_ml}%</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-2)] truncate max-w-[110px]" title={comparisonTarget.name}>
                      {comparisonTarget.name}:
                    </span>
                    <strong>{comparisonTarget.prediction.O1_ml}%</strong>
                  </div>
                  <div className="pt-1.5 border-t border-[var(--line)] flex justify-between">
                    <span className="text-[var(--ink-2)]">Difference:</span>
                    <strong className={diff <= 0 ? "text-[var(--good)]" : "text-[var(--hot)]"}>
                      {formatPercentagePoints(diff)}
                    </strong>
                  </div>
                </div>
              );
            })()}

            {/* Metric 2: Adaptive Discomfort */}
            {(() => {
              const diff = Number((prediction.O1_adapt - comparisonTarget.prediction.O1_adapt).toFixed(1));
              return (
                <div className="p-3.5 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] space-y-1.5">
                  <div className="font-semibold text-[var(--ink)]">Adaptive discomfort</div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-2)]">Current:</span>
                    <strong>{prediction.O1_adapt}%</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-2)] truncate max-w-[110px]" title={comparisonTarget.name}>
                      {comparisonTarget.name}:
                    </span>
                    <strong>{comparisonTarget.prediction.O1_adapt}%</strong>
                  </div>
                  <div className="pt-1.5 border-t border-[var(--line)] flex justify-between">
                    <span className="text-[var(--ink-2)]">Difference:</span>
                    <strong className={diff <= 0 ? "text-[var(--good)]" : "text-[var(--hot)]"}>
                      {formatPercentagePoints(diff)}
                    </strong>
                  </div>
                </div>
              );
            })()}

            {/* Metric 3: Energy Use */}
            {(() => {
              const diff = Number((prediction.O2 - comparisonTarget.prediction.O2).toFixed(1));
              return (
                <div className="p-3.5 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] space-y-1.5">
                  <div className="font-semibold text-[var(--ink)]">HVAC Energy</div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-2)]">Current:</span>
                    <strong>{prediction.O2.toFixed(1)} kWh/m²</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-2)] truncate max-w-[110px]" title={comparisonTarget.name}>
                      {comparisonTarget.name}:
                    </span>
                    <strong>{comparisonTarget.prediction.O2.toFixed(1)} kWh/m²</strong>
                  </div>
                  <div className="pt-1.5 border-t border-[var(--line)] flex justify-between">
                    <span className="text-[var(--ink-2)]">Difference:</span>
                    <strong className={diff <= 0 ? "text-[var(--good)]" : "text-[var(--hot)]"}>
                      {formatEnergyDelta(diff)}
                    </strong>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>

        {/* Card B: Save Designs Locally (up to 5) */}
        <div className="rounded-[8px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6 space-y-4">
          <div className="border-b border-[var(--line)] pb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--ink)] flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
                <span>Saved designs ({savedDesigns.length} / {MAX_SAVED_DESIGNS})</span>
              </h2>
              <p className="text-xs text-[var(--ink-2)]">
                Stored only in your browser for quick reloading.
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveLocally} className="flex flex-col sm:flex-row gap-2">
            <label htmlFor="save-design-name" className="sr-only">
              Name for saved design
            </label>
            <input
              id="save-design-name"
              type="text"
              maxLength={48}
              value={saveNameInput}
              onChange={(e) => setSaveNameInput(e.target.value)}
              placeholder="Name this design (e.g. White roof + shade)"
              className="flex-1 min-h-[44px] px-3 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 py-2 rounded-[8px] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold hover:opacity-90 shrink-0 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            >
              Save locally
            </button>
          </form>

          {saveFeedback && (
            <p
              role={saveFeedback.type === "err" ? "alert" : "status"}
              className={`text-xs font-medium ${saveFeedback.type === "err" ? "text-[var(--warn)]" : "text-[var(--good)]"}`}
            >
              {saveFeedback.text}
            </p>
          )}

          {savedDesigns.length === 0 ? (
            <div className="p-4 rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)] text-xs text-[var(--ink-2)]">
              No saved designs yet. Give your current slider setup a name above to save up to {MAX_SAVED_DESIGNS} designs here.
            </div>
          ) : (
            <ul className="space-y-2" aria-label="Saved designs list">
              {savedDesigns.map((d) => (
                <li
                  key={d.id}
                  className="p-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--ink)] truncate">{d.name}</div>
                    <div className="text-[11px] text-[var(--ink-2)]">
                      {CITIES_DATA[d.city]?.name || d.city} · Roof {d.variables.roof_insulation_thickness}mm · α {d.variables.roof_solar_absorptance.toFixed(2)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleLoadSaved(d)}
                      className="min-h-[36px] px-3 py-1 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] font-semibold hover:border-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
                    >
                      Load
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSaved(d.id)}
                      aria-label={`Delete saved design ${d.name}`}
                      className="min-h-[36px] min-w-[36px] p-1.5 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-2)] hover:text-[var(--hot)] hover:border-[var(--hot)] inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <StudioB2BPanel
        selectedCity={selectedCity}
        design={design}
        prediction={prediction}
        dimensions={dimensions}
        extras={extras}
        activeProjectId={activeProjectId}
        onChangeProjectId={setActiveProjectId}
        onChangeDimensions={setDimensions}
        onChangeExtras={setExtras}
        onApplyDesign={(next) => setDesign(next)}
      />

      {/* Side-by-Side Comparison Modal with Nearest Verified Pareto Design */}
      {showCompareModal && nearestPareto && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-[var(--surface)] border border-[var(--line)] rounded-[8px] max-w-2xl w-full p-6 space-y-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[var(--line)] pb-3">
              <div>
                <span className="text-xs font-semibold text-[var(--primary)] uppercase tracking-wider block">
                  Ground Truth Verification Benchmark
                </span>
                <h3 className="text-lg font-semibold text-[var(--ink)] flex items-center space-x-2">
                  <span>Comparison with Nearest Pareto Design</span>
                  <code>{nearestPareto.nearestDesign.pareto_id}</code>
                  <Badge variant="warn">★ Verified</Badge>
                </h3>
              </div>
              <button
                onClick={() => setShowCompareModal(false)}
                className="p-1 rounded-[6px] hover:bg-[var(--surface-2)] text-[var(--ink-2)] hover:text-[var(--ink)] transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-[var(--ink-2)] leading-relaxed">
              Below is the closest non-dominated shelter design for <strong>{cityInfo.name}</strong> directly simulated and verified in EnergyPlus {PIPELINE_CONSTANTS.ENERGYPLUS_VERSION} (distance metric = {nearestPareto.distance}).
            </p>

            {/* Comparison Table */}
            <div className="overflow-x-auto rounded-[var(--radius)] border border-[var(--line)]">
              <table className="w-full text-xs text-left tabular-nums divide-y divide-[var(--line)]">
                <thead className="bg-[var(--surface-2)] text-[var(--ink-2)]">
                  <tr>
                    <th className="py-2 px-3 text-left">Variable / Objective</th>
                    <th className="py-2 px-3 font-semibold text-[var(--ink)] text-right">Your Custom Design</th>
                    <th className="py-2 px-3 font-semibold text-[var(--primary)] text-right">Nearest Verified ({nearestPareto.nearestDesign.pareto_id})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)] text-[var(--ink)]">
                  <tr>
                    <td className="py-2 px-3 font-medium text-[var(--ink-2)] text-left">Roof Insulation</td>
                    <td className="py-2 px-3 text-right">{design.roof_insulation_thickness} mm</td>
                    <td className="py-2 px-3 font-semibold text-right">
                      {Math.round(nearestPareto.nearestDesign.roof_insulation_thickness * 1000)} mm
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-medium text-[var(--ink-2)] text-left">Wall Insulation</td>
                    <td className="py-2 px-3 text-right">{design.wall_insulation_thickness} mm</td>
                    <td className="py-2 px-3 font-semibold text-right">
                      {Math.round(nearestPareto.nearestDesign.wall_insulation_thickness * 1000)} mm
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-medium text-[var(--ink-2)] text-left">Thermal Wall Mass</td>
                    <td className="py-2 px-3 capitalize text-right">{design.wall_mass_class}</td>
                    <td className="py-2 px-3 font-semibold capitalize text-right">{nearestPareto.nearestDesign.wall_mass_class}</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-medium text-[var(--ink-2)] text-left">Roof Solar Absorptance</td>
                    <td className="py-2 px-3 text-right">{design.roof_solar_absorptance.toFixed(2)}</td>
                    <td className="py-2 px-3 font-semibold text-right">{nearestPareto.nearestDesign.roof_solar_absorptance.toFixed(2)}</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-medium text-[var(--ink-2)] text-left">Window-to-Wall Ratio (WWR)</td>
                    <td className="py-2 px-3 text-right">{design.wwr}%</td>
                    <td className="py-2 px-3 font-semibold text-right">
                      {Math.round(nearestPareto.nearestDesign.wwr <= 1 ? nearestPareto.nearestDesign.wwr * 100 : nearestPareto.nearestDesign.wwr)}%
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-medium text-[var(--ink-2)] text-left">Azimuth Orientation</td>
                    <td className="py-2 px-3 text-right">{design.orientation}°</td>
                    <td className="py-2 px-3 font-semibold text-right">{Math.round(nearestPareto.nearestDesign.orientation)}°</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-medium text-[var(--ink-2)] text-left">Overhang Shading Depth</td>
                    <td className="py-2 px-3 text-right">{design.shading_depth.toFixed(2)} m</td>
                    <td className="py-2 px-3 font-semibold text-right">{nearestPareto.nearestDesign.shading_depth.toFixed(2)} m</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-3 font-medium text-[var(--ink-2)] text-left">Natural Ventilation</td>
                    <td className="py-2 px-3 text-right">{design.ventilation_ach.toFixed(1)} ACH</td>
                    <td className="py-2 px-3 font-semibold text-right">{nearestPareto.nearestDesign.ventilation_ach.toFixed(1)} ACH</td>
                  </tr>
                  <tr className="bg-[var(--surface-2)]/60">
                    <td className="py-2 px-3 font-medium text-[var(--ink)] text-left">O1 Discomfort (ML model)</td>
                    <td className="py-2 px-3 text-[var(--hot)] font-semibold text-right">{prediction.O1_ml}%</td>
                    <td className="py-2 px-3 font-bold text-[var(--hot)] text-right">
                      {nearestPareto.nearestDesign.verified_O1_ml != null
                        ? `${nearestPareto.nearestDesign.verified_O1_ml.toFixed(1)}% (verified)`
                        : `${nearestPareto.nearestDesign.O1_ml.toFixed(1)}%`}
                    </td>
                  </tr>
                  <tr className="bg-[var(--surface-2)]/60">
                    <td className="py-2 px-3 font-medium text-[var(--ink)] text-left">O2 Annual HVAC Energy</td>
                    <td className="py-2 px-3 font-semibold text-right">{prediction.O2.toFixed(1)} kWh/m²</td>
                    <td className="py-2 px-3 font-bold text-[var(--ink)] text-right">
                      {nearestPareto.nearestDesign.verified_O2 != null
                        ? `${nearestPareto.nearestDesign.verified_O2.toFixed(1)} kWh/m² (verified)`
                        : `${nearestPareto.nearestDesign.O2.toFixed(1)} kWh/m²`}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
              <Link
                href={`/pareto?city=${selectedCity}&design=${nearestPareto.nearestDesign.pareto_id}`}
                className="text-xs text-[var(--primary)] hover:underline flex items-center space-x-1"
              >
                <span>View {nearestPareto.nearestDesign.pareto_id} in Pareto Explorer</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setShowCompareModal(false)}
                  className="px-3 py-1.5 rounded-[6px] bg-[var(--surface-2)] hover:bg-[var(--surface)] border border-[var(--line)] text-xs text-[var(--ink)] transition"
                >
                  Close
                </button>
                <button
                  onClick={() => applyVerifiedDesign(nearestPareto.nearestDesign)}
                  className="px-3.5 py-1.5 rounded-[6px] bg-[var(--primary)] hover:bg-[var(--primary)]/90 text-white text-xs font-medium transition flex items-center space-x-1.5 shadow-sm"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Apply this verified design to sliders</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function EvaluatePage() {
  return (
    <Suspense
      fallback={
        <div className="py-12">
          <LoadingCardState message="Loading climate data and 3D simulator..." />
        </div>
      }
    >
      <EvaluateContent />
    </Suspense>
  );
}
