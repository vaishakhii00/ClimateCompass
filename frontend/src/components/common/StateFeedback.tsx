"use client";

import React from "react";
import { AlertCircle, RefreshCw, Loader2 } from "lucide-react";

interface LoadingCardStateProps {
  message?: string;
  subtext?: string;
  skeletonCount?: number;
}

export const LoadingCardState: React.FC<LoadingCardStateProps> = ({
  message = "Loading climate data...",
  subtext = "Preparing temperature, comfort, and energy estimates.",
  skeletonCount = 3,
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] p-5 space-y-4"
    >
      <div className="flex items-center gap-3">
        <Loader2 className="w-5 h-5 text-[var(--primary)] animate-spin motion-reduce:animate-none shrink-0" aria-hidden="true" />
        <div>
          <p className="text-sm font-semibold text-[var(--ink)]">{message}</p>
          {subtext && <p className="text-xs text-[var(--ink-2)]">{subtext}</p>}
        </div>
      </div>

      {/* Progress bar respecting prefers-reduced-motion */}
      <div className="w-full h-1.5 rounded-full bg-[var(--surface-2)] overflow-hidden">
        <div className="h-full w-2/3 bg-[var(--primary)] rounded-full animate-pulse motion-reduce:animate-none" />
      </div>

      {/* Skeleton cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {Array.from({ length: skeletonCount }).map((_, idx) => (
          <div
            key={idx}
            className="h-16 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] p-3 space-y-2 animate-pulse motion-reduce:animate-none"
          >
            <div className="h-2.5 w-20 rounded bg-[var(--line)]" />
            <div className="h-4 w-12 rounded bg-[var(--line)]" />
          </div>
        ))}
      </div>
    </div>
  );
};

interface ErrorEmptyStateProps {
  title: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}

export const ErrorEmptyState: React.FC<ErrorEmptyStateProps> = ({
  title,
  message,
  onRetry,
  retryLabel = "Retry",
}) => {
  return (
    <div
      role="alert"
      className="rounded-[var(--radius)] border border-[var(--warn)]/40 bg-[var(--surface-2)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-[var(--warn)] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <p className="text-sm font-semibold text-[var(--ink)]">{title}</p>
          <p className="text-xs text-[var(--ink-2)] leading-relaxed">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-[44px] px-4 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--primary)] text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1.5 shrink-0 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{retryLabel}</span>
        </button>
      )}
    </div>
  );
};
