"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import materialsData from "@/data/materials.json";
import { SAMPLER_BOUNDS } from "@/lib/design_params";
import {
  Layers,
  Info,
  Sliders,
  ArrowRight,
  BrickWall,
  Sun,
  Shield,
  Wind,
  Maximize2
} from "lucide-react";

type FilterGroup = "all" | "walls" | "roof" | "insulation" | "windows" | "airflow";

interface MaterialCardItem {
  id: string;
  title: string;
  group: Exclude<FilterGroup, "all">;
  groupLabel: string;
  explanation: string;
  changesLabel: string;
  specs: Array<{ label: string; value: string }>;
}

const MAT_BY_ID = Object.fromEntries(materialsData.materials.map((m) => [m.id, m])) as Record<string, any>;
const COOL_ROOF_ABSORPTANCE = Number(MAT_BY_ID.mat_cool_roof_coating?.solar_absorptance ?? 0.35);
const STD_ROOF_ABSORPTANCE = Number(MAT_BY_ID.mat_standard_roof_finish?.solar_absorptance ?? 0.65);
const COOL_ROOF_MIDPOINT = Number(((COOL_ROOF_ABSORPTANCE + STD_ROOF_ABSORPTANCE) / 2).toFixed(2));
const MINERAL_WOOL_K = Number(MAT_BY_ID.mat_mineral_wool?.thermal_conductivity_w_mk ?? 0).toFixed(3);
const XPS_K = Number(MAT_BY_ID.mat_xps_insulation?.thermal_conductivity_w_mk ?? 0).toFixed(3);

const PLAIN_DETAILS: Record<
  string,
  { group: Exclude<FilterGroup, "all">; groupLabel: string; explanation: string; changesLabel: string }
> = {
  mat_lightweight_drywall: {
    group: "walls",
    groupLabel: "Walls",
    explanation: "Thin, low-weight fiber cement walls that warm up fast in the sun and cool down quickly at night.",
    changesLabel: "Wall mass class -> Light",
  },
  mat_clay_brick: {
    group: "walls",
    groupLabel: "Walls",
    explanation: "Standard burnt clay brick walls that absorb heat during the day and release it slowly.",
    changesLabel: "Wall mass class -> Medium (standard home baseline)",
  },
  mat_concrete_heavy: {
    group: "walls",
    groupLabel: "Walls",
    explanation: "Thick concrete walls with high thermal mass that smooth out big day-to-night temperature swings.",
    changesLabel: "Wall mass class -> Heavy",
  },
  mat_eps_wall_insulation: {
    group: "insulation",
    groupLabel: "Insulation",
    explanation: "Foam board layer on exterior walls that slows heat from passing through brick or concrete walls.",
    changesLabel: `Wall insulation thickness -> ${SAMPLER_BOUNDS.wall_insulation_thickness.min} to ${SAMPLER_BOUNDS.wall_insulation_thickness.max} ${SAMPLER_BOUNDS.wall_insulation_thickness.unit} (25 mm steps)`,
  },
  mat_eps_roof_insulation: {
    group: "insulation",
    groupLabel: "Insulation",
    explanation: "Foam board layer on the roof slab that blocks overhead sun heat from warming the ceiling.",
    changesLabel: `Roof insulation thickness -> ${SAMPLER_BOUNDS.roof_insulation_thickness.min} to ${SAMPLER_BOUNDS.roof_insulation_thickness.max} ${SAMPLER_BOUNDS.roof_insulation_thickness.unit} (25 mm steps)`,
  },
  mat_mineral_wool: {
    group: "insulation",
    groupLabel: "Insulation",
    explanation: "Fibrous mineral wool insulation option tested as an alternative roof and wall heat barrier.",
    changesLabel: `Optional insulation material property (thermal conductivity ${MINERAL_WOOL_K} W/mK)`,
  },
  mat_xps_insulation: {
    group: "insulation",
    groupLabel: "Insulation",
    explanation: "High-density extruded foam insulation board with lower heat transfer than standard EPS.",
    changesLabel: `Optional insulation material property (thermal conductivity ${XPS_K} W/mK)`,
  },
  mat_rcc_roof_slab: {
    group: "roof",
    groupLabel: "Roof",
    explanation: "Base reinforced concrete roof slab used across every simulated home design.",
    changesLabel: "Fixed roof structure across all tests",
  },
  mat_cool_roof_coating: {
    group: "roof",
    groupLabel: "Roof",
    explanation: "Bright reflective roof paint that bounces most sunlight away before it heats the roof.",
    changesLabel: `Roof solar absorptance -> ${SAMPLER_BOUNDS.roof_solar_absorptance.min.toFixed(2)} to ${COOL_ROOF_MIDPOINT.toFixed(2)}`,
  },
  mat_standard_roof_finish: {
    group: "roof",
    groupLabel: "Roof",
    explanation: "Regular dark or grey cement waterproofing finish that absorbs more sunlight on the roof.",
    changesLabel: `Roof solar absorptance -> above ${COOL_ROOF_MIDPOINT.toFixed(2)} up to ${SAMPLER_BOUNDS.roof_solar_absorptance.max.toFixed(2)}`,
  },
  mat_clear_glazing_6mm: {
    group: "windows",
    groupLabel: "Windows & Shading",
    explanation: "Single 6 mm clear glass in an aluminium frame; bigger windows add daylight and outdoor heat.",
    changesLabel: `Window-to-wall ratio -> ${SAMPLER_BOUNDS.wwr.min}% to ${SAMPLER_BOUNDS.wwr.max}% of wall area`,
  },
  mat_shading_cantilever: {
    group: "windows",
    groupLabel: "Windows & Shading",
    explanation: "External window shade (chajja) that blocks high summer sun from hitting the glass directly.",
    changesLabel: `Overhang shading depth -> ${SAMPLER_BOUNDS.shading_depth.min.toFixed(2)} to ${SAMPLER_BOUNDS.shading_depth.max.toFixed(2)} m`,
  },
};

