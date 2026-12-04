"use client";

import React, { useState } from "react";
import Link from "next/link";
import { getProjectMetadata } from "@/lib/data";
import { IndiaClimateMap } from "@/components/maps/IndiaClimateMap";
import { CriteriaScorecard } from "@/components/common/CriteriaScorecard";
import { AnimatedCounter } from "@/components/common/AnimatedCounter";
import { InfoTip } from "@/components/ui/Tooltip";
import { getSiteStats } from "@/lib/stats";
import {
  Compass,
  ArrowRight,
  ClipboardList,
  Box,
  MapPin,
  ChevronDown,
  ChevronUp
} from "lucide-react";

export default function HomePage() {
  const meta = getProjectMetadata();
  const stats = getSiteStats();
  const [selectedCity, setSelectedCity] = useState<string>("Jodhpur");
  const [showResearch, setShowResearch] = useState<boolean>(false);

  const howItWorksSteps = [
    {
      step: "1",
      title: "Pick your city",
      text: `Choose from ${stats.totalCities} Indian cities to load local temperature and humidity data.`,
    },
    {
      step: "2",
      title: "Answer 15 questions",
      text: "Share your comfort needs, or test materials directly in Design Studio.",
    },
    {
      step: "3",
      title: "Compare real results",
      text: "See estimated comfort hours and energy savings before you build.",
    },
  ];

  return (
    <div className="space-y-12 pb-12">
      {/* Hero Section */}
      <section className="relative pt-6 sm:pt-8 pb-2 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-5">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[var(--primary)] text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-[var(--primary)]" />
            <span>ClimateCompass — Navigate your design choices, city by city</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-semibold text-[var(--ink)] tracking-tight leading-[1.15]">
            Design a cooler, more comfortable home for your city.
          </h1>

          <p className="text-base sm:text-lg text-[var(--ink-2)] leading-relaxed mx-auto">
            Test passive roofs, walls, shade, and windows with Indian city climate data before you build.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/recommender"
              className="min-h-[44px] px-6 py-3 rounded-[var(--radius)] bg-[var(--primary)] hover:opacity-90 text-[var(--primary-contrast)] font-semibold text-sm transition shadow-sm inline-flex items-center space-x-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2"
            >
              <ClipboardList className="w-4 h-4" aria-hidden="true" />
              <span>Start survey</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              href="/cities"
              className="min-h-[44px] px-6 py-3 rounded-[var(--radius)] bg-[var(--surface)] hover:bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)] font-semibold text-sm transition inline-flex items-center space-x-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2"
            >
              <MapPin className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
              <span>Explore the map</span>
            </Link>
          </div>

          <p className="text-xs text-[var(--ink-2)] pt-1 max-w-2xl mx-auto">
            Honest note: Confidence is Low for {stats.lowConfidenceCount} of {stats.totalCities} cities and Medium for {stats.mediumConfidenceCount}. All results are computer estimates from Indian weather files — not site measurements.
            <InfoTip
              label="How city confidence tiers were counted"
              side="bottom"
              content={
                <span>
                  Counted from <code>cities.json</code> (Decision D-017: Medium requires Spearman r<sub>s</sub> ≥ {stats.spearmanThresholdD017} and adaptive validity ≥ 80%).
                </span>
              }
            />
          </p>
        </div>

        {/* 3 Result Highlights computed from real JSON artifacts */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4" aria-label="Key project results">
          <div className="p-5 sm:p-6 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] shadow-sm">
            <div className="flex items-center text-xs font-medium text-[var(--ink-2)]">
              <span>Indian cities simulated</span>
              <InfoTip
                label="How we counted cities"
                side="top"
                content={
                  <span>
                    <strong>How we counted:</strong> {stats.totalCities} cities read from <code>cities.json</code>; DB II occupant comfort votes exist for {stats.surveyCitiesWithVotesCount} flagship cities ({stats.surveyCitiesWithoutVotes.join(", ")} has none) per <code>city_comfort_norms.json</code>.
                  </span>
                }
              />
            </div>
            <div className="mt-1.5 text-3xl font-bold text-[var(--ink)] tabular-nums">
              <AnimatedCounter value={stats.totalCities} />
            </div>
            <p className="mt-1.5 text-xs text-[var(--ink-2)]">
              {stats.totalCities} cities simulated. Comfort-survey data for {stats.surveyCitiesWithVotesCount} ({stats.surveyCitiesWithoutVotes.join(", ")} has none).
            </p>
          </div>

          <div className="p-5 sm:p-6 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] shadow-sm">
            <div className="flex items-center text-xs font-medium text-[var(--ink-2)]">
              <span>Home computer tests</span>
              <InfoTip
                label="How we counted EnergyPlus runs"
                side="top"
                content={
                  <span>
                    <strong>How we counted:</strong> {stats.totalSimulations.toLocaleString("en-US")} target runs ({stats.completedSimulations.toLocaleString("en-US")} completed) from <code>project_meta.json</code> (logged in <code>phase3_batch_execution_log.txt</code>).
                  </span>
                }
              />
            </div>
            <div className="mt-1.5 text-3xl font-bold text-[var(--ink)] tabular-nums">
              <AnimatedCounter value={stats.totalSimulations} />
            </div>
            <p className="mt-1.5 text-xs text-[var(--ink-2)]">
              EnergyPlus simulations run ({stats.completedSimulations.toLocaleString("en-US")} completed)
            </p>
          </div>

          <div className="p-5 sm:p-6 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] shadow-sm">
            <div className="flex items-center text-xs font-medium text-[var(--ink-2)]">
              <span>Verified winning designs</span>
              <InfoTip
                label="How we counted winning designs"
                side="top"
                content={
                  <span>
                    <strong>How we counted:</strong> {stats.verifiedBeatingBoth} of {stats.verifiedDesignsTotal} re-simulated designs beating both R1 &amp; R2 baselines on comfort and energy, read from <code>s3_evaluation.json</code> and <code>pareto_*_shelter_v1.json</code>.
                  </span>
                }
              />
            </div>
            <div className="mt-1.5 text-3xl font-bold text-[var(--primary)] tabular-nums">
              <AnimatedCounter value={stats.verifiedBeatingBoth} suffix={` / ${stats.verifiedDesignsTotal}`} />
            </div>
            <p className="mt-1.5 text-xs text-[var(--ink-2)]">
              {stats.verifiedBeatingBoth} of {stats.verifiedDesignsTotal} designs re-checked in EnergyPlus beat BOTH reference homes (lightweight and standard brick) on comfort and energy
            </p>
          </div>
        </div>
      </section>

      {/* 3 Short How-It-Works Steps */}
      <section className="space-y-4" aria-labelledby="how-it-works-heading">
        <div className="flex items-end justify-between border-b border-[var(--line)] pb-2.5">
          <h2 id="how-it-works-heading" className="text-xl sm:text-2xl font-semibold text-[var(--ink)] tracking-tight">
            How it works
          </h2>
          <Link
            href="/materials"
            className="text-xs font-semibold text-[var(--primary)] hover:underline inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded"
          >
            <span>See tested materials</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {howItWorksSteps.map((item) => (
            <div
              key={item.step}
              className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-5 space-y-2 shadow-sm"
            >
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-bold tabular-nums">
                {item.step}
              </span>
              <h3 className="text-base font-semibold text-[var(--ink)]">{item.title}</h3>
              <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive 30-City Map Section */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[var(--line)] pb-3">
          <div>
            <h2 className="text-2xl font-semibold text-[var(--ink)] tracking-tight flex items-center space-x-2">
              <Compass className="w-5 h-5 text-[var(--primary)]" aria-hidden="true" />
              <span>Explore 30 Indian cities</span>
            </h2>
            <p className="text-xs text-[var(--ink-2)] mt-0.5">
              Click any city on the map or use the search bar to see how well passive cooling and heating work there.
            </p>
          </div>
          <Link
            href={`/cities?city=${selectedCity}`}
            className="text-xs font-semibold text-[var(--primary)] hover:underline inline-flex items-center space-x-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded"
          >
            <span>Open full map page</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        <IndiaClimateMap
          selectedCity={selectedCity}
          onSelectCity={(city) => setSelectedCity(city)}
        />
      </section>

      {/* 3 Equal Action Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5" aria-label="Main tools">
        <Link
          href="/recommender"
          className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-5 group flex flex-col justify-between hover:border-[var(--primary)] hover:-translate-y-0.5 transition shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
        >
          <div className="space-y-2.5">
            <div className="p-2.5 rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--primary)] w-fit">
              <ClipboardList className="w-5 h-5" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-semibold text-[var(--ink)]">
              Comfort survey
            </h3>
            <p className="text-xs text-[var(--ink-2)] leading-relaxed">
              Answer 15 quick questions to see passive home choices tailored to your city.
            </p>
          </div>
          <div className="pt-4 inline-flex items-center text-xs font-semibold text-[var(--primary)]">
            <span>Start survey</span>
            <ArrowRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition" aria-hidden="true" />
          </div>
        </Link>

        <Link
          href="/evaluate"
          className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-5 group flex flex-col justify-between hover:border-[var(--primary)] hover:-translate-y-0.5 transition shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
        >
          <div className="space-y-2.5">
            <div className="p-2.5 rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--primary)] w-fit">
              <Box className="w-5 h-5" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-semibold text-[var(--ink)]">
              Design Studio (3D)
            </h3>
            <p className="text-xs text-[var(--ink-2)] leading-relaxed">
              Rotate the 3D house, move sliders for roof colour and insulation, and watch results update.
            </p>
          </div>
          <div className="pt-4 inline-flex items-center text-xs font-semibold text-[var(--primary)]">
            <span>Open Design Studio</span>
            <ArrowRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition" aria-hidden="true" />
          </div>
        </Link>

        <Link
          href="/materials"
          className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-5 group flex flex-col justify-between hover:border-[var(--primary)] hover:-translate-y-0.5 transition shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
        >
          <div className="space-y-2.5">
            <div className="p-2.5 rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--primary)] w-fit">
              <MapPin className="w-5 h-5" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-semibold text-[var(--ink)]">
              Materials &amp; options
            </h3>
            <p className="text-xs text-[var(--ink-2)] leading-relaxed">
              Review the exact walls, cool roof paints, insulation, and window options we tested.
            </p>
          </div>
          <div className="pt-4 inline-flex items-center text-xs font-semibold text-[var(--primary)]">
            <span>Browse materials</span>
            <ArrowRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition" aria-hidden="true" />
          </div>
        </Link>
      </section>

      {/* Progressive Disclosure: "See more" Research Summary */}
      <section className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[var(--ink)]">
              Want the technical research summary?
            </h2>
            <p className="text-xs text-[var(--ink-2)]">
              View how the simulation and comfort models were tested against project goals.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowResearch((v) => !v)}
            className="px-4 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs font-semibold text-[var(--ink)] hover:border-[var(--primary)] inline-flex items-center gap-1.5 self-start sm:self-auto transition"
          >
            <span>{showResearch ? "Hide research details" : "See more"}</span>
            {showResearch ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>

        {showResearch && (
          <div className="pt-3 border-t border-[var(--line)] space-y-4">
            <CriteriaScorecard criteria={meta.success_criteria} />
            <div className="flex flex-wrap gap-2.5 pt-1">
              <Link
                href="/pareto"
                className="px-3.5 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs font-semibold text-[var(--ink)] hover:border-[var(--primary)] inline-flex items-center gap-1.5 transition"
              >
                <span>Explore trade-offs</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/explain"
                className="px-3.5 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs font-semibold text-[var(--ink)] hover:border-[var(--primary)] inline-flex items-center gap-1.5 transition"
              >
                <span>See what drives comfort</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/models"
                className="px-3.5 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs font-semibold text-[var(--ink)] hover:border-[var(--primary)] inline-flex items-center gap-1.5 transition"
              >
                <span>Inspect research models</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
