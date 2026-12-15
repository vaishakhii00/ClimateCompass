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
} from "lucide-react";
import { useAppContext } from "@/context/AppContext";
import { CityKey, DesignVariables, PredictionResult } from "@/types";
import { BuildingDimensions, DesignVariant, EnvelopeExtras } from "@/types/b2b";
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
      setDimError("Enter a number for building size.");
      return;
    }
    if (next.length_m < 3 || next.length_m > 50) {
      setDimError("Length needs to be between 3 m and 50 m.");
      return;
    }
    if (next.width_m < 3 || next.width_m > 40) {
      setDimError("Width needs to be between 3 m and 40 m.");
      return;
    }
    if (next.floor_height_m < 2.4 || next.floor_height_m > 4.5) {
      setDimError("Floor height needs to be between 2.4 m and 4.5 m.");
      return;
    }
    if (next.floors < 1 || next.floors > 12) {
      setDimError("Number of floors needs to be between 1 and 12.");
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
    setVariantMsg("Material settings applied to your design.");
  };

  const handleSaveVariantToProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject) return;
    const label = variantName.trim() || `Option ${activeProject.variants.length + 1}`;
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
                summary: `Saved design option "${label}"`,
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
                action: `Saved "${label}"`,
                timestamp: now,
              },
              ...p.activity,
            ],
          }
        : p
    );
    updateProjects(updated);
    setVariantName("");
    setVariantMsg(`Saved "${label}" to ${activeProject.name}.`);
  };

  const handleResetToProjectBaseline = () => {
    if (!activeProject) return;
    onApplyDesign({ ...activeProject.baselineDesign });
    setVariantMsg(`Restored ${activeProject.name} to its starting baseline.`);
  };

  const totalAreaM2 = Math.round(dimensions.length_m * dimensions.width_m * dimensions.floors * 10) / 10;
  const isCanonical20m2 =
    Math.abs(dimensions.length_m - 5) < 0.1 &&
    Math.abs(dimensions.width_m - 4) < 0.1 &&
    dimensions.floors === 1;

  return (
    <section className="space-y-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-5 shadow-sm">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[var(--line)]">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-[var(--ink)] flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
            <span>Building Size, Materials &amp; Sun Controls</span>
          </h2>
          <p className="text-xs text-[var(--ink-2)]">
            Adjust room size, pick real building materials, check sun shadows, and save options to a project.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeProjectId || ""}
            onChange={(e) => onChangeProjectId(e.target.value || null)}
            aria-label="Choose a project"
            className="min-h-[38px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs font-medium text-[var(--ink)]"
          >
            <option value="">Quick sandbox (unsaved)</option>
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
            <span>Browse Materials</span>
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* 1. Dimensions */}
        <div className="p-4 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]/40 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
              Building Size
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
              Your 3D preview scales to {totalAreaM2} m², while comfort estimates still use our 20 m² test house.
            </p>
          )}
        </div>

        {/* 2. Assemblies & Louvres */}
        <div className="p-4 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]/40 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--primary)]">
              Roof, Floor &amp; Shades
            </h3>
            {mode === "expert" && (
              <div className="flex items-center gap-1">
                <GlossaryTip termKey="uValue" label="U-value" />
                <GlossaryTip termKey="shgc" label="SHGC" />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <label className="space-y-1">
              <span className="text-[11px] text-[var(--ink-2)]">Roof Type</span>
              <select
                value={extras.roof_type}
                onChange={(e) => onChangeExtras({ ...extras, roof_type: e.target.value as EnvelopeExtras["roof_type"] })}
                className="w-full min-h-[36px] px-2 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]"
              >
                <option value="cool_roof_rcc">Cool Reflective Roof</option>
                <option value="insulated_deck">Insulated Deck</option>
                <option value="rcc_slab">Standard Concrete Slab</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] text-[var(--ink-2)]">Floor Type</span>
              <select
                value={extras.floor_type}
                onChange={(e) => onChangeExtras({ ...extras, floor_type: e.target.value as EnvelopeExtras["floor_type"] })}
                className="w-full min-h-[36px] px-2 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]"
              >
                <option value="slab_on_grade">Ground Concrete Slab</option>
                <option value="raised_insulated">Raised Insulated Floor</option>
                <option value="terrazzo">Terrazzo / Stone</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] text-[var(--ink-2)]">Window Glass</span>
              <select
                value={extras.glazing_type}
                onChange={(e) => onChangeExtras({ ...extras, glazing_type: e.target.value as EnvelopeExtras["glazing_type"] })}
                className="w-full min-h-[36px] px-2 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]"
              >
                <option value="single_clear_6mm">Single Clear Glass</option>
                <option value="double_low_e">Double Heat-Block Glass</option>
                <option value="tinted_solar">Tinted Solar Glass</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] text-[var(--ink-2)]">Window Shade Style</span>
              <select
                value={extras.louvre_type}
                onChange={(e) => onChangeExtras({ ...extras, louvre_type: e.target.value as EnvelopeExtras["louvre_type"] })}
                className="w-full min-h-[36px] px-2 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]"
              >
                <option value="horizontal_overhang">Top Overhang (Chajja)</option>
                <option value="vertical_fins">Side Fins</option>
                <option value="egg_crate">Full Box Louvres</option>
                <option value="none">No Shades</option>
              </select>
            </label>
          </div>
        </div>

        {/* 3. Sun Path & Save Variant */}
        <div className="p-4 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]/40 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--primary)] flex items-center gap-1.5">
            <Sun className="w-3.5 h-3.5 text-[var(--warn)]" />
            <span>Sun Position &amp; Save Option</span>
          </h3>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <label htmlFor="studio-sun-hour" className="text-[11px] text-[var(--ink-2)]">
                Time of Day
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

          {activeProject && canEdit ? (
            <form onSubmit={handleSaveVariantToProject} className="pt-2 border-t border-[var(--line)] space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={variantName}
                  onChange={(e) => setVariantName(e.target.value)}
                  placeholder="Name this design option"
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
          ) : (
            <p className="pt-2 border-t border-[var(--line)] text-[11px] text-[var(--ink-2)]">
              {!activeProject
                ? "Pick a project above to save and compare design options."
                : "Ask an Admin or Designer to save design options."}
            </p>
          )}
        </div>
      </div>

      {/* Saved Project Variants Comparison */}
      {activeProject && activeProject.variants.length > 0 && (
        <div className="pt-2 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-[var(--ink)] flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[var(--primary)]" />
              <span>Saved Design Options — {activeProject.name}</span>
            </h3>
            <span className="text-[11px] text-[var(--ink-2)]">{activeProject.variants.length} saved</span>
          </div>

          <div className="overflow-x-auto rounded-[8px] border border-[var(--line)]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[var(--surface-2)] border-b border-[var(--line)] text-[var(--ink-2)]">
                  <th className="py-2 px-3 font-semibold">Option</th>
                  <th className="py-2 px-3 font-semibold">Summary</th>
                  <th className="py-2 px-3 font-semibold text-right">Uncomfortable Time</th>
                  <th className="py-2 px-3 font-semibold text-right">Cooling/Heating</th>
                  <th className="py-2 px-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {activeProject.variants.map((v) => {
                  const liveCheck = predictDesignObjectives(selectedCity, v.design);
                  return (
                    <tr key={v.id} className="hover:bg-[var(--surface-2)]/40">
                      <td className="py-2 px-3 font-semibold text-[var(--ink)]">
                        {v.name} {v.isBaseline && <span className="text-[10px] text-[var(--ink-2)]">(Starting design)</span>}
                      </td>
                      <td className="py-2 px-3 text-[var(--ink-2)]">
                        Roof {v.design.roof_insulation_thickness}mm · Wall {v.design.wall_insulation_thickness}mm ({v.design.wall_mass_class}) · Windows {v.design.wwr}%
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

      {/* Searchable Material Catalog Dialog */}
      <Dialog
        open={matPickerOpen}
        onClose={() => setMatPickerOpen(false)}
        title="Browse Building Materials"
        description="Pick a material to apply its insulation, heat-blocking, or wall-mass properties."
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--ink-2)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={matSearch}
              onChange={(e) => setMatSearch(e.target.value)}
              placeholder="Search materials (brick, cool roof, insulation, glass)..."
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
                  {mode === "expert" && (
                    <p className="text-[11px] text-[var(--ink-2)]">
                      k = {mat.thermal_conductivity_w_mk ?? "N/A"} W/m·K · ρ = {mat.density_kg_m3 ?? "N/A"} kg/m³
                      {mat.solar_absorptance != null ? ` · α = ${mat.solar_absorptance}` : ""}
                    </p>
                  )}
                  <p className="text-[11px] text-[var(--ink-2)]">
                    Local cost rates: Coming soon
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => applyMaterialFromCatalog(mat.id)}
                  className="w-full py-1.5 rounded-[6px] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold hover:opacity-90"
                >
                  Use this material
                </button>
              </div>
            ))}
          </div>
        </div>
      </Dialog>

      {mode === "expert" && (
        <p className="text-[11px] text-[var(--ink-2)]">
          Expert detail: {GLOSSARY.thermalMass.technicalName} = <strong className="capitalize">{design.wall_mass_class}</strong> · Solar absorptance α = <strong>{design.roof_solar_absorptance.toFixed(2)}</strong>
        </p>
      )}
    </section>
  );
}
