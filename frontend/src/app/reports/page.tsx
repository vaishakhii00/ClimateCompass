"use client";

import React, { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAppContext } from "@/context/AppContext";
import { ReportDashboardView } from "@/components/reports/ReportDashboardView";
import { LoadingCardState } from "@/components/common/StateFeedback";

function ReportsContent() {
  const searchParams = useSearchParams();
  const { projects, company, hydrated } = useAppContext();
  const initialId = searchParams?.get("project") || "";
  const [selectedId, setSelectedId] = useState<string>(initialId);

  const activeProject = useMemo(() => {
    if (projects.length === 0) return null;
    return projects.find((p) => p.id === (selectedId || initialId)) || projects[0];
  }, [projects, selectedId, initialId]);

  if (!hydrated || !activeProject) {
    return <LoadingCardState message="Loading project reports..." />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-[10px] border border-[var(--line)] bg-[var(--surface)]">
        <label htmlFor="report-proj-select" className="text-xs font-semibold text-[var(--ink)]">
          Select Project Report:
        </label>
        <select
          id="report-proj-select"
          value={activeProject.id}
          onChange={(e) => setSelectedId(e.target.value)}
          className="min-h-[38px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs font-medium text-[var(--ink)]"
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.clientName} · {p.locationLabel})
            </option>
          ))}
        </select>
      </div>

      <ReportDashboardView project={activeProject} company={company} />
    </div>
  );
}

export default function ReportsPage() {
  return (
    <Suspense fallback={<LoadingCardState message="Loading reports..." />}>
      <ReportsContent />
    </Suspense>
  );
}
