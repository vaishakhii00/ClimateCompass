"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Eye,
  HeartHandshake,
  MapPin,
  RotateCcw,
  Sparkles,
  Box
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from "recharts";
import { CITIES_DATA, PIPELINE_CONSTANTS } from "@/lib/constants";
import {
  CityKey,
  UserFeel,
  CoolingType,
  UserPriority,
  EvaluationPackagesResponse,
  PassivePackage
} from "@/types";
import { evaluateQuestionnaire, downloadBuilderPdf, matchLocation } from "@/lib/api";
import { StatusPairing } from "@/components/common/StatusPairing";
import { ConfidenceBadge } from "@/components/common/ConfidenceBadge";
import { CityCard } from "@/components/cities/CityCard";
import { GlossaryTip } from "@/components/ui/Tooltip";
import { LoadingCardState, ErrorEmptyState } from "@/components/common/StateFeedback";
import { getCityBaselines, formatPercentagePoints, formatEnergyDelta } from "@/lib/metrics";
import rawCities from "@/data/cities.json";
import type { CityRecord } from "@/components/maps/IndiaClimateMap";

const ALL_CITIES: CityRecord[] = rawCities as CityRecord[];

interface SurveyAnswers {
  cityInput: string;
  homeType: string;
  summerFeel: "too_hot" | "comfortable" | "too_cold";
  winterFeel: string;
  hoursOccupied: number;
  cooling: CoolingType;
  crossBreeze: string;
  sunDirection: string;
  roofMaterial: string;
  windowShades: string;
  wallThickness: string;
  nightAir: string;
  clothing: string;
  biggestProblem: string;
  priority: UserPriority;
}

const TOTAL_QUESTIONS = 15;

