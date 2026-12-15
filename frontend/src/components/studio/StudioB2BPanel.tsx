"use client";

import React, { useMemo, useState } from "react";
import {
  Building2,
  Sun,
  Search,
  RotateCcw,
  Plus,
  Layers,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Code2,
} from "lucide-react";
import { useAppContext } from "@/context/AppContext";
import { CityKey, DesignVariables, PredictionResult } from "@/types";
import { BuildingDimensions, DesignVariant, EnvelopeExtras } from "@/types/b2b";
import {
  CONTROL_API_MAP,
  fetchCityComfortNormsWithApi,
  fetchParetoWithApi,
} from "@/lib/api/client";
import { predictDesignObjectives } from "@/lib/surrogate";
import materialsJson from "@/data/materials.json";
import { Dialog } from "@/components/ui/Dialog";
import { GLOSSARY } from "@/lib/glossary";
import { GlossaryTip } from "@/components/ui/Tooltip";

interface StudioB2BPanelProps {
  selectedCity: CityKey;
  design: DesignVariables;
  prediction: PredictionResult;
  dimensions: BuildingDimensions;
  extras: EnvelopeExtras;
  activeProjectId: string | null;
  onChangeProjectId: (id: string | null) => void;
  onChangeDimensions: (dims: BuildingDimensions) => void;
  onChangeExtras: (extras: EnvelopeExtras) => void;
  onApplyDesign: (next: DesignVariables) => void;
}

