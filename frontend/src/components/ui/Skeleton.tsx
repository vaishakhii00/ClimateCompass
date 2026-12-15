"use client";

import React from "react";
import { Loader2 } from "lucide-react";

export function SkeletonBlock({ className = "h-4 w-full" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)]/60 ${className}`}
    />
  );
}

export function KpiCardSkeleton() {
  return (
    <div className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] space-y-3">
      <SkeletonBlock className="h-3.5 w-28" />
      <SkeletonBlock className="h-8 w-20" />
      <SkeletonBlock className="h-3 w-36" />
    </div>
  );
}

export function TableRowsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading table rows">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="flex items-center justify-between gap-4 p-4 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)]"
        >
          <div className="space-y-2 flex-1">
            <SkeletonBlock className="h-4 w-48" />
            <SkeletonBlock className="h-3 w-32" />
          </div>
          <SkeletonBlock className="h-6 w-20 rounded-full" />
          <SkeletonBlock className="h-8 w-24" />
        </div>
      ))}
    </div>
  );
}

export function SimulationProgressBar({
  progress,
  stageLabel,
  subtitle,
}: {
  progress: number;
  stageLabel: string;
  subtitle?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));
  return (
    <div
      role="status"
      aria-live="polite"
      className="p-4 rounded-[var(--radius)] border border-[var(--primary)]/30 bg-[var(--primary)]/5 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
          <Loader2 className="w-4 h-4 text-[var(--primary)] animate-spin" aria-hidden="true" />
          <span>{stageLabel}</span>
        </div>
        <span className="text-xs font-mono font-semibold text-[var(--primary)] tabular-nums">
          {clamped}%
        </span>
      </div>
      <div className="w-full h-2 rounded-full bg-[var(--surface-2)] overflow-hidden">
        <div
          className="h-full bg-[var(--primary)] transition-all duration-300"
          style={{ width: `${clamped}%` }}
        />
      </div>
      {subtitle && <p className="text-xs text-[var(--ink-2)]">{subtitle}</p>}
    </div>
  );
}
