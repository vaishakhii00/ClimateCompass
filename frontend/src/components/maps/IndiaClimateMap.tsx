"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  MapPin,
  Search,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Clock,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  AlertTriangle
} from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { GlossaryTip } from "@/components/ui/Tooltip";
import { CityCard } from "@/components/cities/CityCard";
import { ErrorEmptyState } from "@/components/common/StateFeedback";
import indiaMapData from "@/data/india_map_soi.json";
import rawCities from "@/data/cities.json";

export interface CityRecord {
  id: string;
  name: string;
  isExistingFlagship: boolean;
  zone: string;
  zone_source?: string;
  latitude: number;
  longitude: number;
  elevation_m: number | null;
  wmo: number | null;
  epw_file: string | null;
  x: number;
  y: number;
  description: string;
  confidence: "High" | "Medium" | "Low" | null;
  confidenceNote?: string;
  spearman: number | null;
  db2_envelope_pct: number | null;
  adaptive_valid_pct: number | null;
  s3_beating_both: number | null;
  hasDetailedData: boolean;
  metrics: {
    baseline_discomfort_pct: number | null;
    best_discomfort_pct: number | null;
    best_adaptive_discomfort_pct: number | null;
    baseline_energy_kwh: number | null;
    best_energy_kwh: number | null;
    discomfort_reduction_pct: number | null;
    energy_reduction_pct: number | null;
    front_size: number | null;
    best_design_id: string | null;
    indoor_median_c?: number | null;
    indoor_max_c?: number | null;
    hours_above_35c?: number | null;
    hours_below_5c?: number | null;
  };
  monthly_outdoor_ta: number[] | null;
  monthly_outdoor_rh: number[] | null;
}

const ALL_CITIES: CityRecord[] = rawCities as CityRecord[];

// Collision-avoidance label anchors for closely spaced cities
// Calibrated to Albers projection of Survey of India boundary (Jodhpur: 26.24N 73.02E, Shimla, New_Delhi, Mumbai, Bengaluru)
const LEFT_ANCHOR_IDS = new Set([
  "Jodhpur",
  "Mumbai",
  "Bengaluru",
  "Bhuntar",
  "Jaisalmer",
  "Bhuj",
  "Surat",
  "Jammu",
  "Srinagar",
  "Lucknow",
  "Prayagraj",
  "Kochi"
]);

interface CityMarkerProps {
  city: CityRecord;
  isSelected: boolean;
  isHovered: boolean;
  showLabel: boolean;
  zoom: number;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}

const CityMarker: React.FC<CityMarkerProps> = ({
  city,
  isSelected,
  isHovered,
  showLabel,
  zoom,
  onSelect,
  onHover
}) => {
  const labelAnchor: "start" | "end" = LEFT_ANCHOR_IDS.has(city.id) ? "end" : "start";
  const labelDx = labelAnchor === "end" ? -12 / Math.sqrt(zoom) : 12 / Math.sqrt(zoom);
  const labelDy = city.id === "Shimla" ? -4 : city.id === "Bhuntar" ? -6 : 4;

  const pinColor = city.isExistingFlagship ? "var(--primary)" : "var(--accent)";
  const invZoom = 1 / Math.sqrt(zoom);
  const baseR = city.isExistingFlagship ? 7 : 5.5;
  const r = isSelected ? 9 * invZoom : baseR * invZoom;

  return (
    <g
      tabIndex={0}
      role="button"
      aria-label={`${city.name}, ${city.zone}`}
      aria-pressed={isSelected}
      className="cursor-pointer transition-opacity duration-150 outline-none group focus-visible:outline-none"
      onClick={() => onSelect(city.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(city.id);
        }
      }}
      onMouseEnter={() => onHover(city.id)}
      onMouseLeave={() => onHover(null)}
    >
      {(isSelected || isHovered) && (
        <circle
          cx={city.x}
          cy={city.y}
          r={15 * invZoom}
          fill={pinColor}
          fillOpacity={0.22}
          className="animate-pulse motion-reduce:animate-none"
        />
      )}

      {/* Larger invisible hit target for easy touch/mouse clicks */}
      <circle
        cx={city.x}
        cy={city.y}
        r={12 * invZoom}
        fill="transparent"
      />

      {/* Keep r={isSelected ? 9 : 7} semantic scale on base zoom */}
      <circle
        cx={city.x}
        cy={city.y}
        r={zoom === 1 && city.isExistingFlagship ? (isSelected ? 9 : 7) : r}
        fill={isSelected ? "var(--surface)" : pinColor}
        stroke={isSelected ? "var(--primary)" : "var(--surface)"}
        strokeWidth={(isSelected ? 3 : 1.5) * invZoom}
        className="transition-all duration-150 group-focus-visible:stroke-[var(--primary)] group-focus-visible:stroke-[3px]"
      />

      {showLabel && (
        <text
          x={city.x + labelDx}
          y={city.y + labelDy}
          textAnchor={labelAnchor}
          fontSize={isSelected ? "14" : "13"}
          fontWeight={isSelected ? "700" : "500"}
          transform={`translate(${city.x}, ${city.y}) scale(${invZoom}) translate(${-city.x}, ${-city.y})`}
          className="cursor-pointer select-none fill-[var(--ink)]"
          style={{
            paintOrder: "stroke",
            stroke: "var(--surface)",
            strokeWidth: "3px",
            strokeLinejoin: "round"
          }}
        >
          {city.name}
        </text>
      )}
    </g>
  );
};