export function StudioB2BPanel({
  selectedCity,
  design,
  prediction,
  dimensions,
  extras,
  activeProjectId,
  onChangeProjectId,
  onChangeDimensions,
  onChangeExtras,
  onApplyDesign,
}: StudioB2BPanelProps) {
  const { projects, updateProjects, activeRole, team, mode, language } = useAppContext();

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || null,
    [projects, activeProjectId]
  );

  const [dimError, setDimError] = useState<string | null>(null);
  const [matPickerOpen, setMatPickerOpen] = useState(false);
  const [matSearch, setMatSearch] = useState("");
  const [variantName, setVariantName] = useState("");
  const [variantMsg, setVariantMsg] = useState<string | null>(null);
  const [apiProbeState, setApiProbeState] = useState<{
    loading: boolean;
    source: string | null;
    message: string | null;
    error: string | null;
  }>({ loading: false, source: null, message: null, error: null });
  const [showApiMap, setShowApiMap] = useState(false);

  const canEdit = activeRole === "Admin" || activeRole === "Designer";

  const filteredMaterials = useMemo(() => {
    const q = matSearch.trim().toLowerCase();
    const list = materialsJson.materials as Array<{
      id: string;
      display_name_en: string;
      display_name_hi?: string;
      category: string;
      thermal_conductivity_w_mk?: number;
      density_kg_m3?: number;
      solar_absorptance?: number;
    }>;
    return list.filter(
      (m) =>
        !q ||
        m.display_name_en.toLowerCase().includes(q) ||
        (m.display_name_hi || "").toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.id.toLowerCase().includes(q)
    );
  }, [matSearch]);

  const validateAndSetDim = (field: keyof BuildingDimensions, rawVal: number) => {
    const next = { ...dimensions, [field]: rawVal };
    if (Number.isNaN(rawVal)) {
      setDimError("Enter a valid numeric dimension.");
      return;
    }
    if (next.length_m < 3 || next.length_m > 50) {
      setDimError("Building length must be between 3 m and 50 m.");
      return;
    }
    if (next.width_m < 3 || next.width_m > 40) {
      setDimError("Building width must be between 3 m and 40 m.");
      return;
    }
    if (next.floor_height_m < 2.4 || next.floor_height_m > 4.5) {
      setDimError("Floor-to-floor height must be between 2.4 m and 4.5 m.");
      return;
    }
    if (next.floors < 1 || next.floors > 12) {
      setDimError("Number of floors must be between 1 and 12.");
      return;
    }
    setDimError(null);
    onChangeDimensions(next);
  };

  const applyMaterialFromCatalog = (matId: string) => {
    const nextExtras = { ...extras };
    const nextDesign = { ...design };
    if (matId === "mat_lightweight_drywall") {
      nextExtras.wall_material_id = matId;
      nextDesign.wall_mass_class = "light";
    } else if (matId === "mat_clay_brick") {
      nextExtras.wall_material_id = matId;
      nextDesign.wall_mass_class = "medium";
    } else if (matId === "mat_concrete_heavy") {
      nextExtras.wall_material_id = matId;
      nextDesign.wall_mass_class = "heavy";
    } else if (matId === "mat_cool_roof_coating") {
      nextExtras.roof_type = "cool_roof_rcc";
      nextDesign.roof_solar_absorptance = 0.35;
    } else if (matId === "mat_standard_roof_finish") {
      nextExtras.roof_type = "rcc_slab";
      nextDesign.roof_solar_absorptance = 0.65;
    } else if (matId === "mat_eps_roof_insulation") {
      nextDesign.roof_insulation_thickness = 100;
    } else if (matId === "mat_eps_wall_insulation") {
      nextDesign.wall_insulation_thickness = 75;
    } else if (matId === "mat_shading_cantilever") {
      nextExtras.louvre_type = "horizontal_overhang";
      nextDesign.shading_depth = 0.75;
    }
    onChangeExtras(nextExtras);
    onApplyDesign(nextDesign);
    setMatPickerOpen(false);
    setVariantMsg(`Applied material "${matId}" properties to Design Studio.`);
  };

  const handleSaveVariantToProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject) return;
    const label = variantName.trim() || `Variant ${activeProject.variants.length + 1}`;
    const now = new Date().toISOString();
    const newVar: DesignVariant = {
      id: `var-${Date.now()}`,
      name: label,
      createdAt: now,
      author: team[0]?.name || "Studio Designer",
      design: { ...design },
      dimensions: { ...dimensions },
      extras: { ...extras },
      predicted_O1_ml: prediction.O1_ml,
      predicted_O1_adapt: prediction.O1_adapt,
      predicted_O2: prediction.O2,
    };

    const nextRevNum = (activeProject.versions[activeProject.versions.length - 1]?.versionNumber || 1) + 1;
    const updated = projects.map((p) =>
      p.id === activeProject.id
        ? {
            ...p,
            city: selectedCity,
            design: { ...design },
            dimensions: { ...dimensions },
            extras: { ...extras },
            updatedAt: now,
            variants: [...p.variants, newVar],
            versions: [
              ...p.versions,
              {
                versionId: `${p.id}-rev${nextRevNum}`,
                versionNumber: nextRevNum,
                savedAt: now,
                savedBy: team[0]?.name || "Studio Designer",
                summary: `Saved studio variant "${label}"`,
                design: { ...design },
                dimensions: { ...dimensions },
                extras: { ...extras },
                status: p.status,
              },
            ],
            activity: [
              {
                id: `act-${Date.now()}`,
                actor: team[0]?.name || "Studio Designer",
                role: activeRole,
                action: `Saved variant "${label}" (O1=${prediction.O1_ml}%, O2=${prediction.O2})`,
                timestamp: now,
              },
              ...p.activity,
            ],
          }
        : p
    );
    updateProjects(updated);
    setVariantName("");
    setVariantMsg(`Saved "${label}" to project "${activeProject.name}" (v${nextRevNum}).`);
  };

  const handleResetToProjectBaseline = () => {
    if (!activeProject) return;
    onApplyDesign({ ...activeProject.baselineDesign });
    setVariantMsg(`Reset sliders to "${activeProject.name}" baseline.`);
  };

  const handleSyncWithPerson1Api = async () => {
    setApiProbeState({ loading: true, source: null, message: null, error: null });
    try {
      const [paretoRes, normsRes] = await Promise.all([
        fetchParetoWithApi(selectedCity, false),
        fetchCityComfortNormsWithApi(selectedCity),
      ]);
      const isLive = paretoRes.source === "live-api" && normsRes.source === "live-api";
      setApiProbeState({
        loading: false,
        source: isLive ? "live-api" : "offline-fallback",
        message: isLive
          ? `Synced ${paretoRes.data.length} Pareto designs & norms from Person 1 FastAPI (${paretoRes.latencyMs} ms).`
          : `Person 1 API offline (${paretoRes.warning || "unreachable"}) — using verified precomputed local fallback (${paretoRes.data.length} designs).`,
        error: null,
      });
    } catch (err) {
      setApiProbeState({
        loading: false,
        source: "offline-fallback",
        message: null,
        error: err instanceof Error ? err.message : "Failed to query Person 1 API",
      });
    }
  };

  const totalAreaM2 = Math.round(dimensions.length_m * dimensions.width_m * dimensions.floors * 10) / 10;
  const isCanonical20m2 =
    Math.abs(dimensions.length_m - 5) < 0.1 &&
    Math.abs(dimensions.width_m - 4) < 0.1 &&
    dimensions.floors === 1;

  return (
    <section className="space-y-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-sm">
      {/* Top Row: Project Binding + API Sync + Material Picker */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[var(--line)]">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-[var(--ink)] flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
            <span>B2B Studio Controls: Dimensions, Materials, Sun Path &amp; Variants</span>
          </h2>
          <p className="text-xs text-[var(--ink-2)]">
            Bind edits to a client project, customize floor plan &amp; louvres, and verify Person 1 API mappings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeProjectId || ""}
            onChange={(e) => onChangeProjectId(e.target.value || null)}
            aria-label="Bind to B2B project"
            className="min-h-[38px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs font-medium text-[var(--ink)]"
          >
            <option value="">Standalone Sandbox (no project)</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                Project: {p.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setMatPickerOpen(true)}
            className="min-h-[38px] px-3 py-1.5 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] hover:border-[var(--primary)] text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1.5"
          >
            <Search className="w-3.5 h-3.5 text-[var(--primary)]" />
            <span>Search Materials</span>
          </button>

          <button
            type="button"
            onClick={handleSyncWithPerson1Api}
            disabled={apiProbeState.loading}
            className="min-h-[38px] px-3 py-1.5 rounded-[8px] bg-[var(--primary)]/10 border border-[var(--primary)]/30 text-xs font-semibold text-[var(--primary)] inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${apiProbeState.loading ? "animate-spin" : ""}`} />
            <span>{apiProbeState.loading ? "Syncing..." : "Sync Person 1 API"}</span>
          </button>
        </div>
      </div>

      {variantMsg && (
        <div role="status" className="p-3 rounded-[8px] border border-[var(--good)]/30 bg-[var(--good)]/10 text-xs text-[var(--ink)] flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-[var(--good)]" />
            {variantMsg}
          </span>
          <button type="button" onClick={() => setVariantMsg(null)} className="text-[var(--ink-2)] hover:text-[var(--ink)]">
            Dismiss
          </button>
        </div>
      )}

      {apiProbeState.message && (
        <div role="status" className="p-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs text-[var(--ink)]">
          {apiProbeState.message}
        </div>
      )}

      {apiProbeState.error && (
        <div role="alert" className="p-3 rounded-[8px] border border-[var(--bad)]/40 bg-[var(--bad)]/10 text-xs text-[var(--bad)] flex items-center justify-between gap-2">
          <span>{apiProbeState.error}</span>
          <button type="button" onClick={handleSyncWithPerson1Api} className="font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {/* Grid: Dimensions + Envelope Customization + Sun Path */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* 1. Dimensions with Validation */}
        <div className="p-4 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]/40 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
              Building Dimensions
            </h3>
            <span className="text-xs font-semibold text-[var(--ink)] tabular-nums">{totalAreaM2} m²</span>
          </div>

          {dimError && (
            <div role="alert" className="p-2 rounded-[6px] border border-[var(--bad)]/40 bg-[var(--bad)]/10 text-[11px] text-[var(--bad)] flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{dimError}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--ink-2)]">Length (3–50 m)</span>
              <input
                type="number"
                min={3}
                max={50}
                step={0.5}
                value={dimensions.length_m}
                onChange={(e) => validateAndSetDim("length_m", Number(e.target.value))}
                className="w-full min-h-[36px] px-2.5 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--ink-2)]">Width (3–40 m)</span>
              <input
                type="number"
                min={3}
                max={40}
                step={0.5}
                value={dimensions.width_m}
                onChange={(e) => validateAndSetDim("width_m", Number(e.target.value))}
                className="w-full min-h-[36px] px-2.5 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--ink-2)]">Floor Height (2.4–4.5 m)</span>
              <input
                type="number"
                min={2.4}
                max={4.5}
                step={0.1}
                value={dimensions.floor_height_m}
                onChange={(e) => validateAndSetDim("floor_height_m", Number(e.target.value))}
                className="w-full min-h-[36px] px-2.5 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--ink-2)]">Floors (1–12)</span>
              <input
                type="number"
                min={1}
                max={12}
                step={1}
                value={dimensions.floors}
                onChange={(e) => validateAndSetDim("floors", Number(e.target.value))}
                className="w-full min-h-[36px] px-2.5 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]"
              />
            </label>
          </div>

          {!isCanonical20m2 && (
            <p className="text-[11px] text-[var(--warn)] leading-snug">
              {/* TODO(Person-1-API): Live custom-geometry EnergyPlus API */}
              3D geometry &amp; BOM area scale to {totalAreaM2} m², while surrogate O1/O2 per-m² baselines are calibrated on the 20 m² EnergyPlus shelter.
            </p>
          )}
        </div>

        {/* 2. Roof, Floor, Glazing & Louvre Assemblies */}
        <div className="p-4 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]/40 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
              Assemblies &amp; Louvres
            </h3>
            <div className="flex items-center gap-1">
              <GlossaryTip termKey="uValue" label="U-value" />
              <GlossaryTip termKey="shgc" label="SHGC" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--ink-2)]">Roof Type</span>
              <select
                value={extras.roof_type}
                onChange={(e) => onChangeExtras({ ...extras, roof_type: e.target.value as EnvelopeExtras["roof_type"] })}
                className="w-full min-h-[36px] px-2 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]"
              >
                <option value="cool_roof_rcc">Cool Reflective RCC</option>
                <option value="insulated_deck">Insulated Deck</option>
                <option value="rcc_slab">Standard RCC Slab</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] text-[var(--ink-2)]">Floor Assembly</span>
              <select
                value={extras.floor_type}
                onChange={(e) => onChangeExtras({ ...extras, floor_type: e.target.value as EnvelopeExtras["floor_type"] })}
                className="w-full min-h-[36px] px-2 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]"
              >
                <option value="slab_on_grade">Slab on Grade</option>
                <option value="raised_insulated">Raised Insulated</option>
                <option value="terrazzo">Terrazzo / Stone</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] text-[var(--ink-2)]">Glazing Spec</span>
              <select
                value={extras.glazing_type}
                onChange={(e) => onChangeExtras({ ...extras, glazing_type: e.target.value as EnvelopeExtras["glazing_type"] })}
                className="w-full min-h-[36px] px-2 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]"
              >
                <option value="single_clear_6mm">6mm Clear (Baseline)</option>
                <option value="double_low_e">Double Low-E</option>
                <option value="tinted_solar">Solar Tinted</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] text-[var(--ink-2)]">Louvre System</span>
              <select
                value={extras.louvre_type}
                onChange={(e) => onChangeExtras({ ...extras, louvre_type: e.target.value as EnvelopeExtras["louvre_type"] })}
                className="w-full min-h-[36px] px-2 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]"
              >
                <option value="horizontal_overhang">Horizontal Overhang</option>
                <option value="vertical_fins">Vertical Fins</option>
                <option value="egg_crate">Egg-Crate Louvres</option>
                <option value="none">No Louvres</option>
              </select>
            </label>
          </div>
        </div>

        {/* 3. Sun Path Controls + Save/Reset Variant */}
        <div className="p-4 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]/40 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--primary)] flex items-center gap-1.5">
            <Sun className="w-3.5 h-3.5 text-[var(--warn)]" />
            <span>3D Sun Path &amp; Variants</span>
          </h3>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <label htmlFor="studio-sun-hour" className="text-[11px] text-[var(--ink-2)]">
                Solar Time (06:00–18:00)
              </label>
              <span className="font-semibold tabular-nums">{extras.sun_hour}:00</span>
            </div>
            <input
              id="studio-sun-hour"
              type="range"
              min={6}
              max={18}
              step={1}
              value={extras.sun_hour}
              onChange={(e) => onChangeExtras({ ...extras, sun_hour: Number(e.target.value) })}
              className="w-full accent-[var(--primary)]"
            />

            <div className="grid grid-cols-3 gap-1.5 pt-1">
              {(["summer", "equinox", "winter"] as const).map((season) => (
                <button
                  key={season}
                  type="button"
                  onClick={() => onChangeExtras({ ...extras, sun_season: season })}
                  className={`py-1.5 rounded-[6px] text-[11px] font-semibold capitalize border ${
                    extras.sun_season === season
                      ? "bg-[var(--primary)] text-[var(--primary-contrast)] border-[var(--primary)]"
                      : "bg-[var(--surface)] text-[var(--ink-2)] border-[var(--line)]"
                  }`}
                >
                  {season}
                </button>
              ))}
            </div>
          </div>

          {activeProject && canEdit && (
            <form onSubmit={handleSaveVariantToProject} className="pt-2 border-t border-[var(--line)] space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={variantName}
                  onChange={(e) => setVariantName(e.target.value)}
                  placeholder="Variant name (e.g. Cool Roof v2)"
                  className="flex-1 min-h-[34px] px-2.5 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] text-xs text-[var(--ink)]"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-[6px] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Save</span>
                </button>
              </div>
              <button
                type="button"
                onClick={handleResetToProjectBaseline}
                className="w-full py-1.5 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] text-[11px] font-semibold text-[var(--ink)] inline-flex items-center justify-center gap-1.5 hover:border-[var(--primary)]"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset to Project Baseline</span>
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Saved Project Variants Comparison Table */}
      {activeProject && activeProject.variants.length > 0 && (
        <div className="pt-2 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-[var(--ink)] flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[var(--primary)]" />
              <span>Project Variants Comparison — {activeProject.name}</span>
            </h3>
            <span className="text-[11px] text-[var(--ink-2)]">{activeProject.variants.length} saved variants</span>
          </div>

          <div className="overflow-x-auto rounded-[8px] border border-[var(--line)]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--surface-2)] border-b border-[var(--line)] text-[var(--ink-2)]">
                  <th className="py-2 px-3 font-semibold">Variant</th>
                  <th className="py-2 px-3 font-semibold">Envelope</th>
                  <th className="py-2 px-3 font-semibold text-right">Discomfort (O1 ML)</th>
                  <th className="py-2 px-3 font-semibold text-right">Energy (O2)</th>
                  <th className="py-2 px-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {activeProject.variants.map((v) => {
                  const liveCheck = predictDesignObjectives(selectedCity, v.design);
                  return (
                    <tr key={v.id} className="hover:bg-[var(--surface-2)]/40">
                      <td className="py-2 px-3 font-semibold text-[var(--ink)]">
                        {v.name} {v.isBaseline && <span className="text-[10px] text-[var(--ink-2)]">(Baseline)</span>}
                      </td>
                      <td className="py-2 px-3 text-[var(--ink-2)]">
                        R {v.design.roof_insulation_thickness}mm · W {v.design.wall_insulation_thickness}mm ({v.design.wall_mass_class}) · WWR {v.design.wwr}%
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums font-semibold">{liveCheck.O1_ml.toFixed(1)}%</td>
                      <td className="py-2 px-3 text-right tabular-nums font-semibold">{liveCheck.O2.toFixed(1)} kWh/m²</td>
                      <td className="py-2 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            onApplyDesign({ ...v.design });
                            onChangeDimensions({ ...v.dimensions });
                            onChangeExtras({ ...v.extras });
                          }}
                          className="text-[var(--link)] font-semibold hover:underline"
                        >
                          Load
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Control -> Person 1 API Endpoint Map */}
      <div className="pt-2 border-t border-[var(--line)]">
        <button
          type="button"
          onClick={() => setShowApiMap((v) => !v)}
          className="text-xs font-semibold text-[var(--ink)] hover:text-[var(--primary)] inline-flex items-center gap-1.5"
        >
          <Code2 className="w-4 h-4 text-[var(--primary)]" />
          <span>
            {showApiMap ? "Hide" : "Show"} Control → Person 1 API Endpoint Map ({CONTROL_API_MAP.length} endpoints)
          </span>
        </button>

        {showApiMap && (
          <div className="mt-3 overflow-x-auto rounded-[8px] border border-[var(--line)]">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-[var(--surface-2)] border-b border-[var(--line)] text-[var(--ink-2)]">
                  <th className="py-2 px-3 font-semibold">Studio / App Control</th>
                  <th className="py-2 px-3 font-semibold">Person 1 API Endpoint</th>
                  <th className="py-2 px-3 font-semibold">Request Fields</th>
                  <th className="py-2 px-3 font-semibold">Response Fields</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {CONTROL_API_MAP.map((row) => (
                  <tr key={row.endpoint} className="align-top">
                    <td className="py-2 px-3 font-semibold text-[var(--ink)]">{row.controlGroup}</td>
                    <td className="py-2 px-3 font-mono text-[var(--primary)]">
                      {row.method} {row.endpoint}
                    </td>
                    <td className="py-2 px-3 font-mono text-[var(--ink-2)]">
                      {row.requestFields.length > 0 ? row.requestFields.join(", ") : "—"}
                    </td>
                    <td className="py-2 px-3 font-mono text-[var(--ink-2)]">
                      {row.responseFields.join(", ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Searchable Material Catalog Dialog */}
      <Dialog
        open={matPickerOpen}
        onClose={() => setMatPickerOpen(false)}
        title="Searchable Material Catalog"
        description="Thermal conductivity, solar absorptance, embodied carbon (ICE), and CPWD DSR cost status."
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--ink-2)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={matSearch}
              onChange={(e) => setMatSearch(e.target.value)}
              placeholder="Filter materials by name or category (brick, cool roof, EPS, glazing)..."
              className="w-full min-h-[40px] pl-9 pr-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs text-[var(--ink)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[55vh] overflow-y-auto pr-1">
            {filteredMaterials.map((mat) => (
              <div
                key={mat.id}
                className="p-3.5 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]/50 flex flex-col justify-between gap-2.5 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-[var(--ink)]">
                      {language === "hi" && mat.display_name_hi ? mat.display_name_hi : mat.display_name_en}
                    </p>
                    <span className="px-2 py-0.5 rounded bg-[var(--surface)] border border-[var(--line)] text-[10px] capitalize">
                      {mat.category.replace(/_/g, " ")}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--ink-2)]">
                    k = {mat.thermal_conductivity_w_mk ?? "N/A"} W/m·K · ρ = {mat.density_kg_m3 ?? "N/A"} kg/m³
                    {mat.solar_absorptance != null ? ` · α = ${mat.solar_absorptance}` : ""}
                  </p>
                  <p className="text-[11px] text-[var(--ink-2)]">
                    Cost range: <span className="font-medium text-[var(--warn)]">Unpopulated in CPWD DSR (D-025)</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => applyMaterialFromCatalog(mat.id)}
                  className="w-full py-1.5 rounded-[6px] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold hover:opacity-90"
                >
                  Apply to Studio
                </button>
              </div>
            ))}
          </div>
        </div>
      </Dialog>

      {mode === "expert" && (
        <p className="text-[11px] text-[var(--ink-2)]">
          Expert check: {GLOSSARY.thermalMass.technicalName} = <strong className="capitalize">{design.wall_mass_class}</strong> · Solar absorptance α = <strong>{design.roof_solar_absorptance.toFixed(2)}</strong>
        </p>
      )}
    </section>
  );
}
