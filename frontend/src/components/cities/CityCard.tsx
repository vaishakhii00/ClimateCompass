"use client";

import React from "react";
import { Check, Mountain } from "lucide-react";

export interface CityCardData {
  id: string;
  name: string;
  zone: string;
  zone_source?: string;
  elevation_m?: number;
  confidence?: "Low" | "Medium";
}

interface CityCardProps {
  city: CityCardData;
  isSelected: boolean;
  onSelect: (cityId: string) => void;
  compact?: boolean;
}

function getZoneVisual(zone: string): {
  bgStyle: string;
  accentColor: string;
  svg: React.ReactNode;
} {
  switch (zone) {
    case "Hot-dry":
      return {
        bgStyle: "from-amber-500/20 via-orange-400/10 to-yellow-500/15",
        accentColor: "#B45309",
        svg: (
          <svg viewBox="0 0 64 40" className="w-12 h-8 shrink-0" aria-hidden="true">
            <circle cx="46" cy="12" r="7" fill="#D97706" opacity="0.85" />
            <path d="M2 34 Q18 22 34 30 T62 28 L62 40 L2 40 Z" fill="#F59E0B" opacity="0.35" />
            <path d="M0 36 Q22 28 40 34 T64 33 L64 40 L0 40 Z" fill="#B45309" opacity="0.28" />
          </svg>
        ),
      };
    case "Warm-humid":
      return {
        bgStyle: "from-teal-500/20 via-cyan-400/10 to-emerald-500/15",
        accentColor: "#0F766E",
        svg: (
          <svg viewBox="0 0 64 40" className="w-12 h-8 shrink-0" aria-hidden="true">
            <circle cx="16" cy="12" r="5.5" fill="#0D9488" opacity="0.7" />
            <path d="M4 26 Q16 20 28 26 T52 26 T64 26" fill="none" stroke="#0F766E" strokeWidth="2.5" strokeLinecap="round" opacity="0.75" />
            <path d="M2 33 Q14 27 26 33 T50 33 T64 33" fill="none" stroke="#14B8A6" strokeWidth="2.5" strokeLinecap="round" opacity="0.5" />
          </svg>
        ),
      };
    case "Composite":
      return {
        bgStyle: "from-sky-500/15 via-amber-400/15 to-teal-500/15",
        accentColor: "#0369A1",
        svg: (
          <svg viewBox="0 0 64 40" className="w-12 h-8 shrink-0" aria-hidden="true">
            <circle cx="18" cy="13" r="6" fill="#D97706" opacity="0.7" />
            <path d="M26 19 C32 14, 42 14, 48 19 C54 19, 58 23, 56 27 L24 27 C20 27, 20 21, 26 19 Z" fill="#0284C7" opacity="0.4" />
            <path d="M8 33 L56 33" stroke="#0369A1" strokeWidth="2" strokeLinecap="round" opacity="0.45" />
          </svg>
        ),
      };
    case "Temperate":
      return {
        bgStyle: "from-emerald-500/20 via-green-400/10 to-lime-500/15",
        accentColor: "#047857",
        svg: (
          <svg viewBox="0 0 64 40" className="w-12 h-8 shrink-0" aria-hidden="true">
            <circle cx="48" cy="11" r="5" fill="#10B981" opacity="0.7" />
            <path d="M2 36 Q18 18 34 32 T62 28 L62 40 L2 40 Z" fill="#059669" opacity="0.32" />
            <circle cx="20" cy="24" r="6" fill="#047857" opacity="0.55" />
            <rect x="19" y="29" width="2" height="7" fill="#065F46" opacity="0.7" />
          </svg>
        ),
      };
    case "Cold":
    default:
      return {
        bgStyle: "from-slate-400/20 via-sky-400/15 to-indigo-400/15",
        accentColor: "#334155",
        svg: (
          <svg viewBox="0 0 64 40" className="w-12 h-8 shrink-0" aria-hidden="true">
            <polygon points="8,36 24,11 40,36" fill="#64748B" opacity="0.4" />
            <polygon points="26,36 44,8 60,36" fill="#475569" opacity="0.5" />
            <polygon points="44,8 38,18 44,16 50,18" fill="#F8FAFC" opacity="0.9" />
          </svg>
        ),
      };
  }
}

export const CityCard: React.FC<CityCardProps> = ({
  city,
  isSelected,
  onSelect,
  compact = false,
}) => {
  const visual = getZoneVisual(city.zone);

  return (
    <button
      type="button"
      onClick={() => onSelect(city.id)}
      aria-pressed={isSelected}
      className={`group text-left rounded-[10px] border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-1 overflow-hidden min-h-[44px] w-full ${
        isSelected
          ? "border-[var(--primary)] bg-[var(--primary)]/10 ring-1 ring-[var(--primary)] shadow-sm"
          : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--primary)] hover:bg-[var(--surface-2)]/60"
      }`}
    >
      {/* Inline SVG Climate Zone Strip */}
      <div
        className={`bg-gradient-to-r ${visual.bgStyle} px-3 ${compact ? "py-2" : "py-2.5"} flex items-center justify-between border-b border-[var(--line)]/60`}
      >
        {visual.svg}
        <span
          className={`w-6 h-6 rounded-full flex items-center justify-center border transition shrink-0 ${
            isSelected
              ? "bg-[var(--primary)] border-[var(--primary)] text-[var(--primary-contrast)]"
              : "bg-[var(--surface)]/80 border-[var(--line)] text-transparent"
          }`}
          aria-hidden="true"
        >
          <Check className="w-3.5 h-3.5" />
        </span>
      </div>

      {/* Text Metadata */}
      <div className={`${compact ? "p-2.5" : "p-3"} space-y-1`}>
        <div className="font-semibold text-sm text-[var(--ink)] truncate">{city.name}</div>
        <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-2)]">
          <span className="font-medium text-[var(--primary)] truncate">
            {city.zone}
            {city.zone_source === "ASSUMED" ? " (assumed)" : ""}
          </span>
          <span className="inline-flex items-center gap-0.5 tabular-nums shrink-0">
            <Mountain className="w-3 h-3" aria-hidden="true" />
            {city.elevation_m ?? 0} m
          </span>
        </div>
      </div>
    </button>
  );
};

export default CityCard;
