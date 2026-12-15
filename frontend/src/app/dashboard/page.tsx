"use client";

import React from "react";
import Link from "next/link";
import {
  FolderKanban,
  Box,
  ClipboardList,
  FileBarChart2,
  ArrowRight,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  BookOpen,
} from "lucide-react";
import { useAppContext } from "@/context/AppContext";
import { getSiteStats } from "@/lib/stats";
import { GLOSSARY } from "@/lib/glossary";
import { GlossaryTip } from "@/components/ui/Tooltip";
import { KpiCardSkeleton } from "@/components/ui/Skeleton";
import { ConfidenceBadge } from "@/components/common/ConfidenceBadge";

const STATUS_STYLE: Record<string, string> = {
  Completed: "bg-[var(--good)]/10 text-[var(--good)] border-[var(--good)]/30",
  Simulating: "bg-[var(--cool)]/10 text-[var(--cool)] border-[var(--cool)]/30",
  Draft: "bg-[var(--surface-2)] text-[var(--ink-2)] border-[var(--line)]",
  Archived: "bg-[var(--warn)]/10 text-[var(--warn)] border-[var(--warn)]/30",
};

export default function DashboardPage() {
  const { mode, toggleMode, t, projects, company, activeRole, apiHealth, refreshApiHealth, hydrated } = useAppContext();
  const stats = getSiteStats();

  const glossaryKeys = [
    "uValue",
    "shgc",
    "thermalMass",
    "pmv",
    "adaptiveComfort",
    "coolingLoad",
  ] as const;

  return (
    <div className="space-y-8 pb-8">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--primary)]/10 text-[var(--primary)] border border-[var(--primary)]/20">
              {company.companyName} · {activeRole}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--surface-2)] text-[var(--ink-2)] border border-[var(--line)]">
              {mode === "beginner" ? t.topbar.beginnerMode : t.topbar.expertMode}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--ink)]">{t.dashboard.title}</h1>
          <p className="text-sm text-[var(--ink-2)]">
            {mode === "beginner" ? t.dashboard.subtitleBeginner : t.dashboard.subtitleExpert}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={toggleMode}
            className="min-h-[40px] px-3.5 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--primary)] text-xs font-semibold text-[var(--ink)] transition"
          >
            {mode === "beginner" ? `Switch to ${t.topbar.expertMode}` : `Switch to ${t.topbar.beginnerMode}`}
          </button>
          <Link
            href="/projects?create=1"
            className="min-h-[40px] px-4 py-2 rounded-[8px] bg-[var(--primary)] hover:opacity-90 text-[var(--primary-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{t.dashboard.newProjectCta}</span>
          </Link>
        </div>
      </div>

      {/* Mode Explanation Bar */}
      <div className="p-3.5 rounded-[10px] border border-[var(--line)] bg-[var(--surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-[var(--ink-2)]">
          {mode === "beginner" ? t.dashboard.modeBannerBeginner : t.dashboard.modeBannerExpert}
        </p>
        <Link
          href="/onboarding"
          className="text-xs font-semibold text-[var(--link)] hover:underline whitespace-nowrap"
        >
          {t.topbar.onboardingBtn} →
        </Link>
      </div>

      {/* KPI Grid */}
      {!hydrated ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCardSkeleton />
          <KpiCardSkeleton />
          <KpiCardSkeleton />
          <KpiCardSkeleton />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] shadow-sm space-y-1">
            <p className="text-xs font-medium text-[var(--ink-2)]">{t.dashboard.kpiProjects}</p>
            <p className="text-2xl font-bold text-[var(--ink)] tabular-nums">
              {projects.filter((p) => p.status !== "Archived").length}
            </p>
            <p className="text-[11px] text-[var(--ink-2)]">
              {projects.filter((p) => p.status === "Completed").length} completed · {projects.length} total
            </p>
          </div>

          <div className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] shadow-sm space-y-1">
            <p className="text-xs font-medium text-[var(--ink-2)]">{t.dashboard.kpiVerified}</p>
            <p className="text-2xl font-bold text-[var(--ink)] tabular-nums">
              {stats.verifiedBeatingBoth} / {stats.verifiedDesignsTotal}
            </p>
            <p className="text-[11px] text-[var(--ink-2)]">
              EnergyPlus designs beating R1 &amp; R2
            </p>
          </div>

          <div className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] shadow-sm space-y-1">
            <p className="text-xs font-medium text-[var(--ink-2)]">{t.dashboard.kpiCities}</p>
            <p className="text-2xl font-bold text-[var(--ink)] tabular-nums">{stats.totalCities}</p>
            <p className="text-[11px] text-[var(--ink-2)]">
              {stats.mediumConfidenceCount} Medium · {stats.lowConfidenceCount} Low confidence
            </p>
          </div>

          <div className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] shadow-sm space-y-1">
            <p className="text-xs font-medium text-[var(--ink-2)]">{t.dashboard.kpiSimulations}</p>
            <p className="text-2xl font-bold text-[var(--ink)] tabular-nums">
              {stats.completedSimulations.toLocaleString("en-US")}
            </p>
            <p className="text-[11px] text-[var(--ink-2)]">
              {stats.hourlyRecordsMillions}M hourly climate records
            </p>
          </div>
        </div>
      )}

      {/* Quick Launch Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Link
          href="/projects"
          className="p-4 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--primary)] transition flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <FolderKanban className="w-5 h-5 text-[var(--primary)] shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-[var(--ink)]">{t.nav.projects}</p>
              <p className="text-[11px] text-[var(--ink-2)]">Templates, versions &amp; compare</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-[var(--ink-2)]" aria-hidden="true" />
        </Link>

        <Link
          href="/evaluate"
          className="p-4 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--primary)] transition flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <Box className="w-5 h-5 text-[var(--primary)] shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-[var(--ink)]">{t.dashboard.openStudioCta}</p>
              <p className="text-[11px] text-[var(--ink-2)]">3D sun path, envelope &amp; materials</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-[var(--ink-2)]" aria-hidden="true" />
        </Link>

        <Link
          href="/recommender"
          className="p-4 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--primary)] transition flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <ClipboardList className="w-5 h-5 text-[var(--primary)] shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-[var(--ink)]">{t.dashboard.launchSurveyCta}</p>
              <p className="text-[11px] text-[var(--ink-2)]">15-question comfort intake</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-[var(--ink-2)]" aria-hidden="true" />
        </Link>

        <Link
          href="/reports"
          className="p-4 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--primary)] transition flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <FileBarChart2 className="w-5 h-5 text-[var(--primary)] shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-[var(--ink)]">{t.dashboard.viewReportsCta}</p>
              <p className="text-[11px] text-[var(--ink-2)]">Branded PDF &amp; shareable links</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-[var(--ink-2)]" aria-hidden="true" />
        </Link>
      </div>

      {/* Main Split: Recent Projects + Person 1 API Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-[var(--ink)]">{t.dashboard.recentProjectsTitle}</h2>
            <Link href="/projects" className="text-xs font-semibold text-[var(--link)] hover:underline">
              Manage all →
            </Link>
          </div>

          <div className="divide-y divide-[var(--line)]">
            {projects.slice(0, 4).map((proj) => (
              <div key={proj.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
                    {proj.clientName} · {proj.locationLabel} · {proj.dimensions.length_m}m × {proj.dimensions.width_m}m ({proj.dimensions.floors}F)
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href={`/evaluate?project=${encodeURIComponent(proj.id)}&city=${encodeURIComponent(proj.city)}`}
                    className="px-3 py-1.5 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] hover:border-[var(--primary)] text-xs font-semibold text-[var(--ink)]"
                  >
                    Studio
                  </Link>
                  <Link
                    href={`/reports?project=${encodeURIComponent(proj.id)}`}
                    className="px-3 py-1.5 rounded-[8px] bg-[var(--primary)]/10 text-[var(--primary)] hover:bg-[var(--primary)]/20 text-xs font-semibold"
                  >
                    Report
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Backend Health & Sync Card */}
        <div className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[var(--ink)]">{t.dashboard.apiStatusTitle}</h2>
            <button
              type="button"
              onClick={() => refreshApiHealth()}
              className="px-2.5 py-1.5 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] hover:border-[var(--primary)] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.topbar.retryApi}</span>
            </button>
          </div>

          <div
            className={`p-3.5 rounded-[10px] border flex items-start gap-2.5 ${
              apiHealth.reachable
                ? "border-[var(--good)]/30 bg-[var(--good)]/10"
                : "border-[var(--warn)]/30 bg-[var(--warn)]/10"
            }`}
          >
            {apiHealth.reachable ? (
              <CheckCircle2 className="w-4 h-4 text-[var(--good)] shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-[var(--warn)] shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div className="text-xs space-y-1">
              <p className="font-semibold text-[var(--ink)]">
                {apiHealth.reachable ? "FastAPI Service Healthy (Port 8000)" : "Offline Artifact Fallback Active"}
              </p>
              <p className="text-[var(--ink-2)]">
                {apiHealth.reachable
                  ? `${apiHealth.cachedArtifactsCount} verified SHA-256 JSON artifacts cached. Live EnergyPlus runtime: false (Decision D-021).`
                  : apiHealth.error || "Could not reach Person 1's FastAPI backend. Precomputed local artifacts remain active."}
              </p>
            </div>
          </div>

          {mode === "expert" && apiHealth.manifestChecksum && (
            <div className="p-3 rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)] text-[11px] font-mono text-[var(--ink-2)] break-all">
              Manifest SHA-256: {apiHealth.manifestChecksum}
            </div>
          )}
        </div>
      </div>

      {/* Building Physics Glossary Cards */}
      <section className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[var(--ink)]">{t.dashboard.glossaryTitle}</h2>
          </div>
          <Link href="/help" className="text-xs font-semibold text-[var(--link)] hover:underline">
            Help &amp; Guides →
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {glossaryKeys.map((key) => {
            const item = GLOSSARY[key];
            return (
              <div
                key={key}
                className="p-3.5 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]/50 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[var(--ink)]">{item.technicalName}</p>
                  <GlossaryTip termKey={key} />
                </div>
                <p className="text-xs text-[var(--ink-2)] leading-relaxed">{item.definition}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
