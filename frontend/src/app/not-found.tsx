"use client";

import React from "react";
import Link from "next/link";
import { Compass, ArrowLeft, FolderKanban } from "lucide-react";
import { useAppContext } from "@/context/AppContext";

export default function NotFoundPage() {
  const { t } = useAppContext();

  return (
    <div className="min-h-[60vh] flex items-center justify-center py-12">
      <div className="max-w-md w-full p-8 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] text-center space-y-5 shadow-sm">
        <div className="w-12 h-12 mx-auto rounded-full bg-[var(--surface-2)] border border-[var(--line)] flex items-center justify-center text-[var(--primary)]">
          <Compass className="w-6 h-6" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <p className="text-xs font-mono uppercase tracking-widest text-[var(--ink-2)]">404</p>
          <h1 className="text-2xl font-semibold text-[var(--ink)]">{t.states.notFoundTitle}</h1>
          <p className="text-sm text-[var(--ink-2)] leading-relaxed">{t.states.notFoundBody}</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/dashboard"
            className="min-h-[42px] px-4 py-2 rounded-[8px] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold inline-flex items-center gap-2 hover:opacity-90"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{t.states.backToDashboard}</span>
          </Link>
          <Link
            href="/projects"
            className="min-h-[42px] px-4 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-[var(--ink)] text-xs font-semibold inline-flex items-center gap-2 hover:border-[var(--primary)]"
          >
            <FolderKanban className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
            <span>{t.nav.projects}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
