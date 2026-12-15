"use client";

import React, { Suspense, useMemo } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { useAppContext } from "@/context/AppContext";
import { getProjectByShareToken } from "@/lib/api/mock_b2b";
import { ReportDashboardView } from "@/components/reports/ReportDashboardView";
import { LoadingCardState } from "@/components/common/StateFeedback";

function ShareReportContent() {
  const params = useParams<{ token: string }>();
  const { projects, company, hydrated } = useAppContext();

  const project = useMemo(() => {
    const token = params?.token || "";
    return projects.find((p) => p.shareToken === token) || getProjectByShareToken(token);
  }, [params?.token, projects]);

  if (!hydrated || !project) {
    return <LoadingCardState message="Loading client report..." />;
  }

  return (
    <div className="space-y-6">
      <div className="p-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface)] flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-2 text-[var(--ink-2)]">
          <ShieldCheck className="w-4 h-4 text-[var(--primary)]" />
          <span>
            Read-only Client Report View · Shared by <strong>{company.companyName}</strong>
          </span>
        </span>
        <Link href="/reports" className="text-[var(--link)] font-semibold hover:underline">
          Workspace View →
        </Link>
      </div>

      <ReportDashboardView project={project} company={company} isPublicClientView />
    </div>
  );
}

export default function PublicShareReportPage() {
  return (
    <Suspense fallback={<LoadingCardState message="Loading client report..." />}>
      <ShareReportContent />
    </Suspense>
  );
}