interface IndiaClimateMapProps {
  selectedCity: string;
  onSelectCity: (cityId: string) => void;
  className?: string;
}

const ZONES = ["All", "Hot-dry", "Warm-humid", "Composite", "Temperate", "Cold"];

export const IndiaClimateMap: React.FC<IndiaClimateMapProps> = ({
  selectedCity,
  onSelectCity,
  className = ""
}) => {
  const [hoveredCityId, setHoveredCityId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [zoneFilter, setZoneFilter] = useState("All");
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [showDetails, setShowDetails] = useState(false);
  const [showComingSoonList, setShowComingSoonList] = useState(false);
  const isPanningRef = useRef(false);
  const lastPanPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const filteredCities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ALL_CITIES.filter((c) => {
      const matchZone = zoneFilter === "All" || c.zone.toLowerCase() === zoneFilter.toLowerCase();
      const matchQuery =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.zone.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q);
      return matchZone && matchQuery;
    });
  }, [searchQuery, zoneFilter]);

  const comingSoonCities = useMemo(
    () => ALL_CITIES.filter((c) => !c.hasDetailedData),
    []
  );

  const activeCity = useMemo(() => {
    return ALL_CITIES.find((c) => c.id === selectedCity) || ALL_CITIES[0];
  }, [selectedCity]);

  const hoveredCity = useMemo(() => {
    if (!hoveredCityId) return null;
    return ALL_CITIES.find((c) => c.id === hoveredCityId) || null;
  }, [hoveredCityId]);

  const flagshipCities = useMemo(
    () => ALL_CITIES.filter((c) => c.isExistingFlagship),
    []
  );

  const handleZoomIn = () => setZoom((z) => Math.min(3.5, Number((z + 0.5).toFixed(2))));
  const handleZoomOut = () => {
    setZoom((z) => {
      const next = Math.max(1, Number((z - 0.5).toFixed(2)));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };
  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    if (e.ctrlKey || zoom > 1) {
      e.preventDefault();
      if (e.deltaY < 0) handleZoomIn();
      else handleZoomOut();
    }
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (zoom <= 1) return;
    isPanningRef.current = true;
    lastPanPosRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isPanningRef.current || zoom <= 1) return;
    const dx = (e.clientX - lastPanPosRef.current.x) / zoom;
    const dy = (e.clientY - lastPanPosRef.current.y) / zoom;
    setPan((prev) => ({
      x: Math.max(-180, Math.min(180, prev.x + dx)),
      y: Math.max(-180, Math.min(180, prev.y + dy))
    }));
    lastPanPosRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = () => {
    isPanningRef.current = false;
  };

  // Compute dynamic SVG viewBox for zoom & pan
  const vw = 600 / zoom;
  const vh = 680 / zoom;
  const vx = 300 - vw / 2 - pan.x;
  const vy = 340 - vh / 2 - pan.y;
  const dynamicViewBox = `${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`;

  return (
    <div
      className={`relative flex flex-col space-y-4 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-6 shadow-sm ${className}`}
    >
      {/* Top Controls: Search Box + Jump Dropdown + Zone Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[var(--line)]">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1">
          {/* Search Input */}
          <div className="relative flex-1 max-w-xs">
            <Search className="w-4 h-4 text-[var(--ink-2)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                const val = e.target.value;
                setSearchQuery(val);
                const exact = ALL_CITIES.find(
                  (c) => c.name.toLowerCase() === val.trim().toLowerCase()
                );
                if (exact) onSelectCity(exact.id);
              }}
              placeholder="Search any of 30 cities..."
              aria-label="Search any of 30 Indian cities"
              className="w-full pl-9 pr-3 py-2 text-xs rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-[var(--ink)] placeholder:text-[var(--ink-2)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
            />
          </div>

          {/* Dropdown to jump directly to any city */}
          <select
            value={selectedCity}
            onChange={(e) => onSelectCity(e.target.value)}
            aria-label="Jump to city"
            className="px-3 py-2 text-xs font-medium rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] cursor-pointer"
          >
            {ALL_CITIES.slice()
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.zone}{c.zone_source === "ASSUMED" ? " - assumed" : ""}){c.isExistingFlagship ? " ★" : ""}
                </option>
              ))}
          </select>
        </div>

        {/* Zone Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {ZONES.map((z) => {
            const active = zoneFilter === z;
            return (
              <button
                key={z}
                type="button"
                onClick={() => setZoneFilter(z)}
                className={`px-2.5 py-1 rounded-[6px] text-xs font-medium transition border ${
                  active
                    ? "bg-[var(--primary)] text-[var(--primary-contrast)] border-[var(--primary)]"
                    : "bg-[var(--surface-2)] text-[var(--ink-2)] border-[var(--line)] hover:text-[var(--ink)]"
                }`}
              >
                {z === "All" ? `All (${ALL_CITIES.length})` : z}
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Station Chip Row + City Selection Cards Grid */}
      <div className="space-y-3 pb-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[var(--ink-2)] mr-1 flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-[var(--primary)]" aria-hidden="true" />
            <span>Select Station:</span>
          </span>
          {flagshipCities.map((city) => {
            const isSelected = selectedCity === city.id;
            return (
              <button
                key={city.id}
                type="button"
                onClick={() => onSelectCity(city.id)}
                className={`px-3 py-1 rounded-[6px] text-xs font-semibold transition-all duration-150 border flex items-center space-x-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 ${
                  isSelected
                    ? "bg-[var(--primary)] text-[var(--primary-contrast)] border-[var(--primary)] shadow-sm"
                    : "bg-[var(--surface-2)] text-[var(--ink)] border-[var(--line)] hover:border-[var(--primary)] hover:bg-[var(--surface)]"
                }`}
                aria-pressed={isSelected}
              >
                <span>{city.name}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setShowComingSoonList((v) => !v)}
            aria-expanded={showComingSoonList}
            className="px-3 py-1 rounded-[6px] text-xs font-medium border border-[var(--line)] bg-[var(--surface)] text-[var(--primary)] hover:border-[var(--primary)] inline-flex items-center gap-1 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
          >
            <span>{showComingSoonList ? "Show fewer cards" : `All ${filteredCities.length} city cards`}</span>
            {showComingSoonList ? <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" /> : <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />}
          </button>
        </div>

        {/* Empty filter state with Retry / Reset */}
        {filteredCities.length === 0 ? (
          <ErrorEmptyState
            title="No cities matched your filter"
            message={`No cities matched "${searchQuery}" in ${zoneFilter === "All" ? "all climate zones" : zoneFilter}.`}
            retryLabel="Reset filters"
            onRetry={() => {
              setSearchQuery("");
              setZoneFilter("All");
            }}
          />
        ) : (
          <div
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5"
            aria-label="City selection cards"
          >
            {(showComingSoonList
              ? filteredCities.slice().sort((a, b) => a.name.localeCompare(b.name))
              : flagshipCities
            ).map((c) => (
              <CityCard
                key={`card-${c.id}`}
                compact
                city={{
                  id: c.id,
                  name: c.name,
                  zone: c.zone,
                  zone_source: c.zone_source,
                  elevation_m: c.elevation_m ?? 0,
                  confidence: c.confidence === "Medium" ? "Medium" : "Low",
                }}
                isSelected={selectedCity === c.id}
                onSelect={onSelectCity}
              />
            ))}
          </div>
        )}
      </div>

      {/* Main Content: Map + Side Inspector Card */}
      <div className="flex flex-col lg:flex-row items-stretch gap-6 min-h-[420px]">
        {/* SVG Map of India */}
        <div className="relative flex-1 min-h-[420px] w-full flex flex-col items-center justify-between bg-[var(--surface-2)]/40 rounded-[var(--radius)] border border-[var(--line)] p-4 overflow-hidden">
          {/* Map Zoom & Pan Controls */}
          <div className="w-full flex items-center justify-between gap-2 pb-2 z-10">
            <div className="flex items-center gap-3 text-[11px] text-[var(--ink-2)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[var(--primary)] inline-block" />
                <span>Full data (5)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent)] inline-block" />
                <span>Basic city data (25)</span>
              </span>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={zoom <= 1}
                aria-label="Zoom out map"
                className="p-1.5 rounded-[6px] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)] disabled:opacity-40 hover:bg-[var(--surface-2)] transition"
                title="Zoom out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-medium text-[var(--ink-2)] px-1.5 tabular-nums">
                {zoom.toFixed(1)}×
              </span>
              <button
                type="button"
                onClick={handleZoomIn}
                disabled={zoom >= 3.5}
                aria-label="Zoom in map"
                className="p-1.5 rounded-[6px] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)] disabled:opacity-40 hover:bg-[var(--surface-2)] transition"
                title="Zoom in to spread close pins"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              {zoom > 1 && (
                <button
                  type="button"
                  onClick={handleResetView}
                  aria-label="Reset map zoom"
                  className="p-1.5 rounded-[6px] bg-[var(--surface)] border border-[var(--line)] text-[var(--ink)] hover:bg-[var(--surface-2)] transition"
                  title="Reset zoom"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <svg
            viewBox={dynamicViewBox}
            onWheel={handleWheel}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className={`w-full h-full max-h-[520px] select-none ${
              zoom > 1 ? "cursor-grab active:cursor-grabbing" : ""
            }`}
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-label={`Map of India showing ${filteredCities.length} climate stations`}
          >
            {/* Survey of India Official External Boundary Outline */}
            <path
              d={indiaMapData.path}
              className="fill-[var(--surface)] stroke-[var(--line)] transition-colors"
              strokeWidth={1.5 / Math.sqrt(zoom)}
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {/* Generic City Marker Loop over cities.json (stable DOM order) */}
            {filteredCities.map((city) => {
              const isSelected = selectedCity === city.id;
              const isHovered = hoveredCityId === city.id;
              // Prevent overlapping labels at 1x zoom: show flagship labels at 1x, all when zoomed >= 1.6x or filtered
              const showLabel =
                !isSelected &&
                !isHovered &&
                (city.isExistingFlagship || zoom >= 1.6 || filteredCities.length <= 10);

              return (
                <CityMarker
                  key={city.id}
                  city={city}
                  isSelected={isSelected}
                  isHovered={isHovered}
                  showLabel={showLabel}
                  zoom={zoom}
                  onSelect={(id) => {
                    onSelectCity(id);
                    setHoveredCityId(null);
                  }}
                  onHover={(id) => setHoveredCityId(id)}
                />
              );
            })}

            {/* Top non-interactive label layer for selected and hovered cities so labels stay on top without DOM reordering */}
            {filteredCities
              .filter((c) => c.id === selectedCity || c.id === hoveredCityId)
              .map((city) => {
                const isSelected = city.id === selectedCity;
                const invZoom = 1 / Math.sqrt(zoom);
                const labelAnchor: "start" | "end" = LEFT_ANCHOR_IDS.has(city.id) ? "end" : "start";
                const labelDx = labelAnchor === "end" ? -12 * invZoom : 12 * invZoom;
                const labelDy = city.id === "Shimla" ? -4 : city.id === "Bhuntar" ? -6 : 4;
                return (
                  <text
                    key={`top-label-${city.id}`}
                    x={city.x + labelDx}
                    y={city.y + labelDy}
                    textAnchor={labelAnchor}
                    fontSize={isSelected ? "14" : "13"}
                    fontWeight="700"
                    transform={`translate(${city.x}, ${city.y}) scale(${invZoom}) translate(${-city.x}, ${-city.y})`}
                    className="pointer-events-none select-none fill-[var(--ink)]"
                    style={{
                      paintOrder: "stroke",
                      stroke: "var(--surface)",
                      strokeWidth: "3.5px",
                      strokeLinejoin: "round"
                    }}
                  >
                    {city.name}
                  </text>
                );
              })}
          </svg>

          {/* Hover Tooltip Bar + Boundary Source */}
          <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 text-[11px] text-[var(--ink-2)]">
            <div>
              {hoveredCity ? (
                <span className="text-[var(--ink)] font-medium">
                  Hovering: <strong>{hoveredCity.name}</strong> · {hoveredCity.zone}
                  {hoveredCity.zone_source === "ASSUMED" ? " (assumed)" : ""} ·{" "}
                  {hoveredCity.confidence || "Low"} confidence ·{" "}
                  {hoveredCity.hasDetailedData ? "Full survey + simulation data" : "Weather simulation only"}
                </span>
              ) : (
                <span>Tip: Click any dot or name to inspect that city. Zoom in to separate nearby pins.</span>
              )}
            </div>
            <span className="select-none shrink-0">
              Boundary: Survey of India (ODbL via Datameet)
            </span>
          </div>
        </div>

        {/* Selected City Side Panel / Card */}
        <div className="w-full lg:w-[340px] shrink-0 flex flex-col justify-between space-y-4 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface-2)] p-5">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="inline-flex items-center">
                {activeCity.confidence === "High" ? (
                  <Badge variant="good" icon={<ShieldCheck className="w-3.5 h-3.5" />}>
                    High confidence
                  </Badge>
                ) : activeCity.confidence === "Medium" ? (
                  <Badge variant="primary" icon={<ShieldCheck className="w-3.5 h-3.5" />}>
                    Medium confidence
                  </Badge>
                ) : (
                  <Badge variant="warn" icon={<AlertTriangle className="w-3.5 h-3.5" />}>
                    Low confidence
                  </Badge>
                )}
                <GlossaryTip termKey="confidence" label="Confidence tier" side="bottom" />
              </div>

              {activeCity.hasDetailedData ? (
                <Badge variant="good" icon={<CheckCircle2 className="w-3.5 h-3.5" />}>
                  Full data ready
                </Badge>
              ) : (
                <Badge variant="neutral" icon={<Clock className="w-3.5 h-3.5" />}>
                  Partial data
                </Badge>
              )}
            </div>

            <div>
              <h3 className="text-xl font-bold text-[var(--ink)] flex items-baseline space-x-2">
                <span>{activeCity.name}</span>
                {activeCity.elevation_m !== null && (
                  <span className="text-xs font-normal text-[var(--ink-2)]">
                    ({Math.round(activeCity.elevation_m)} m)
                  </span>
                )}
              </h3>
              <p className="text-xs font-semibold text-[var(--primary)] mt-0.5 flex items-center">
                <span>
                  {activeCity.zone}
                  {activeCity.zone_source === "ASSUMED" ? " (assumed)" : ""} climate
                </span>
                <GlossaryTip termKey="humidity" label="Climate & humidity" side="bottom" />
              </p>
            </div>

            <p className="text-xs text-[var(--ink-2)] leading-relaxed">
              {activeCity.description}
            </p>

            {activeCity.confidenceNote && (
              <p className="text-[11px] text-[var(--ink-2)] bg-[var(--surface)] border border-[var(--line)] rounded-[8px] px-3 py-2 leading-snug">
                <strong className="text-[var(--ink)]">{activeCity.confidence || "Low"} confidence:</strong>{" "}
                {activeCity.confidenceNote}
              </p>
            )}

            {/* Primary Plain-Language Stats */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-[8px] bg-[var(--surface)] border border-[var(--line)]">
                <div className="text-[11px] text-[var(--ink-2)] flex items-center">
                  <span>Code baseline (R3) uncomfortable</span>
                  <GlossaryTip termKey="discomfortHours" label="Discomfort hours" side="top" />
                </div>
                <div className="text-lg font-bold text-[var(--ink)] tabular-nums mt-0.5">
                  {activeCity.metrics.baseline_discomfort_pct !== null
                    ? `${activeCity.metrics.baseline_discomfort_pct.toFixed(0)}%`
                    : "Data not available"}
                </div>
              </div>
              <div className="p-3 rounded-[8px] bg-[var(--surface)] border border-[var(--line)]">
                <div className="text-[11px] text-[var(--ink-2)] flex items-center">
                  <span>Best passive comfort</span>
                  <GlossaryTip termKey="thermalComfort" label="Thermal comfort" side="top" />
                </div>
                <div className="text-lg font-bold text-[var(--good)] tabular-nums mt-0.5">
                  {activeCity.metrics.best_discomfort_pct !== null
                    ? `${activeCity.metrics.best_discomfort_pct.toFixed(0)}%`
                    : "Data not available"}
                </div>
              </div>
              <div className="p-3 rounded-[8px] bg-[var(--surface)] border border-[var(--line)]">
                <div className="text-[11px] text-[var(--ink-2)]">Comfort vs code baseline (R3)</div>
                <div className="text-sm font-bold text-[var(--primary)] tabular-nums mt-0.5">
                  {activeCity.metrics.discomfort_reduction_pct !== null
                    ? `${activeCity.metrics.discomfort_reduction_pct.toFixed(0)}% better`
                    : "Data not available"}
                </div>
              </div>
              <div className="p-3 rounded-[8px] bg-[var(--surface)] border border-[var(--line)]">
                <div className="text-[11px] text-[var(--ink-2)]">Energy vs code baseline (R3)</div>
                <div className="text-sm font-bold text-[var(--primary)] tabular-nums mt-0.5">
                  {activeCity.metrics.energy_reduction_pct !== null
                    ? `${activeCity.metrics.energy_reduction_pct.toFixed(0)}% less`
                    : "Data not available"}
                </div>
              </div>
            </div>

            {/* Missing local survey notice */}
            {!activeCity.hasDetailedData && (
              <div className="p-3 rounded-[8px] bg-[var(--surface)] border border-[var(--warn)]/40 text-xs text-[var(--ink-2)] leading-relaxed">
                <strong className="text-[var(--ink)] block mb-0.5">Local survey: Data not available</strong>
                Detailed occupant survey votes and monthly weather charts are only available for our 5 main cities (Jodhpur, Mumbai, New Delhi, Bengaluru, and Shimla). For {activeCity.name}, simulated building metrics are shown above.
              </div>
            )}

            {/* Collapsible "See more" Technical Info */}
            <div>
              <button
                type="button"
                onClick={() => setShowDetails((v) => !v)}
                className="text-xs font-semibold text-[var(--primary)] hover:underline inline-flex items-center gap-1"
              >
                <span>{showDetails ? "See less" : "See more details"}</span>
                {showDetails ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              {showDetails && (
                <div className="mt-2.5 p-3 rounded-[8px] bg-[var(--surface)] border border-[var(--line)] space-y-1.5 text-[11px] text-[var(--ink-2)] tabular-nums">
                  <div className="flex justify-between">
                    <span>Location:</span>
                    <span className="font-mono text-[var(--ink)]">
                      {activeCity.latitude.toFixed(2)}°N, {activeCity.longitude.toFixed(2)}°E
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Baseline energy:</span>
                    <span className="text-[var(--ink)]">
                      {activeCity.metrics.baseline_energy_kwh !== null
                        ? `${activeCity.metrics.baseline_energy_kwh.toFixed(1)} kWh/m²/yr`
                        : "Data not available"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Best passive energy:</span>
                    <span className="text-[var(--ink)]">
                      {activeCity.metrics.best_energy_kwh !== null
                        ? `${activeCity.metrics.best_energy_kwh.toFixed(1)} kWh/m²/yr`
                        : "Data not available"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Local survey votes:</span>
                    <span className="text-[var(--ink)]">
                      {activeCity.db2_envelope_pct !== null
                        ? `${activeCity.db2_envelope_pct.toFixed(1)}% matched`
                        : "Data not available"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Confidence rating:</span>
                    <span className="text-[var(--ink)] font-semibold">
                      {activeCity.confidence || "Low"}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Actions & Missing Survey Cities List */}
          <div className="space-y-2.5 pt-2 border-t border-[var(--line)]">
            <Link
              href={`/recommender?city=${encodeURIComponent(activeCity.id)}`}
              className="w-full py-2.5 px-4 rounded-[8px] bg-[var(--primary)] hover:opacity-90 text-[var(--primary-contrast)] text-xs font-semibold flex items-center justify-center gap-2 transition"
            >
              <span>Take survey for this city</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>

            <div className="text-[11px] text-[var(--ink-2)] leading-snug">
              Local survey data not available for {comingSoonCities.length} cities:{" "}
              <span className="text-[var(--ink)]">{comingSoonCities.slice(0, 6).map((c) => c.name).join(", ")}</span>{" "}
              and {comingSoonCities.length - 6} more.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default IndiaClimateMap;
