"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { IndiaClimateMap, CityRecord } from "@/components/maps/IndiaClimateMap";
import rawCities from "@/data/cities.json";
import { LoadingCardState } from "@/components/common/StateFeedback";
import { MapPin, ChevronDown, ChevronUp, Search, ArrowRight, Layers, Box, ClipboardList } from "lucide-react";

const ALL_CITIES: CityRecord[] = rawCities as CityRecord[];

function CityExplorerContent() {
  const searchParams = useSearchParams();
  const initialCity = searchParams?.get("city") || "Jodhpur";
  const [selectedCity, setSelectedCity] = useState<string>(
    ALL_CITIES.some((c) => c.id === initialCity) ? initialCity : "Jodhpur"
  );
  const [showAllTable, setShowAllTable] = useState(false);
  const [tableSearch, setTableSearch] = useState("");

  useEffect(() => {
    const c = searchParams?.get("city");
    if (c && ALL_CITIES.some((item) => item.id === c)) {
      setSelectedCity(c);
    }
  }, [searchParams]);

  const filteredRows = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return ALL_CITIES.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.zone.toLowerCase().includes(q)
    );
  }, [tableSearch]);

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="border-b border-[var(--line)] pb-4 space-y-1.5">
        <h1 className="text-3xl font-semibold text-[var(--ink)] tracking-tight flex items-center gap-2.5">
          <MapPin className="w-7 h-7 text-[var(--primary)]" />
          <span>India Climate Map (30 Cities)</span>
        </h1>
        <p className="text-sm text-[var(--ink-2)] max-w-2xl">
          Click any city dot or use the search box to check how comfortable a passive home can be across 30 Indian weather stations.
        </p>
      </div>

      {/* Interactive 30-City Map */}
      <h2 className="sr-only">Interactive 30-city India climate map</h2>
      <IndiaClimateMap
        selectedCity={selectedCity}
        onSelectCity={(cityId) => setSelectedCity(cityId)}
      />

      {/* Collapsible Full 30-City Table ("See more") */}
      <section className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[var(--ink)]">
              Compare all 30 cities side by side
            </h2>
            <p className="text-xs text-[var(--ink-2)]">
              Click any row to highlight that city on the map above.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAllTable((v) => !v)}
            className="px-4 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs font-semibold text-[var(--ink)] hover:border-[var(--primary)] inline-flex items-center gap-1.5 self-start sm:self-auto transition"
          >
            <span>{showAllTable ? "Hide full table" : "See more (all 30 cities)"}</span>
            {showAllTable ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>

        {showAllTable && (
          <div className="space-y-3 pt-2 border-t border-[var(--line)]">
            <div className="relative max-w-xs">
              <Search className="w-4 h-4 text-[var(--ink-2)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                placeholder="Filter table by city or climate..."
                className="w-full pl-9 pr-3 py-1.5 text-xs rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
              />
            </div>

            <div className="overflow-x-auto rounded-[8px] border border-[var(--line)]">
              <table className="w-full text-xs text-left">
                <thead className="bg-[var(--surface-2)] text-[var(--ink-2)] border-b border-[var(--line)]">
                  <tr>
                    <th className="py-2.5 px-3">City</th>
                    <th className="py-2.5 px-3">Climate Zone</th>
                    <th className="py-2.5 px-3">Confidence</th>
                    <th className="py-2.5 px-3 text-right">Code Baseline (R3)</th>
                    <th className="py-2.5 px-3 text-right">Best Passive</th>
                    <th className="py-2.5 px-3 text-right">Energy Saved (vs R3)</th>
                    <th className="py-2.5 px-3">Survey Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {filteredRows.map((c) => {
                    const isSelected = c.id === selectedCity;
                    const conf = c.confidence || "Low";
                    return (
                      <tr
                        key={c.id}
                        onClick={() => {
                          setSelectedCity(c.id);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        className={`cursor-pointer transition ${
                          isSelected
                            ? "bg-[var(--primary)]/10 font-semibold"
                            : "hover:bg-[var(--surface-2)]"
                        }`}
                      >
                        <td className="py-2.5 px-3 text-[var(--ink)]">{c.name}</td>
                        <td className="py-2.5 px-3 text-[var(--primary)]">
                          {c.zone}
                          {c.zone_source === "ASSUMED" ? " (assumed)" : ""}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-[5px] text-[11px] font-semibold ${
                              conf === "Medium"
                                ? "bg-[var(--primary)]/15 text-[var(--primary)]"
                                : "bg-[var(--warn)]/15 text-[var(--warn)]"
                            }`}
                          >
                            {conf}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums">
                          {c.metrics.baseline_discomfort_pct !== null
                            ? `${c.metrics.baseline_discomfort_pct.toFixed(0)}%`
                            : "Data not available"}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-[var(--good)]">
                          {c.metrics.best_discomfort_pct !== null
                            ? `${c.metrics.best_discomfort_pct.toFixed(0)}%`
                            : "Data not available"}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-[var(--primary)]">
                          {c.metrics.energy_reduction_pct !== null
                            ? `${c.metrics.energy_reduction_pct.toFixed(0)}%`
                            : "Data not available"}
                        </td>
                        <td className="py-2.5 px-3 text-[var(--ink-2)]">
                          {c.hasDetailedData ? "Full data ready" : "Data not available"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Quick Links to Related Tools */}
      <section className="flex flex-wrap items-center gap-3">
        <Link
          href={`/recommender?city=${encodeURIComponent(selectedCity)}`}
          className="px-4 py-2.5 rounded-[8px] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold inline-flex items-center gap-2 hover:opacity-90 transition"
        >
          <ClipboardList className="w-4 h-4" />
          <span>Take Comfort Survey</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
        <Link
          href="/evaluate"
          className="px-4 py-2.5 rounded-[8px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] text-xs font-semibold inline-flex items-center gap-2 hover:border-[var(--primary)] transition"
        >
          <Box className="w-4 h-4 text-[var(--primary)]" />
          <span>Open 3D Model</span>
        </Link>
        <Link
          href="/pareto"
          className="px-4 py-2.5 rounded-[8px] border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] text-xs font-semibold inline-flex items-center gap-2 hover:border-[var(--primary)] transition"
        >
          <Layers className="w-4 h-4 text-[var(--primary)]" />
          <span>Compare Trade-offs</span>
        </Link>
      </section>
    </div>
  );
}

export default function CityExplorerPage() {
  return (
    <Suspense
      fallback={
        <div className="py-10">
          <LoadingCardState message="Loading climate data..." subtext="Preparing the 30-city India map and city metrics." />
        </div>
      }
    >
      <CityExplorerContent />
    </Suspense>
  );
}