function RecommenderContent() {
  const searchParams = useSearchParams();

  const rawCity = searchParams.get("city");
  let initialCity: CityKey = "Jodhpur";
  let initialCityName = "Jodhpur";
  if (rawCity) {
    const normalized = rawCity.replace(/[\s+]+/g, "_");
    if (normalized in CITIES_DATA) {
      initialCity = normalized as CityKey;
      initialCityName = CITIES_DATA[initialCity].name;
    } else {
      const found = ALL_CITIES.find(
        (c) => c.id.toLowerCase() === normalized.toLowerCase() || c.name.toLowerCase() === rawCity.toLowerCase()
      );
      if (found) initialCityName = found.name;
    }
  }

  const initialFeel = (searchParams.get("feel") as SurveyAnswers["summerFeel"]) || "too_hot";
  const initialHours = parseInt(searchParams.get("hours") || "16", 10) || 16;
  const initialCooling = (searchParams.get("cooling") as CoolingType) || "fan";
  const initialPriority = (searchParams.get("priority") as UserPriority) || "balanced";

  const [questionIndex, setQuestionIndex] = useState<number>(1);
  const [isComplete, setIsComplete] = useState<boolean>(false);
  const [selectedCity, setSelectedCity] = useState<CityKey>(initialCity);
  const [matchedStationNote, setMatchedStationNote] = useState<string | null>(null);

  // Simple Mode: persists in localStorage. Hides technical metrics (R², Spearman, CI) and shows one clear plan.
  const [simpleMode, setSimpleMode] = useState<boolean>(true);
  useEffect(() => {
    try {
      const saved = localStorage.getItem("comfort_simple_mode");
      if (saved !== null) setSimpleMode(saved === "true");
    } catch {}
  }, []);

  const toggleSimpleMode = () => {
    setSimpleMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("comfort_simple_mode", String(next));
      } catch {}
      return next;
    });
  };

  const [answers, setAnswers] = useState<SurveyAnswers>({
    cityInput: initialCityName,
    homeType: "Single-story house",
    summerFeel: initialFeel,
    winterFeel: "Comfortable",
    hoursOccupied: initialHours,
    cooling: initialCooling,
    crossBreeze: "Yes",
    sunDirection: "West (afternoon sun)",
    roofMaterial: "Concrete slab",
    windowShades: "Small ledges",
    wallThickness: "Standard brick",
    nightAir: "Yes, it is safe and quiet",
    clothing: "Light cotton",
    biggestProblem: "Hot afternoons under the roof",
    priority: initialPriority
  });

  const [evaluation, setEvaluation] = useState<EvaluationPackagesResponse | null>(null);
  const [isEvaluating, setIsEvaluating] = useState<boolean>(true);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<{ question: number; message: string } | null>(null);
  const [showAllCityCards, setShowAllCityCards] = useState<boolean>(false);
  const surveySectionRef = useRef<HTMLElement>(null);
  const [activePackageId, setActivePackageId] = useState<"pkg_budget" | "pkg_balanced" | "pkg_best_comfort">(
    initialPriority === "low energy" ? "pkg_budget" : initialPriority === "comfort" ? "pkg_best_comfort" : "pkg_balanced"
  );
  const [showMoreDetails, setShowMoreDetails] = useState<boolean>(false);
  const [copiedSummary, setCopiedSummary] = useState<boolean>(false);
  const [pdfDownloading, setPdfDownloading] = useState<boolean>(false);

  const cityInfo = CITIES_DATA[selectedCity];
  const cityBaselines = getCityBaselines(selectedCity);

  const selectedCityRecord = useMemo(
    () => ALL_CITIES.find((c) => c.name === answers.cityInput || c.id === answers.cityInput),
    [answers.cityInput]
  );

  // Match any of the 30 cities to the closest flagship simulation station when needed
  useEffect(() => {
    const rec = selectedCityRecord;
    if (!rec) return;
    if (rec.id in CITIES_DATA) {
      setSelectedCity(rec.id as CityKey);
      setMatchedStationNote(null);
    } else {
      matchLocation(rec.name, rec.latitude, rec.longitude)
        .then((res) => {
          setSelectedCity(res.matched_city_key);
          setMatchedStationNote(
            `Using nearby weather model ${res.matched_city_name} (${Math.round(res.distance_km)} km away). Full local survey data for ${rec.name}: Data not available.`
          );
        })
        .catch(() => {
          setMatchedStationNote(`Could not match remote weather station for ${rec.name}; showing closest local estimate.`);
        });
    }
  }, [selectedCityRecord]);

  const runEvaluation = useCallback(() => {
    const userFeelParam: UserFeel =
      answers.summerFeel === "too_hot" ? "too hot" : answers.summerFeel === "too_cold" ? "too cold" : "about right";

    setIsEvaluating(true);
    setEvalError(null);

    evaluateQuestionnaire({
      city: selectedCity,
      building_type: "shelter_v1",
      usually_feel: userFeelParam,
      hours_occupied: answers.hoursOccupied,
      has_cooling: answers.cooling,
      summer_clothing: "light",
      winter_clothing: "normal",
      priority: answers.priority,
      future_climate: false
    })
      .then((res) => {
        setEvaluation(res);
      })
      .catch(() => {
        setEvalError("Could not load comfort estimates right now. Please check your connection and retry.");
      })
      .finally(() => {
        setIsEvaluating(false);
      });
  }, [selectedCity, answers.summerFeel, answers.hoursOccupied, answers.cooling, answers.priority]);

  useEffect(() => {
    runEvaluation();
  }, [runEvaluation]);

  useEffect(() => {
    if (answers.priority === "low energy") setActivePackageId("pkg_budget");
    else if (answers.priority === "comfort") setActivePackageId("pkg_best_comfort");
    else setActivePackageId("pkg_balanced");
  }, [answers.priority]);

  const activePackage: PassivePackage | null = useMemo(() => {
    if (!evaluation) return null;
    if (activePackageId === "pkg_budget") return evaluation.packages.budget;
    if (activePackageId === "pkg_best_comfort") return evaluation.packages.best_comfort;
    return evaluation.packages.balanced;
  }, [evaluation, activePackageId]);

  const personalizedTips = useMemo(() => {
    const tips: string[] = [];
    if (answers.roofMaterial === "Metal or tin sheet" || answers.roofMaterial === "Concrete slab") {
      tips.push("Paint your roof white or add a layer of roof insulation to block afternoon heat.");
    }
    if (answers.crossBreeze === "No" || answers.nightAir === "Yes, it is safe and quiet") {
      tips.push("Open opposite windows after sunset so cooler night air flushes out indoor heat.");
    }
    if (answers.windowShades === "No shades" || answers.sunDirection.includes("West")) {
      tips.push("Add simple window shades or awnings, especially on west-facing windows.");
    }
    if (answers.winterFeel === "Too cold") {
      tips.push("Insulate walls and seal window gaps to keep warmth inside on cold nights.");
    }
    if (tips.length === 0) {
      tips.push("A balanced mix of reflective roof paint, shaded windows, and airflow keeps rooms comfortable year-round.");
    }
    return tips;
  }, [answers]);

  const findMissingQuestion = (): { question: number; message: string } | null => {
    const checks: Array<{ question: number; ok: boolean; label: string }> = [
      { question: 1, ok: Boolean(answers.cityInput?.trim()), label: "city selection" },
      { question: 2, ok: Boolean(answers.homeType?.trim()), label: "home type" },
      { question: 3, ok: Boolean(answers.summerFeel), label: "warm-month comfort" },
      { question: 4, ok: Boolean(answers.winterFeel?.trim()), label: "winter night comfort" },
      { question: 5, ok: Number.isFinite(answers.hoursOccupied) && answers.hoursOccupied >= 4, label: "daily indoor hours" },
      { question: 6, ok: Boolean(answers.cooling), label: "cooling method" },
      { question: 7, ok: Boolean(answers.crossBreeze?.trim()), label: "cross breeze" },
      { question: 8, ok: Boolean(answers.sunDirection?.trim()), label: "strongest sun wall" },
      { question: 9, ok: Boolean(answers.roofMaterial?.trim()), label: "roof material" },
      { question: 10, ok: Boolean(answers.windowShades?.trim()), label: "window shading" },
      { question: 11, ok: Boolean(answers.wallThickness?.trim()), label: "wall thickness" },
      { question: 12, ok: Boolean(answers.nightAir?.trim()), label: "night window opening" },
      { question: 13, ok: Boolean(answers.clothing?.trim()), label: "indoor clothing" },
      { question: 14, ok: Boolean(answers.biggestProblem?.trim()), label: "main indoor problem" },
      { question: 15, ok: Boolean(answers.priority), label: "top priority" },
    ];
    const missing = checks.find((c) => !c.ok);
    return missing
      ? { question: missing.question, message: `Question ${missing.question} (${missing.label}) needs an answer before showing your summary.` }
      : null;
  };

  const scrollToSurveyQuestion = () => {
    const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    surveySectionRef.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  };

  const handleNext = () => {
    setValidationError(null);
    if (questionIndex < TOTAL_QUESTIONS) {
      setQuestionIndex((q) => q + 1);
    } else {
      const missing = findMissingQuestion();
      if (missing) {
        setValidationError(missing);
        setQuestionIndex(missing.question);
        scrollToSurveyQuestion();
        return;
      }
      setIsComplete(true);
    }
  };

  const handleBack = () => {
    if (isComplete) {
      setIsComplete(false);
      setQuestionIndex(TOTAL_QUESTIONS);
    } else if (questionIndex > 1) {
      setQuestionIndex((q) => q - 1);
    }
  };

  const handleRestart = () => {
    setIsComplete(false);
    setQuestionIndex(1);
    setShowMoreDetails(false);
  };

  const handleCopySummary = () => {
    if (!activePackage) return;
    const summaryText = [
      `ClimateCompass — Your Home Comfort Plan`,
      `City: ${answers.cityInput} (Modelled via ${cityInfo.name}, ${cityInfo.zone})`,
      `Package: ${activePackage.name} (${activePackage.pareto_id})`,
      `Estimated with EnergyPlus ${PIPELINE_CONSTANTS.ENERGYPLUS_VERSION} (Seed ${PIPELINE_CONSTANTS.SEED})`,
      `Uncomfortable time: ${activePackage.discomfort_pct}% (${Math.round((answers.hoursOccupied * 365 * activePackage.discomfort_pct) / 100)} h/yr)`,
      `Energy use: ${answers.cooling === "none" ? "0 kWh/m²/yr (free-running: no HVAC)" : `${activePackage.annual_energy_kwh_per_m2} kWh/m²/yr`}`,
      `Top Tips:`,
      ...personalizedTips.map((t) => `- ${t}`)
    ].join("\n");
    navigator.clipboard.writeText(summaryText);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2500);
  };

  const handleDownloadPdf = async () => {
    if (!activePackage) return;
    setPdfDownloading(true);
    try {
      await downloadBuilderPdf(
        {
          ...activePackage,
          city: selectedCity,
          energyplus_version: PIPELINE_CONSTANTS.ENERGYPLUS_VERSION
        },
        {
          city: selectedCity,
          feel_summer: answers.summerFeel,
          hours_occupied: answers.hoursOccupied,
          has_cooling: answers.cooling,
          priority: answers.priority
        },
        "en"
      );
    } finally {
      setPdfDownloading(false);
    }
  };

  const progressPct = isComplete ? 100 : Math.round((questionIndex / TOTAL_QUESTIONS) * 100);

  const SURVEY_SECTIONS = [
    { id: 1, name: "Location & Home", startQ: 1, endQ: 2 },
    { id: 2, name: "Comfort & Cooling", startQ: 3, endQ: 6 },
    { id: 3, name: "Sun, Roof & Shade", startQ: 7, endQ: 11 },
    { id: 4, name: "Airflow & Goals", startQ: 12, endQ: 15 },
  ];
  const currentSection =
    SURVEY_SECTIONS.find((s) => questionIndex >= s.startQ && questionIndex <= s.endQ) ?? SURVEY_SECTIONS[0];

  const renderTapGrid = (
    options: { value: string; label: string; hint?: string }[],
    current: string,
    onSelect: (val: string) => void,
    groupLabel = "Survey choices"
  ) => (
    <div role="radiogroup" aria-label={groupLabel} className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
      {options.map((opt) => {
        const selected = current === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onSelect(opt.value)}
            className={`min-h-[56px] p-4 rounded-[10px] border text-left transition-all duration-150 flex items-start justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-1 ${
              selected
                ? "bg-[var(--primary)]/10 border-[var(--primary)] ring-2 ring-[var(--primary)]/30 shadow-sm"
                : "bg-[var(--surface-2)] border-[var(--line)] hover:border-[var(--primary)] hover:bg-[var(--surface)]"
            }`}
          >
            <div>
              <div className="text-sm font-semibold text-[var(--ink)]">{opt.label}</div>
              {opt.hint && <div className="text-xs text-[var(--ink-2)] mt-0.5 leading-snug">{opt.hint}</div>}
            </div>
            <span
              aria-hidden="true"
              className={`w-5 h-5 rounded-full border-2 shrink-0 flex items-center justify-center mt-0.5 transition ${
                selected
                  ? "bg-[var(--primary)] border-[var(--primary)] text-[var(--primary-contrast)]"
                  : "border-[var(--line)] bg-[var(--surface)]"
              }`}
            >
              {selected && <Check className="w-3 h-3" />}
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-16">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--ink)]">
            Home Comfort Survey
          </h1>
          <p className="text-sm text-[var(--ink-2)] mt-1">
            Answer 15 quick questions to get simple ideas for a cooler, healthier home.
          </p>
        </div>

        {/* Simple Mode Toggle (keeps technical info tucked away unless toggled) */}
        <div className="relative group">
          <button
            type="button"
            onClick={toggleSimpleMode}
            className={`min-h-[44px] flex items-center space-x-1.5 px-3 py-1.5 rounded-[8px] text-xs font-semibold transition border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
              simpleMode
                ? "bg-[var(--primary)] text-[var(--primary-contrast)] border-[var(--primary)]"
                : "bg-[var(--surface-2)] text-[var(--ink)] border-[var(--line)] hover:border-[var(--primary)]"
            }`}
            aria-pressed={simpleMode}
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{simpleMode ? "Simple Mode: ON" : "Simple Mode: OFF"}</span>
          </button>
          <div className="absolute right-0 top-full mt-2 hidden group-hover:block w-72 p-3 bg-[var(--surface)] border border-[var(--line)] rounded-[8px] text-xs text-[var(--ink)] shadow-lg z-30">
            <strong className="block text-[var(--primary)] mb-0.5">Simple Mode:</strong>
            Hides technical metrics and highlights one clear recommendation.
          </div>
        </div>
      </div>

      {/* Step & Section Progress Indicator */}
      <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-4 space-y-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[var(--ink)]">
              {isComplete ? "Survey Complete!" : `Question ${questionIndex} of ${TOTAL_QUESTIONS}`}
            </span>
            {!isComplete && (
              <span className="px-2 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--line)] text-[11px] font-semibold text-[var(--primary)]">
                Section {currentSection.id}: {currentSection.name}
              </span>
            )}
          </div>
          <span className="text-[var(--primary)] tabular-nums">{progressPct}%</span>
        </div>
        <div className="w-full h-2.5 rounded-full bg-[var(--surface-2)] overflow-hidden">
          <div
            className="h-full bg-[var(--primary)] transition-all duration-300 motion-reduce:transition-none rounded-full"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        {!isComplete && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1" role="navigation" aria-label="Survey sections">
            {SURVEY_SECTIONS.map((sec) => {
              const isCurrentSec = currentSection.id === sec.id;
              const isDoneSec = questionIndex > sec.endQ;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setQuestionIndex(sec.startQ)}
                  aria-current={isCurrentSec ? "step" : undefined}
                  className={`min-h-[36px] px-2.5 py-1.5 rounded-[6px] border text-[11px] font-medium text-left truncate transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                    isCurrentSec
                      ? "bg-[var(--primary)]/10 border-[var(--primary)] text-[var(--ink)] font-semibold"
                      : isDoneSec
                      ? "bg-[var(--surface-2)] border-[var(--line)] text-[var(--primary)]"
                      : "bg-[var(--surface)] border-[var(--line)] text-[var(--ink-2)] hover:border-[var(--primary)]"
                  }`}
                >
                  {sec.id}. {sec.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ONE QUESTION PER SCREEN */}
      {!isComplete ? (
        <section
          ref={surveySectionRef}
          className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-6 sm:p-8 space-y-6 shadow-sm"
        >
          {validationError && (
            <ErrorEmptyState
              title="Incomplete answer"
              message={validationError.message}
              retryLabel={`Go to Question ${validationError.question}`}
              onRetry={() => {
                setQuestionIndex(validationError.question);
                setValidationError(null);
              }}
            />
          )}

          {questionIndex === 1 && (
            <div className="space-y-4">
              <h2 className="text-xl font-semibold text-[var(--ink)]">
                1. Which city is closest to your home?
              </h2>
              <p className="text-sm text-[var(--ink-2)]">
                Pick one of our main cities below, or expand all 30 Indian cities.
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5" aria-label="Survey city selection cards">
                {(showAllCityCards
                  ? ALL_CITIES.slice().sort((a, b) => a.name.localeCompare(b.name))
                  : ALL_CITIES.filter((c) => c.isExistingFlagship)
                ).map((c) => (
                  <CityCard
                    key={`survey-city-${c.id}`}
                    compact
                    city={{
                      id: c.id,
                      name: c.name,
                      zone: c.zone,
                      zone_source: c.zone_source,
                      elevation_m: c.elevation_m ?? 0,
                      confidence: c.confidence === "Medium" ? "Medium" : "Low",
                    }}
                    isSelected={answers.cityInput === c.name || answers.cityInput === c.id}
                    onSelect={() => setAnswers((a) => ({ ...a, cityInput: c.name }))}
                  />
                ))}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setShowAllCityCards((v) => !v)}
                  className="text-xs font-semibold text-[var(--primary)] hover:underline inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded"
                >
                  <span>{showAllCityCards ? "Show top 5 city cards" : "Show all 30 city cards"}</span>
                  {showAllCityCards ? <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" /> : <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />}
                </button>
              </div>

              <div className="space-y-1.5 pt-1">
                <label htmlFor="survey-city-select" className="text-xs font-medium text-[var(--ink-2)] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[var(--primary)]" aria-hidden="true" />
                  <span>Or choose from all 30 cities:</span>
                </label>
                <select
                  id="survey-city-select"
                  value={answers.cityInput}
                  onChange={(e) => setAnswers((a) => ({ ...a, cityInput: e.target.value }))}
                  className="w-full px-3 py-2.5 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-sm text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                >
                  {ALL_CITIES.slice()
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name} — {c.zone}{c.zone_source === "ASSUMED" ? " (assumed)" : ""} ({c.elevation_m ?? 0} m)
                      </option>
                    ))}
                </select>
              </div>

              {matchedStationNote && (
                <p className="text-xs text-[var(--ink-2)] bg-[var(--surface-2)] p-3 rounded-[8px] border border-[var(--line)]">
                  {matchedStationNote}
                </p>
              )}
            </div>
          )}

          {questionIndex === 2 && (
            <div className="space-y-2">
              <h2 className="text-xl font-semibold text-[var(--ink)]">
                2. What kind of home are you planning or living in?
              </h2>
              <p className="text-sm text-[var(--ink-2)]">Tap the closest match.</p>
              {renderTapGrid(
                [
                  { value: "Single-story house", label: "Single-story house", hint: "Standalone home with its own roof" },
                  { value: "Apartment / flat", label: "Apartment or flat", hint: "Shared building walls or roof" },
                  { value: "Small shop / office", label: "Small shop or workspace", hint: "Used mostly during daytime" },
                  { value: "Simple shelter", label: "Simple single-room home", hint: "Compact 1-room layout" }
                ],
                answers.homeType,
                (v) => setAnswers((a) => ({ ...a, homeType: v }))
              )}
            </div>
          )}

          {questionIndex === 3 && (
            <div className="space-y-2">
              <h2 className="text-xl font-semibold text-[var(--ink)]">
                3. How does your home usually feel during warm months?
              </h2>
              <p className="text-sm text-[var(--ink-2)]">This adjusts how we score comfort for you.</p>
              {renderTapGrid(
                [
                  { value: "too_hot", label: "Too hot and stuffy", hint: "Rooms stay uncomfortably warm" },
                  { value: "comfortable", label: "Mostly comfortable", hint: "Feels fine most days" },
                  { value: "too_cold", label: "A bit cool", hint: "Rarely gets too warm" }
                ],
                answers.summerFeel,
                (v) => setAnswers((a) => ({ ...a, summerFeel: v as SurveyAnswers["summerFeel"] }))
              )}
            </div>
          )}

          {questionIndex === 4 && (
            <div className="space-y-2">
              <h2 className="text-xl font-semibold text-[var(--ink)]">
                4. How does it feel on winter nights?
              </h2>
              {renderTapGrid(
                [
                  { value: "Too cold", label: "Too cold", hint: "Needs extra warmth or insulation" },
                  { value: "Comfortable", label: "Pleasant and comfortable", hint: "Easy to sleep comfortably" },
                  { value: "Still warm", label: "Still warm", hint: "Winter is very mild here" }
                ],
                answers.winterFeel,
                (v) => setAnswers((a) => ({ ...a, winterFeel: v }))
              )}
            </div>
          )}

          {questionIndex === 5 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="q5-hours-slider" className="text-xl font-semibold text-[var(--ink)]">
                  5. How many hours a day is someone usually inside?
                </label>
                <span className="px-3 py-1 rounded-[6px] bg-[var(--primary)]/10 border border-[var(--primary)]/30 text-sm font-bold text-[var(--primary)] tabular-nums">
                  {answers.hoursOccupied} h/day ({answers.hoursOccupied * 365} h/yr)
                </span>
              </div>
              <p className="text-sm text-[var(--ink-2)]">
                Drag the slider between 4 and 24 hours per day.
              </p>
              <input
                id="q5-hours-slider"
                type="range"
                min={4}
                max={24}
                step={1}
                value={answers.hoursOccupied}
                onChange={(e) => setAnswers((a) => ({ ...a, hoursOccupied: Number(e.target.value) }))}
                className="w-full min-h-[44px] cursor-pointer accent-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded"
                aria-label="Hours occupied per day"
              />
              <div className="flex justify-between text-xs text-[var(--ink-2)] tabular-nums">
                <span>4 h (Workday)</span>
                <span>12 h (Evenings &amp; nights)</span>
                <span>24 h (Full day)</span>
              </div>
            </div>
          )}

          {questionIndex === 6 && (
            <div className="space-y-2">
              <h2 className="text-xl font-semibold text-[var(--ink)]">
                6. What cooling do you use at home?
              </h2>
              {renderTapGrid(
                [
                  { value: "none", label: "No fan or AC", hint: "Natural air only (0 cooling energy)" },
                  { value: "fan", label: "Ceiling or table fans", hint: "Low energy airflow" },
                  { value: "AC", label: "Air conditioner (AC)", hint: "Uses electricity to cool rooms" }
                ],
                answers.cooling,
                (v) => setAnswers((a) => ({ ...a, cooling: v as CoolingType }))
              )}
            </div>
          )}

          {questionIndex === 7 && (
            <div className="space-y-2">
              <h2 className="text-xl font-semibold text-[var(--ink)]">
                7. Can air flow straight across your rooms from two opposite sides?
              </h2>
              {renderTapGrid(
                [
                  { value: "Yes", label: "Yes", hint: "Windows or doors face each other" },
                  { value: "No", label: "No", hint: "Windows are on one side only" },
                  { value: "Not sure", label: "Not sure", hint: "Haven't checked airflow yet" }
                ],
                answers.crossBreeze,
                (v) => setAnswers((a) => ({ ...a, crossBreeze: v }))
              )}
            </div>
          )}

          {questionIndex === 8 && (
            <div className="space-y-2">
              <h2 className="text-xl font-semibold text-[var(--ink)]">
                8. Which part of your home gets the strongest sun?
              </h2>
              {renderTapGrid(
                [
                  { value: "West (afternoon sun)", label: "West wall (afternoon sun)" },
                  { value: "South (midday sun)", label: "South wall (midday sun)" },
                  { value: "Roof all day", label: "Roof gets direct sun all day" },
                  { value: "Shaded by trees or buildings", label: "Mostly shaded nearby" }
                ],
                answers.sunDirection,
                (v) => setAnswers((a) => ({ ...a, sunDirection: v }))
              )}
            </div>
          )}

          {questionIndex === 9 && (
            <div className="space-y-2">
              <h2 className="text-xl font-semibold text-[var(--ink)]">
                9. What is your roof made of right now?
              </h2>
              {renderTapGrid(
                [
                  { value: "Concrete slab", label: "Concrete slab" },
                  { value: "Metal or tin sheet", label: "Metal or tin sheet" },
                  { value: "Clay tiles or thatch", label: "Clay tiles or thatch" },
                  { value: "Not built yet", label: "Still planning / not built yet" }
                ],
                answers.roofMaterial,
                (v) => setAnswers((a) => ({ ...a, roofMaterial: v }))
              )}
            </div>
          )}

          {questionIndex === 10 && (
            <div className="space-y-2">
              <h2 className="text-xl font-semibold text-[var(--ink)]">
                10. Do your windows have sunshades or overhangs outside?
              </h2>
              {renderTapGrid(
                [
                  { value: "Yes, wide shades", label: "Yes, wide shades", hint: "Blocks high summer sunlight" },
                  { value: "Small ledges", label: "Only small ledges" },
                  { value: "No shades", label: "No shades at all" }
                ],
                answers.windowShades,
                (v) => setAnswers((a) => ({ ...a, windowShades: v }))
              )}
            </div>
          )}

          {questionIndex === 11 && (
            <div className="space-y-2">
              <h2 className="text-xl font-semibold text-[var(--ink)]">
                11. What are the outside walls mostly made of?
              </h2>
              {renderTapGrid(
                [
                  { value: "Thin sheet or wood", label: "Thin sheet, board, or wood" },
                  { value: "Standard brick", label: "Standard clay brick or block" },
                  { value: "Thick stone or concrete", label: "Thick stone or concrete" }
                ],
                answers.wallThickness,
                (v) => setAnswers((a) => ({ ...a, wallThickness: v }))
              )}
            </div>
          )}

          {questionIndex === 12 && (
            <div className="space-y-2">
              <h2 className="text-xl font-semibold text-[var(--ink)]">
                12. Can you comfortably leave windows open at night for cool air?
              </h2>
              {renderTapGrid(
                [
                  { value: "Yes, it is safe and quiet", label: "Yes, it is safe and quiet" },
                  { value: "Sometimes", label: "Sometimes" },
                  { value: "No, noise or safety issues", label: "No, due to noise, bugs, or safety" }
                ],
                answers.nightAir,
                (v) => setAnswers((a) => ({ ...a, nightAir: v }))
              )}
            </div>
          )}

          {questionIndex === 13 && (
            <div className="space-y-2">
              <h2 className="text-xl font-semibold text-[var(--ink)]">
                13. What kind of clothes do you usually wear indoors?
              </h2>
              {renderTapGrid(
                [
                  { value: "Light cotton", label: "Light cotton clothes" },
                  { value: "Regular everyday", label: "Regular everyday wear" },
                  { value: "Warm layers", label: "Sweaters or warm layers" }
                ],
                answers.clothing,
                (v) => setAnswers((a) => ({ ...a, clothing: v }))
              )}
            </div>
          )}

          {questionIndex === 14 && (
            <div className="space-y-2">
              <h2 className="text-xl font-semibold text-[var(--ink)]">
                14. What bothers you most about your home today?
              </h2>
              {renderTapGrid(
                [
                  { value: "Hot afternoons under the roof", label: "Hot afternoons under the roof" },
                  { value: "Stuffy or humid indoor air", label: "Stuffy or humid indoor air" },
                  { value: "Cold winter nights", label: "Cold winter nights" },
                  { value: "High electricity bills", label: "High cooling or heating bills" }
                ],
                answers.biggestProblem,
                (v) => setAnswers((a) => ({ ...a, biggestProblem: v }))
              )}
            </div>
          )}

          {questionIndex === 15 && (
            <div className="space-y-2">
              <h2 className="text-xl font-semibold text-[var(--ink)]">
                15. What matters most for your recommended plan?
              </h2>
              {renderTapGrid(
                [
                  { value: "low energy", label: "Lowest energy bill", hint: "Picks the lowest cooling/heating energy design" },
                  { value: "balanced", label: "Best balance", hint: "Great comfort with low energy use" },
                  { value: "comfort", label: "Most comfortable", hint: "Keeps indoor temperatures steady all year" }
                ],
                answers.priority,
                (v) => setAnswers((a) => ({ ...a, priority: v as UserPriority }))
              )}
            </div>
          )}

          {/* Back / Next Navigation */}
          <div className="flex items-center justify-between pt-4 border-t border-[var(--line)]">
            <button
              type="button"
              onClick={handleBack}
              disabled={questionIndex === 1}
              className="min-h-[44px] px-5 py-2.5 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-sm font-semibold text-[var(--ink)] disabled:opacity-40 hover:bg-[var(--surface)] inline-flex items-center gap-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back</span>
            </button>

            <button
              type="button"
              onClick={handleNext}
              className="min-h-[44px] px-6 py-2.5 rounded-[8px] bg-[var(--primary)] text-[var(--primary-contrast)] text-sm font-semibold hover:opacity-90 inline-flex items-center gap-1.5 shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            >
              <span>{questionIndex === TOTAL_QUESTIONS ? "See My Result" : "Next"}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      ) : (
        /* THANK YOU & FRIENDLY RESULT SCREEN */
        <section className="space-y-6">
          <div className="rounded-[var(--radius)] border border-[var(--primary)]/40 bg-[var(--surface)] p-6 sm:p-8 space-y-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-full bg-[var(--primary)]/15 text-[var(--primary)]">
                <HeartHandshake className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-2xl font-semibold text-[var(--ink)]">
                  Thank you! Here is your home comfort summary
                </h2>
                <p className="text-sm text-[var(--ink-2)]">
                  Tailored for <strong>{answers.cityInput}</strong> ({cityInfo.zone}{ALL_CITIES.find((c) => c.id === selectedCity)?.zone_source === "ASSUMED" ? " (assumed)" : ""}) · {answers.homeType}
                </p>
              </div>
            </div>

            {matchedStationNote && (
              <div className="p-3 rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)] text-xs text-[var(--ink-2)]">
                {matchedStationNote}
              </div>
            )}

            {/* Top Personalised Tips */}
            <div className="p-4 rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)] space-y-2">
              <h3 className="text-sm font-semibold text-[var(--ink)] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[var(--primary)]" />
                <span>Best steps for your home</span>
              </h3>
              <ul className="space-y-1.5 text-sm text-[var(--ink-2)] list-disc pl-5">
                {personalizedTips.map((tip, i) => (
                  <li key={i}>{tip}</li>
                ))}
              </ul>
            </div>

            {/* Matched Precomputed Design */}
            {isEvaluating ? (
              <LoadingCardState
                message="Loading climate data and comfort plan..."
                subtext="Matching your answers with local city weather models."
              />
            ) : evalError && !activePackage ? (
              <ErrorEmptyState
                title="Could not load comfort estimates"
                message={evalError}
                retryLabel="Retry"
                onRetry={runEvaluation}
              />
            ) : !activePackage ? (
              <ErrorEmptyState
                title="No survey plan found"
                message="Please retry generating your comfort plan or select another city."
                retryLabel="Retry"
                onRetry={runEvaluation}
              />
            ) : (
              <div className="p-5 rounded-[10px] border border-[var(--line)] bg-[var(--surface)] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-[var(--primary)]">
                      Recommended Design ({activePackage.name})
                    </span>
                    <h3 className="text-lg font-bold text-[var(--ink)] flex items-center">
                      <span>Fit Score: {activePackage.comfort_fit_score} / 100</span>
                      <GlossaryTip termKey="pareto" label="Trade-off plan" side="top" />
                    </h3>
                  </div>
                  <div className="inline-flex items-center">
                    <StatusPairing confidenceTier={cityInfo.confidence} isVerified={Boolean(activePackage.is_verified)} />
                    <GlossaryTip termKey="confidence" label="Confidence tier" side="bottom" />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)]">
                    <span className="text-[var(--ink-2)] flex items-center">
                      <span>Uncomfortable time</span>
                      <GlossaryTip termKey="discomfortHours" label="Discomfort hours" side="top" />
                    </span>
                    <strong className="text-base text-[var(--ink)] tabular-nums">
                      {activePackage.discomfort_pct}%
                    </strong>
                    <span className="text-[11px] text-[var(--ink-2)] block">
                      ({Math.round((answers.hoursOccupied * 365 * activePackage.discomfort_pct) / 100)} h/yr)
                    </span>
                  </div>
                  <div className="p-3 rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)]">
                    <span className="text-[var(--ink-2)] block">Energy use</span>
                    <strong className="text-sm text-[var(--ink)] tabular-nums" data-testid="energy-line">
                      {answers.cooling === "none"
                        ? "0 kWh/m²/yr (free-running: no HVAC)"
                        : `${activePackage.annual_energy_kwh_per_m2} kWh/m²/yr`}
                    </strong>
                  </div>
                  <div className="p-3 rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)]">
                    <span className="text-[var(--ink-2)] block">Compared to basic home</span>
                    <strong className="text-sm text-[var(--good)] tabular-nums">
                      {formatPercentagePoints(activePackage.discomfort_pct - cityBaselines.r2.discomfort_ml_pct)}
                    </strong>
                    <span className="text-[11px] text-[var(--ink-2)] block">
                      {formatEnergyDelta(activePackage.annual_energy_kwh_per_m2 - cityBaselines.r2.energy_kwh_per_m2_yr)}
                    </span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap gap-2.5 pt-2">
                  <Link
                    href={`/evaluate?city=${selectedCity}&roof_ins=${Math.round(activePackage.design_variables.roof_insulation_thickness * 1000)}&wall_ins=${Math.round(activePackage.design_variables.wall_insulation_thickness * 1000)}&mass=${activePackage.design_variables.wall_mass_class}&absorp=${activePackage.design_variables.roof_solar_absorptance}&wwr=${Math.round(activePackage.design_variables.wwr > 1 ? activePackage.design_variables.wwr : activePackage.design_variables.wwr * 100)}&orient=${activePackage.design_variables.orientation}&shading=${activePackage.design_variables.shading_depth}&vent=${activePackage.design_variables.ventilation_ach}`}
                    className="px-4 py-2 rounded-[8px] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition"
                  >
                    <Box className="w-3.5 h-3.5" />
                    <span>View in 3D Model</span>
                  </Link>

                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    disabled={pdfDownloading}
                    className="px-4 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1.5 hover:border-[var(--primary)] transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{pdfDownloading ? "Preparing..." : "Download PDF"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopySummary}
                    className="px-4 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1.5 hover:border-[var(--primary)] transition"
                  >
                    {copiedSummary ? <Check className="w-3.5 h-3.5 text-[var(--good)]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSummary ? "Copied" : "Copy Summary"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleRestart}
                    className="px-4 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface)] text-xs font-semibold text-[var(--ink-2)] inline-flex items-center gap-1.5 hover:text-[var(--ink)] transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Retake Survey</span>
                  </button>
                </div>

                {/* "See more" Expandable Materials, Chart & Technical Details */}
                <div className="pt-2 border-t border-[var(--line)]">
                  <button
                    type="button"
                    onClick={() => setShowMoreDetails((v) => !v)}
                    className="text-xs font-semibold text-[var(--primary)] hover:underline inline-flex items-center gap-1"
                  >
                    <span>{showMoreDetails ? "Hide details" : "See more (materials, monthly temperatures & links)"}</span>
                    {showMoreDetails ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>

                  {showMoreDetails && (
                    <div className="mt-4 space-y-4 text-xs">
                      <div className="space-y-1.5">
                        <strong className="text-[var(--ink)] block">Recommended materials & build specs:</strong>
                        <ul className="list-disc pl-5 space-y-1 text-[var(--ink-2)]">
                          {activePackage.materials_list.map((m, idx) => (
                            <li key={idx}>{m}</li>
                          ))}
                        </ul>
                      </div>

                      {!simpleMode && (
                        <div className="flex items-center gap-3">
                          <ConfidenceBadge
                            tier={cityInfo.confidence}
                            spearman={simpleMode ? undefined : cityInfo.spearman}
                          />
                          <Link
                            href={`/pareto?city=${selectedCity}&design=${activePackage.pareto_id}`}
                            className="text-[var(--primary)] font-semibold hover:underline"
                          >
                            Compare in Trade-offs →
                          </Link>
                        </div>
                      )}

                      {simpleMode && (
                        <Link
                          href={`/pareto?city=${selectedCity}&design=${activePackage.pareto_id}`}
                          className="text-[var(--primary)] font-semibold hover:underline inline-block"
                        >
                          Compare in Trade-offs →
                        </Link>
                      )}

                      {activePackage.monthly_performance.outdoor_ta.length > 0 ? (
                        <div className="space-y-1.5">
                          <strong className="text-[var(--ink)] block">
                            Outdoor temperature (weather file — {cityInfo.name})
                          </strong>
                          <div className="h-56 w-full pt-2">
                            <ResponsiveContainer width="100%" height="100%">
                              <LineChart
                                data={activePackage.monthly_performance.months.map((m, i) => ({
                                  month: m,
                                  "Outdoor temperature (weather file)": activePackage.monthly_performance.outdoor_ta[i]
                                }))}
                              >
                                <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                                <XAxis dataKey="month" stroke="var(--ink-2)" fontSize={11} />
                                <YAxis stroke="var(--ink-2)" fontSize={11} unit="°C" />
                                <Tooltip />
                                <Legend wrapperStyle={{ fontSize: "11px" }} />
                                <Line
                                  type="monotone"
                                  dataKey="Outdoor temperature (weather file)"
                                  stroke="var(--primary)"
                                  strokeWidth={2.5}
                                />
                              </LineChart>
                            </ResponsiveContainer>
                          </div>
                          <p className="text-[11px] text-[var(--ink-2)]">
                            Monthly outdoor dry-bulb mean from <code>city_comfort_norms.json</code>. Simulated monthly indoor curves: Data not available in static survey mode.
                          </p>
                        </div>
                      ) : (
                        <p className="text-xs text-[var(--ink-2)]">
                          Monthly outdoor temperature: Data not available.
                        </p>
                      )}

                      <p className="text-[11px] text-[var(--ink-2)]">
                        Engine: EnergyPlus {PIPELINE_CONSTANTS.ENERGYPLUS_VERSION} (Seed {PIPELINE_CONSTANTS.SEED}). Cost data not included yet.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

export default function RecommenderPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-3xl mx-auto py-12">
          <LoadingCardState message="Loading climate data..." subtext="Preparing the 15-question comfort survey." />
        </div>
      }
    >
      <RecommenderContent />
    </Suspense>
  );
}