const GROUP_FILTERS: Array<{ id: FilterGroup; label: string }> = [
  { id: "all", label: "All options" },
  { id: "walls", label: "Walls" },
  { id: "roof", label: "Roof & coating" },
  { id: "insulation", label: "Insulation" },
  { id: "windows", label: "Windows & shade" },
  { id: "airflow", label: "Airflow & facing" },
];

export default function MaterialsPage() {
  const [group, setGroup] = useState<FilterGroup>("all");

  const items: MaterialCardItem[] = useMemo(() => {
    const materialItems: MaterialCardItem[] = materialsData.materials.map((m) => {
      const info = PLAIN_DETAILS[m.id] ?? {
        group: "walls" as const,
        groupLabel: "Material",
        explanation: "Building envelope material included in the simulation setup.",
        changesLabel: m.design_variable_mapping?.variable || "Envelope parameter",
      };

      const specs: Array<{ label: string; value: string }> = [];
      if ("thickness_m" in m && typeof m.thickness_m === "number") {
        specs.push({ label: "Thickness", value: `${Math.round(m.thickness_m * 1000)} mm` });
      }
      if ("thermal_conductivity_w_mk" in m && typeof m.thermal_conductivity_w_mk === "number") {
        specs.push({ label: "Conductivity", value: `${m.thermal_conductivity_w_mk} W/mK` });
      }
      if ("solar_absorptance" in m && typeof m.solar_absorptance === "number") {
        specs.push({ label: "Solar absorptance", value: `${m.solar_absorptance.toFixed(2)}` });
      }
      if ("u_factor_w_m2k" in m && typeof m.u_factor_w_m2k === "number") {
        specs.push({ label: "U-factor", value: `${m.u_factor_w_m2k} W/m²K` });
      }
      if ("shgc" in m && typeof m.shgc === "number") {
        specs.push({ label: "SHGC", value: `${m.shgc}` });
      }

      return {
        id: m.id,
        title: m.display_name_en,
        group: info.group,
        groupLabel: info.groupLabel,
        explanation: info.explanation,
        changesLabel: info.changesLabel,
        specs,
      };
    });

    const operationalItems: MaterialCardItem[] = [
      {
        id: "param_ventilation_ach",
        title: "Window Opening & Natural Airflow",
        group: "airflow",
        groupLabel: "Airflow & facing",
        explanation: "How much outside air flows through open windows when indoor air exceeds 24°C and outdoor air is cooler.",
        changesLabel: `Ventilation rate -> ${SAMPLER_BOUNDS.ventilation_ach.min.toFixed(1)} to ${SAMPLER_BOUNDS.ventilation_ach.max.toFixed(1)} ACH`,
        specs: [{ label: "Step size", value: `${SAMPLER_BOUNDS.ventilation_ach.step} ACH` }],
      },
      {
        id: "param_orientation_deg",
        title: "Building Direction (Orientation)",
        group: "airflow",
        groupLabel: "Airflow & facing",
        explanation: "Rotates the building and its windows around the compass to avoid harsh east or west sun.",
        changesLabel: `Orientation -> ${SAMPLER_BOUNDS.orientation.min}° to ${SAMPLER_BOUNDS.orientation.max}°`,
        specs: [{ label: "Step size", value: `${SAMPLER_BOUNDS.orientation.step}°` }],
      },
    ];

    return [...materialItems, ...operationalItems];
  }, []);

  const visibleItems = useMemo(
    () => (group === "all" ? items : items.filter((item) => item.group === group)),
    [group, items]
  );

  const getGroupIcon = (g: Exclude<FilterGroup, "all">) => {
    switch (g) {
      case "walls":
        return <BrickWall className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />;
      case "roof":
        return <Sun className="w-4 h-4 text-[var(--warn)]" aria-hidden="true" />;
      case "insulation":
        return <Shield className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />;
      case "windows":
        return <Maximize2 className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />;
      case "airflow":
        return <Wind className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />;
    }
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <header className="space-y-3 border-b border-[var(--line)] pb-5">
        <div className="flex items-center space-x-2 text-xs font-semibold text-[var(--primary)]">
          <Layers className="w-4 h-4" aria-hidden="true" />
          <span>Simulator Options</span>
        </div>
        <h1 className="text-3xl font-semibold text-[var(--ink)] tracking-tight">
          Materials &amp; Design Options
        </h1>
        <p className="text-sm sm:text-base text-[var(--ink-2)] max-w-2xl leading-relaxed">
          These are the exact walls, roof finishes, insulation boards, windows, and airflow settings tested in our energy simulations.
        </p>

        {/* Unfilled Cost Notice */}
        <div
          role="note"
          className="inline-flex items-start sm:items-center gap-2.5 px-4 py-3 rounded-[var(--radius)] border border-[var(--warn)]/40 bg-[var(--surface-2)] text-xs sm:text-sm text-[var(--ink)]"
        >
          <Info className="w-4 h-4 text-[var(--warn)] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
          <span>
            <strong>Cost data not included yet.</strong> Material rates are kept blank until verified local prices are added.
          </span>
        </div>
      </header>

      {/* Category Filter Buttons */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter materials by category">
        {GROUP_FILTERS.map((f) => {
          const active = group === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setGroup(f.id)}
              aria-pressed={active}
              className={`min-h-[44px] px-4 py-2 rounded-[8px] border text-xs sm:text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                active
                  ? "bg-[var(--primary)] border-[var(--primary)] text-[var(--primary-contrast)] shadow-sm"
                  : "bg-[var(--surface)] border-[var(--line)] text-[var(--ink-2)] hover:text-[var(--ink)] hover:border-[var(--primary)]"
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Materials Grid */}
      <section aria-label="Materials list" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {visibleItems.map((item) => (
          <article
            key={item.id}
            className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-5 flex flex-col justify-between gap-4 shadow-sm"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-xs font-semibold text-[var(--ink)]">
                  {getGroupIcon(item.group)}
                  <span>{item.groupLabel}</span>
                </span>
              </div>

              <h2 className="text-base font-semibold text-[var(--ink)] leading-snug">
                {item.title}
              </h2>

              <p className="text-sm text-[var(--ink-2)] leading-relaxed">
                {item.explanation}
              </p>
            </div>

            <div className="space-y-3 pt-3 border-t border-[var(--line)]">
              <div className="text-xs">
                <span className="font-semibold text-[var(--ink)] block mb-0.5">What it changes:</span>
                <span className="text-[var(--primary)] font-medium">{item.changesLabel}</span>
              </div>

              {item.specs.length > 0 && (
                <dl className="flex flex-wrap gap-2">
                  {item.specs.map((s) => (
                    <div
                      key={s.label}
                      className="px-2.5 py-1 rounded-[6px] bg-[var(--surface-2)] border border-[var(--line)] text-[11px]"
                    >
                      <dt className="text-[var(--ink-2)] inline">{s.label}: </dt>
                      <dd className="text-[var(--ink)] font-semibold font-mono inline tabular-nums">{s.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </article>
        ))}
      </section>

      {/* Bottom CTA */}
      <section className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface-2)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-[var(--ink)]">Want to test these options?</h2>
          <p className="text-sm text-[var(--ink-2)]">
            Adjust insulation thickness, roof paint, window size, and shading in the Design Studio.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/evaluate"
            className="min-h-[44px] px-4 py-2.5 rounded-[var(--radius)] bg-[var(--primary)] hover:opacity-90 text-[var(--primary-contrast)] text-sm font-semibold inline-flex items-center gap-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
          >
            <Sliders className="w-4 h-4" aria-hidden="true" />
            <span>Open Design Studio</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
