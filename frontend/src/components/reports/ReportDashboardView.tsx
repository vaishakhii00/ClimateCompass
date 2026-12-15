"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
} from "recharts";
import {
  Download,
  Share2,
  Check,
  AlertTriangle,
  Building2,
  ShieldCheck,
  Sparkles,
  ExternalLink,
  MessageSquare,
} from "lucide-react";
import { useAppContext } from "@/context/AppContext";
import { evaluateProfileWithApi } from "@/lib/api/client";
import { downloadBuilderPdf } from "@/lib/api";
import { submitFeedback } from "@/lib/api/mock_b2b";
import { getCityBaselines } from "@/lib/metrics";
import {
  buildMaterialBreakdown,
  buildMonthlyChartSeries,
  computeDemoRoi,
} from "@/lib/api/roi";
import { EvaluationPackagesResponse, PassivePackage } from "@/types";
import { CompanyBranding, ProjectRecord } from "@/types/b2b";
import { ConfidenceBadge } from "@/components/common/ConfidenceBadge";
import { LoadingCardState, ErrorEmptyState } from "@/components/common/StateFeedback";

interface ReportDashboardViewProps {
  project: ProjectRecord;
  company: CompanyBranding;
  isPublicClientView?: boolean;
}

export function ReportDashboardView({
  project,
  company,
  isPublicClientView = false,
}: ReportDashboardViewProps) {
  const { mode } = useAppContext();

  const [evalRes, setEvalRes] = useState<EvaluationPackagesResponse | null>(null);
  const [dataSource, setDataSource] = useState<string>("loading");
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedPkgKey, setSelectedPkgKey] = useState<"budget" | "balanced" | "best_comfort">("balanced");
  const [includeDemoRoi, setIncludeDemoRoi] = useState<boolean>(false);
  const [includeDemoIndoor, setIncludeDemoIndoor] = useState<boolean>(false);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);
  const [pdfBusy, setPdfBusy] = useState<boolean>(false);

  // Client feedback state
  const [rating, setRating] = useState<number>(5);
  const [nps, setNps] = useState<number>(9);
  const [comment, setComment] = useState<string>("");
  const [feedbackSent, setFeedbackSent] = useState<boolean>(false);

  const loadReportData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await evaluateProfileWithApi({
        city: project.city,
        building_type: "shelter_v1",
        usually_feel: "too hot",
        hours_occupied: 24,
        has_cooling: "AC",
        summer_clothing: "light",
        winter_clothing: "normal",
        priority: "balanced",
        future_climate: false,
      });
      setEvalRes(res.data);
      setDataSource(res.source);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load report packages");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReportData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.city, project.id]);

  const baselines = useMemo(() => getCityBaselines(project.city), [project.city]);

  const activePkg: PassivePackage | null = useMemo(() => {
    if (!evalRes) return null;
    return evalRes.packages[selectedPkgKey];
  }, [evalRes, selectedPkgKey]);

  const monthlySeries = useMemo(() => {
    if (!activePkg) return [];
    return buildMonthlyChartSeries(project.city, activePkg, includeDemoIndoor);
  }, [project.city, activePkg, includeDemoIndoor]);

  const materialRows = useMemo(() => {
    if (!activePkg) return [];
    return buildMaterialBreakdown(
      project.city,
      activePkg,
      project.dimensions,
      baselines.r2.energy_kwh_per_m2_yr,
      includeDemoRoi
    );
  }, [project.city, activePkg, project.dimensions, baselines.r2.energy_kwh_per_m2_yr, includeDemoRoi]);

  const comparisonBarData = useMemo(() => {
    if (!evalRes) return [];
    return [
      {
        name: "R1 Lightweight",
        discomfortPct: baselines.r1.discomfort_ml_pct,
        energyKwh: baselines.r1.energy_kwh_per_m2_yr,
      },
      {
        name: "R2 Conventional",
        discomfortPct: baselines.r2.discomfort_ml_pct,
        energyKwh: baselines.r2.energy_kwh_per_m2_yr,
      },
      {
        name: "Budget (Min O2)",
        discomfortPct: evalRes.packages.budget.discomfort_pct,
        energyKwh: evalRes.packages.budget.annual_energy_kwh_per_m2,
      },
      {
        name: "Balanced (Knee)",
        discomfortPct: evalRes.packages.balanced.discomfort_pct,
        energyKwh: evalRes.packages.balanced.annual_energy_kwh_per_m2,
      },
      {
        name: "Best Comfort",
        discomfortPct: evalRes.packages.best_comfort.discomfort_pct,
        energyKwh: evalRes.packages.best_comfort.annual_energy_kwh_per_m2,
      },
    ];
  }, [evalRes, baselines]);

  const handleCopyShareLink = () => {
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}/share/${encodeURIComponent(project.shareToken)}`;
    navigator.clipboard?.writeText(url).then(() => {
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    });
  };

  const handleExportPdf = async () => {
    if (!activePkg) return;
    setPdfBusy(true);
    try {
      await downloadBuilderPdf(
        {
          ...activePkg,
          city: project.city,
          company_name: company.companyName,
          client_name: project.clientName,
          project_name: project.name,
        },
        {
          city: project.city,
          building_type: project.template,
        },
        "en"
      );
    } finally {
      setPdfBusy(false);
    }
  };

  const handleSendFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    submitFeedback({
      projectId: project.id,
      shareToken: project.shareToken,
      rating,
      npsScore: nps,
      comment: comment.trim(),
      submittedBy: isPublicClientView ? project.clientName : company.companyName,
    });
    setFeedbackSent(true);
  };

  if (loading) {
    return <LoadingCardState message="Compiling climate report and passive packages..." />;
  }

  if (error || !evalRes || !activePkg) {
    return (
      <ErrorEmptyState
        title="Could not load report data"
        message={error || "Evaluation packages unavailable."}
        onRetry={loadReportData}
      />
    );
  }

  const roiInfo = computeDemoRoi(
    activePkg,
    baselines.r2.energy_kwh_per_m2_yr,
    project.dimensions,
    includeDemoRoi
  );

  return (
    <div className="space-y-7 pb-10">
      {/* Branded Report Header */}
      <header
        className="p-6 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-5"
        style={{ borderTopWidth: "4px", borderTopColor: company.primaryColor || "#0F766E" }}
      >
        <div className="flex items-start gap-4">
          <div
            className="w-12 h-12 rounded-[10px] flex items-center justify-center text-white font-bold text-sm shrink-0"
            style={{ backgroundColor: company.primaryColor || "#0F766E" }}
          >
            {company.logoDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={company.logoDataUrl} alt={`${company.companyName} logo`} className="w-full h-full object-cover rounded-[10px]" />
            ) : (
              company.logoText || <Building2 className="w-6 h-6" />
            )}
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
                {company.companyName}
              </span>
              <ConfidenceBadge tier={project.confidence} />
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink-2)]">
                {activePkg.badge}
              </span>
            </div>
            <h1 className="text-2xl font-semibold text-[var(--ink)]">{project.name}</h1>
            <p className="text-xs text-[var(--ink-2)]">
              Prepared for <strong>{project.clientName}</strong> · {project.locationLabel} · {project.dimensions.length_m}×{project.dimensions.width_m}m ({project.dimensions.floors}F)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {!isPublicClientView && (
            <>
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="min-h-[40px] px-3.5 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] hover:border-[var(--primary)] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                {copiedShare ? <Check className="w-4 h-4 text-[var(--good)]" /> : <Share2 className="w-4 h-4 text-[var(--primary)]" />}
                <span>{copiedShare ? "Share Link Copied" : "Copy Client Share Link"}</span>
              </button>

              <Link
                href={`/share/${encodeURIComponent(project.shareToken)}`}
                className="min-h-[40px] px-3.5 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--primary)] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <span>Preview Client View</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </>
          )}

          <button
            type="button"
            disabled={pdfBusy}
            onClick={handleExportPdf}
            className="min-h-[40px] px-4 py-2 rounded-[8px] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm hover:opacity-90 disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            <span>{pdfBusy ? "Generating PDF..." : "Export PDF Report"}</span>
          </button>
        </div>
      </header>

      {/* Honest Data-Quality & Demo Preview Toggles */}
      <div className="p-4 rounded-[10px] border border-[var(--line)] bg-[var(--surface)] flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
        <div className="flex items-start gap-2.5 text-[var(--ink-2)]">
          {project.confidence === "Medium" ? (
            <ShieldCheck className="w-4 h-4 text-[var(--good)] shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-[var(--warn)] shrink-0 mt-0.5" />
          )}
          <span>
            <strong>Confidence ({project.confidence}):</strong> {evalRes.confidence_reason} Source: <code>{dataSource}</code>.
          </span>
        </div>

        {!isPublicClientView && (
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={includeDemoIndoor}
                onChange={(e) => setIncludeDemoIndoor(e.target.checked)}
              />
              <span>Preview indicative monthly indoor curves (Mock TODO)</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={includeDemoRoi}
                onChange={(e) => setIncludeDemoRoi(e.target.checked)}
              />
              <span>Preview indicative ROI &amp; DSR rates (Mock TODO)</span>
            </label>
          </div>
        )}
      </div>

      {/* 3 Packages Selector (Budget, Balanced, Best-comfort) */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[var(--ink)]">Recommended Passive Packages</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(
            [
              { key: "budget", label: "Budget (Lowest Energy)", pkg: evalRes.packages.budget },
              { key: "balanced", label: "Balanced (Knee Point)", pkg: evalRes.packages.balanced },
              { key: "best_comfort", label: "Best-comfort (Lowest Discomfort)", pkg: evalRes.packages.best_comfort },
            ] as const
          ).map(({ key, label, pkg }) => {
            const active = selectedPkgKey === key;
            const cardRoi = computeDemoRoi(
              pkg,
              baselines.r2.energy_kwh_per_m2_yr,
              project.dimensions,
              includeDemoRoi
            );
            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedPkgKey(key)}
                aria-pressed={active}
                className={`text-left p-5 rounded-[var(--radius)] border transition space-y-3 ${
                  active
                    ? "border-[var(--primary)] bg-[var(--primary)]/5 ring-1 ring-[var(--primary)]"
                    : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--primary)]/50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--ink)]">{label}</span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[var(--primary)]/15 text-[var(--primary)] tabular-nums">
                    Fit {pkg.comfort_fit_score}/100
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <p className="text-[11px] text-[var(--ink-2)]">Discomfort Hours</p>
                    <p className="text-base font-bold text-[var(--ink)] tabular-nums">{pkg.discomfort_pct}%</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[var(--ink-2)]">HVAC Demand</p>
                    <p className="text-base font-bold text-[var(--ink)] tabular-nums">{pkg.annual_energy_kwh_per_m2} kWh/m²</p>
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--line)] text-[11px] text-[var(--ink-2)] space-y-0.5">
                  {cardRoi.status === "DEMO_ESTIMATE" ? (
                    <>
                      <p className="font-semibold text-[var(--ink)]">
                        Est. Capex (Mock DSR): INR {cardRoi.capexMinInr?.toLocaleString("en-IN")} – {cardRoi.capexMaxInr?.toLocaleString("en-IN")}
                      </p>
                      <p>Est. Payback: ~{cardRoi.paybackYears} yrs</p>
                    </>
                  ) : (
                    <p className="text-[var(--warn)] font-medium">
                      Cost &amp; ROI: Unpopulated in CPWD DSR (D-025)
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Top KPI Summary Cards for Selected Package */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)]">
          <p className="text-xs text-[var(--ink-2)]">Comfort Fit Score</p>
          <p className="text-2xl font-bold text-[var(--primary)] tabular-nums">{activePkg.comfort_fit_score} / 100</p>
          <p className="text-[11px] text-[var(--ink-2)]">+{activePkg.comfort_gain_vs_baseline_pts} pp vs R2 baseline</p>
        </div>

        <div className="p-4 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)]">
          <p className="text-xs text-[var(--ink-2)]">Annual Discomfort Hours</p>
          <p className="text-2xl font-bold text-[var(--ink)] tabular-nums">
            {(activePkg.annual_discomfort_hours ?? Math.round((activePkg.discomfort_pct / 100) * 8760)).toLocaleString("en-US")} h
          </p>
          <p className="text-[11px] text-[var(--ink-2)]">of {(activePkg.hours_scored ?? 8760).toLocaleString("en-US")} hrs/yr</p>
        </div>

        <div className="p-4 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)]">
          <p className="text-xs text-[var(--ink-2)]">HVAC Energy Reduction</p>
          <p className="text-2xl font-bold text-[var(--good)] tabular-nums">{activePkg.energy_reduction_pct}%</p>
          <p className="text-[11px] text-[var(--ink-2)]">
            {activePkg.annual_energy_kwh_per_m2} vs {baselines.r2.energy_kwh_per_m2_yr.toFixed(1)} kWh/m²/yr
          </p>
        </div>

        <div className="p-4 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)]">
          <p className="text-xs text-[var(--ink-2)]">ROI &amp; Payback</p>
          <p className="text-2xl font-bold text-[var(--ink)] tabular-nums">
            {roiInfo.paybackYears ? `${roiInfo.paybackYears} yrs` : "N/A"}
          </p>
          <p className="text-[11px] text-[var(--ink-2)]">
            {roiInfo.annualElectricitySavingsInr
              ? `~INR ${roiInfo.annualElectricitySavingsInr.toLocaleString("en-IN")}/yr saved (Mock)`
              : "Awaiting CPWD DSR rates"}
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Temperature Chart */}
        <div className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-[var(--ink)]">
              Monthly Outdoor &amp; Indoor Temperature Profile (°C)
            </h3>
            <p className="text-xs text-[var(--ink-2)]">
              {includeDemoIndoor
                ? "EPW outdoor mean (°C) with indicative mocked indoor curves (// TODO: Person 1 hourly EnergyPlus export)."
                : "Verified EPW outdoor dry-bulb means (°C). Enable indicative indoor preview above for mocked indoor curves."}
            </p>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlySeries}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.35} />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} unit="°C" />
                <RechartsTooltip />
                <Legend />
                <Line type="monotone" dataKey="outdoorTa" name="Outdoor EPW (°C)" stroke="#0369A1" strokeWidth={2} />
                {includeDemoIndoor && (
                  <>
                    <Line type="monotone" dataKey="baselineIndoorEst" name="Baseline Indoor (Mock)" stroke="#C2410C" strokeDasharray="4 4" strokeWidth={2} />
                    <Line type="monotone" dataKey="optimizedIndoorEst" name="Optimized Indoor (Mock)" stroke="#15803D" strokeWidth={2.5} />
                  </>
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Baseline vs Packages Bar Chart */}
        <div className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-[var(--ink)]">
              Baseline (R1 / R2) vs. Optimized Packages
            </h3>
            <p className="text-xs text-[var(--ink-2)]">
              Lower discomfort (%) and lower energy (kWh/m²/yr) indicate stronger passive performance.
            </p>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonBarData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.35} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <RechartsTooltip />
                <Legend />
                <Bar dataKey="discomfortPct" name="Discomfort (%)" fill="#0F766E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="energyKwh" name="Energy (kWh/m²/yr)" fill="#C2410C" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Material-Wise Breakdown Table */}
      <section className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-[var(--ink)] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--primary)]" />
              <span>Material-Wise Contribution to Savings &amp; Cost</span>
            </h3>
            <p className="text-xs text-[var(--ink-2)]">
              Relative impact shares computed from <code>shap_summary.json</code> for {project.city}.
            </p>
          </div>
          {mode === "expert" && (
            <span className="text-[11px] font-mono text-[var(--ink-2)]">Pareto ID: {activePkg.pareto_id}</span>
          )}
        </div>

        <div className="overflow-x-auto rounded-[8px] border border-[var(--line)]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--surface-2)] border-b border-[var(--line)] text-[var(--ink-2)]">
                <th className="py-2.5 px-3 font-semibold">Envelope Material / Measure</th>
                <th className="py-2.5 px-3 font-semibold text-right">SHAP Share</th>
                <th className="py-2.5 px-3 font-semibold text-right">Est. Energy Share</th>
                <th className="py-2.5 px-3 font-semibold text-right">Cost Estimate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {materialRows.map((row) => (
                <tr key={row.featureKey}>
                  <td className="py-2.5 px-3 font-medium text-[var(--ink)]">{row.materialLabel}</td>
                  <td className="py-2.5 px-3 text-right tabular-nums font-semibold">{row.shapSharePct}%</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">
                    -{row.estimatedEnergySavingKwhM2} kWh/m²/yr
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums">
                    {row.demoCostInr !== null ? (
                      <span className="font-semibold text-[var(--ink)]">
                        INR {row.demoCostInr.toLocaleString("en-IN")} (Mock)
                      </span>
                    ) : (
                      <span className="text-[var(--ink-2)]">{row.costNote}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Feedback & Satisfaction System */}
      <section className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] space-y-4 print:hidden">
        <h3 className="text-base font-semibold text-[var(--ink)] flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[var(--primary)]" />
          <span>Report Satisfaction &amp; Client Feedback</span>
        </h3>

        {feedbackSent ? (
          <div role="status" className="p-4 rounded-[8px] border border-[var(--good)]/30 bg-[var(--good)]/10 text-xs text-[var(--ink)]">
            Thank you! Feedback recorded ({rating}/5 stars, NPS {nps}/10).
          </div>
        ) : (
          <form onSubmit={handleSendFeedback} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--ink)]">
                Report Clarity Rating (1–5)
              </label>
              <div className="flex gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    className={`w-9 h-9 rounded-[6px] border text-xs font-bold ${
                      rating >= n
                        ? "bg-[var(--primary)] text-[var(--primary-contrast)] border-[var(--primary)]"
                        : "bg-[var(--surface-2)] text-[var(--ink-2)] border-[var(--line)]"
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="nps-slider" className="text-xs font-semibold text-[var(--ink)]">
                How likely are you to recommend this report? (NPS: {nps}/10)
              </label>
              <input
                id="nps-slider"
                type="range"
                min={0}
                max={10}
                value={nps}
                onChange={(e) => setNps(Number(e.target.value))}
                className="w-full accent-[var(--primary)]"
              />
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Optional client or reviewer comment..."
                className="flex-1 min-h-[38px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs text-[var(--ink)]"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-[8px] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold"
              >
                Submit
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
