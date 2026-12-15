"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Plus, ChevronDown, ChevronUp } from "lucide-react";
import { useAppContext } from "@/context/AppContext";
import { getSiteStats } from "@/lib/stats";
import { KpiCardSkeleton } from "@/components/ui/Skeleton";
import { ConfidenceBadge } from "@/components/common/ConfidenceBadge";

const STATUS_STYLE: Record<string, string> = {
  Completed: "bg-[var(--good)]/10 text-[var(--good)] border-[var(--good)]/30",
  Simulating: "bg-[var(--cool)]/10 text-[var(--cool)] border-[var(--cool)]/30",
  Draft: "bg-[var(--surface-2)] text-[var(--ink-2)] border-[var(--line)]",
  Archived: "bg-[var(--warn)]/10 text-[var(--warn)] border-[var(--warn)]/30",
};

export default function DashboardPage() {
  const { mode, language, t, projects, company, activeRole, hydrated } = useAppContext();
  const stats = getSiteStats();
  const [showAdvanced, setShowAdvanced] = useState(false);

  const activeProjects = projects.filter((p) => p.status !== "Archived");
  const completedCount = projects.filter((p) => p.status === "Completed").length;

  return (
    <div className="space-y-7 pb-8">
      {/* Focused Header with One Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[var(--primary)]">
            {company.companyName} · {activeRole}
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--ink)]">{t.dashboard.title}</h1>
          <p className="text-sm text-[var(--ink-2)]">
            {mode === "beginner" ? t.dashboard.subtitleBeginner : t.dashboard.subtitleExpert}
          </p>
        </div>

        <Link
          href="/projects?create=1"
          className="min-h-[42px] px-5 py-2.5 rounded-[8px] bg-[var(--primary)] hover:opacity-90 text-[var(--primary-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{t.dashboard.newProjectCta}</span>
        </Link>
      </div>

      {/* Focused 3-Card KPI Summary */}
      {!hydrated ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <KpiCardSkeleton />
          <KpiCardSkeleton />
          <KpiCardSkeleton />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] shadow-sm space-y-1">
            <p className="text-xs font-medium text-[var(--ink-2)]">{t.dashboard.kpiProjects}</p>
            <p className="text-2xl font-bold text-[var(--ink)] tabular-nums">{activeProjects.length}</p>
            <p className="text-[11px] text-[var(--ink-2)]">{language === "hi" ? `${completedCount} क्लाइंट समीक्षा के लिए तैयार` : `${completedCount} ready for your client`}</p>
          </div>

          <div className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] shadow-sm space-y-1">
            <p className="text-xs font-medium text-[var(--ink-2)]">{t.dashboard.kpiCities}</p>
            <p className="text-2xl font-bold text-[var(--ink)] tabular-nums">{stats.totalCities}</p>
            <p className="text-[11px] text-[var(--ink-2)]">{language === "hi" ? "डिज़ाइन जांच वाले शहर" : "Across your project regions"}</p>
          </div>

          <div className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] shadow-sm space-y-1">
            <p className="text-xs font-medium text-[var(--ink-2)]">{t.dashboard.kpiVerified}</p>
            <p className="text-2xl font-bold text-[var(--ink)] tabular-nums">
              {stats.verifiedBeatingBoth} / {stats.verifiedDesignsTotal}
            </p>
            <p className="text-[11px] text-[var(--ink-2)]">{language === "hi" ? "साधारण ईंट वाले घर से बेहतर" : "Options cooler & cheaper than standard brick"}</p>
          </div>
        </div>
      )}

      {/* Recent Projects List */}
      <section className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[var(--ink)]">{t.dashboard.recentProjectsTitle}</h2>
          <Link href="/projects" className="text-xs font-semibold text-[var(--link)] hover:underline">
            {language === "hi" ? "सभी प्रोजेक्ट्स देखें →" : "See all projects →"}
          </Link>
        </div>

        <div className="divide-y divide-[var(--line)]">
          {projects.slice(0, 5).map((proj) => (
            <div key={proj.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-[var(--ink)] truncate">{proj.name}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                      STATUS_STYLE[proj.status] || STATUS_STYLE.Draft
                    }`}
                  >
                    {proj.status}
                  </span>
                  <ConfidenceBadge tier={proj.confidence} />
                </div>
                <p className="text-xs text-[var(--ink-2)]">
                  {proj.clientName} · {proj.locationLabel} · {proj.dimensions.length_m}×{proj.dimensions.width_m}m
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Link
                  href={`/evaluate?project=${encodeURIComponent(proj.id)}&city=${encodeURIComponent(proj.city)}`}
                  className="px-3 py-1.5 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] hover:border-[var(--primary)] text-xs font-semibold text-[var(--ink)]"
                >
                  {language === "hi" ? "स्टूडियो में बदलें" : "Edit design"}
                </Link>
                <Link
                  href={`/reports?project=${encodeURIComponent(proj.id)}`}
                  className="px-3 py-1.5 rounded-[8px] bg-[var(--primary)]/10 text-[var(--primary)] hover:bg-[var(--primary)]/20 text-xs font-semibold"
                >
                  {language === "hi" ? "रिपोर्ट देखें" : "Open report"}
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Collapsible Advanced / Research Context */}
      {(mode === "expert" || showAdvanced) && (
        <section className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-4 space-y-2 text-xs text-[var(--ink-2)]">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="font-semibold text-[var(--ink)] inline-flex items-center gap-1.5"
          >
            <span>Advanced simulation summary</span>
            {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          <p>
            Backed by {stats.completedSimulations.toLocaleString("en-US")} EnergyPlus runs ({stats.hourlyRecordsMillions}M hourly climate records) across {stats.mediumConfidenceCount} Medium-confidence and {stats.lowConfidenceCount} Low-confidence cities.
          </p>
        </section>
      )}
    </div>
  );
}
