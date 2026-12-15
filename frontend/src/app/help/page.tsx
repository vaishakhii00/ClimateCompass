"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Compass, BookOpen, HelpCircle, PlayCircle, ArrowRight, CheckCircle2 } from "lucide-react";

import { useAppContext } from "@/context/AppContext";

const TOUR_STEPS = [
  {
    step: 1,
    title: "Start a project for your city",
    route: "/projects",
    detail: "Pick a House, Apartment, School, Clinic, or Shelter template so room sizes and passive defaults are pre-filled for you.",
  },
  {
    step: 2,
    title: "Explore 3D sunlight & materials",
    route: "/evaluate",
    detail: "Rotate the 3D building, drag sun time & season to watch shade fall over windows, test wall and roof materials, and save options.",
  },
  {
    step: 3,
    title: "Match comfort to your city",
    route: "/recommender",
    detail: "Answer a short 15-question comfort check for any Indian city to get a clear Comfort Fit Score out of 100.",
  },
  {
    step: 4,
    title: "Share a clean client report",
    route: "/reports",
    detail: "Compare Budget, Balanced, and Best-comfort options side by side, download a branded PDF, or copy a share link for your client.",
  },
];

const FAQS = [
  {
    q: "Why does ClimateCompass show Low or Medium confidence for Indian cities?",
    a: "Medium confidence means our comfort model strongly agrees with ASHRAE adaptive comfort standards across at least 80% of hours (such as in Mumbai and Bengaluru). Cities with extreme winter heating or wide desert/monsoon swings are transparently marked Low so you know when extra local checks help. See About & Methodology for technical validation.",
  },
  {
    q: "Why are CPWD construction cost estimates marked 'unpopulated' by default?",
    a: "ClimateCompass never invents construction costs when verified city rate tables are not yet loaded. In Reports, you can toggle the preview switch to inspect sample payback layouts with your team before final pricing.",
  },
  {
    q: "Does changing dimensions in Design Studio re-run EnergyPlus live?",
    a: "No. Your 3D building size, floor area, and window shading update immediately using fast pre-verified simulation curves, so you do not have to wait for a heavy desktop run after every click. Technical model notes are available on the About page.",
  },
  {
    q: "How do Beginner Mode and Expert Mode differ?",
    a: "Beginner Mode simplifies metrics into plain-language comfort and savings summaries. Expert Mode reveals technical values such as U-values, solar heat gain (SHGC), and statistical accuracy scores.",
  },
];

export default function HelpPage() {
  const { language } = useAppContext();
  const hi = language === "hi";
  const [activeTourIndex, setActiveTourIndex] = useState(0);
  const [faqQuery, setFaqQuery] = useState("");

  const filteredFaqs = FAQS.filter(
    (f) =>
      !faqQuery.trim() ||
      f.q.toLowerCase().includes(faqQuery.toLowerCase()) ||
      f.a.toLowerCase().includes(faqQuery.toLowerCase())
  );

  const currentTour = TOUR_STEPS[activeTourIndex];

  return (
    <div className="space-y-8 pb-10">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--ink)]">
          {hi ? "सहायता केंद्र और गाइड" : "Help & Quick Guides"}
        </h1>
        <p className="text-sm text-[var(--ink-2)]">
          {hi
            ? "चरण-दर-चरण टूर, आसान डिज़ाइन सलाह और सामान्य सवालों के जवाब।"
            : "Step-by-step walkthroughs, plain answers on city confidence, and guides for your team."}
        </p>
      </div>

      {/* Interactive Guided Product Tour */}
      <section className="p-6 rounded-[12px] border border-[var(--primary)]/30 bg-[var(--surface)] shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[var(--ink)] flex items-center gap-2">
            <PlayCircle className="w-5 h-5 text-[var(--primary)]" />
            <span>Guided Product Tour</span>
          </h2>
          <span className="text-xs font-semibold text-[var(--primary)]">
            Step {currentTour.step} of {TOUR_STEPS.length}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {TOUR_STEPS.map((s, idx) => (
            <button
              key={s.step}
              type="button"
              onClick={() => setActiveTourIndex(idx)}
              className={`p-3 rounded-[8px] border text-left text-xs transition ${
                idx === activeTourIndex
                  ? "border-[var(--primary)] bg-[var(--primary)]/10 font-semibold text-[var(--ink)]"
                  : "border-[var(--line)] bg-[var(--surface-2)]/50 text-[var(--ink-2)]"
              }`}
            >
              <span className="block text-[10px] uppercase tracking-wider text-[var(--primary)]">Step {s.step}</span>
              <span className="line-clamp-2">{s.title}</span>
            </button>
          ))}
        </div>

        <div className="p-4 rounded-[10px] border border-[var(--line)] bg-[var(--surface-2)]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-[var(--ink)] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[var(--primary)]" />
              <span>{currentTour.title}</span>
            </h3>
            <p className="text-xs text-[var(--ink-2)] leading-relaxed">{currentTour.detail}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href={currentTour.route}
              className="px-4 py-2 rounded-[8px] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <span>Open Page</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            {activeTourIndex < TOUR_STEPS.length - 1 && (
              <button
                type="button"
                onClick={() => setActiveTourIndex((i) => i + 1)}
                className="px-3 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface)] text-xs font-semibold"
              >
                Next
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Quick How-To Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] space-y-2">
          <Compass className="w-5 h-5 text-[var(--primary)]" />
          <h3 className="text-sm font-semibold text-[var(--ink)]">1. Matching Any Indian City</h3>
          <p className="text-xs text-[var(--ink-2)] leading-relaxed">
            Use Climate Explorer or Step 1 of Comfort Survey to match any city via Haversine distance to the nearest EPW station. Cities &gt; 300 km away display an automatic microclimate caution badge.
          </p>
        </div>
        <div className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] space-y-2">
          <BookOpen className="w-5 h-5 text-[var(--primary)]" />
          <h3 className="text-sm font-semibold text-[var(--ink)]">2. Testing Shading &amp; Sun Path</h3>
          <p className="text-xs text-[var(--ink-2)] leading-relaxed">
            In Design Studio, adjust overhang depth (0.3–1.0 m), louvre type, and solar time (06:00–18:00) to inspect shadow coverage across summer, equinox, and winter sun angles.
          </p>
        </div>
        <div className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] space-y-2">
          <HelpCircle className="w-5 h-5 text-[var(--primary)]" />
          <h3 className="text-sm font-semibold text-[var(--ink)]">3. Sharing Read-Only Client Links</h3>
          <p className="text-xs text-[var(--ink-2)] leading-relaxed">
            In Results &amp; Reports, click &quot;Copy Client Share Link&quot; to open a branded, distraction-free client page with zero editing controls and a built-in satisfaction survey.
          </p>
        </div>
      </section>

      {/* Searchable FAQ */}
      <section className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[var(--ink)]">Frequently Asked Questions</h2>
          <input
            type="text"
            value={faqQuery}
            onChange={(e) => setFaqQuery(e.target.value)}
            placeholder="Search FAQ..."
            aria-label="Search FAQ"
            className="min-h-[36px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs"
          />
        </div>

        <div className="space-y-3">
          {filteredFaqs.map((item) => (
            <div key={item.q} className="p-4 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]/50 space-y-1.5">
              <p className="text-sm font-semibold text-[var(--ink)]">{item.q}</p>
              <p className="text-xs text-[var(--ink-2)] leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
