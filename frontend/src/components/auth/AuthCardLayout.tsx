"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Globe, ShieldCheck } from "lucide-react";
import { useAppContext } from "@/context/AppContext";

interface AuthCardLayoutProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function AuthCardLayout({ title, subtitle, children, footer }: AuthCardLayoutProps) {
  const { language, toggleLanguage } = useAppContext();
  const hi = language === "hi";

  return (
    <div className="w-full max-w-md mx-auto space-y-5 py-4">
      <div className="flex items-center justify-between text-xs">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-2)] hover:text-[var(--ink)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{hi ? "मुख्य पृष्ठ पर जाएं" : "Back to home"}</span>
        </Link>

        <button
          type="button"
          onClick={toggleLanguage}
          aria-label="Switch language (English / Hindi)"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] border border-[var(--line)] bg-[var(--surface)] text-xs font-semibold text-[var(--ink)] hover:border-[var(--primary)]"
        >
          <Globe className="w-3.5 h-3.5 text-[var(--primary)]" aria-hidden="true" />
          <span>{hi ? "हिं / EN" : "EN / हिं"}</span>
        </button>
      </div>

      <section className="p-6 sm:p-8 rounded-[14px] border border-[var(--line)] bg-[var(--surface)] shadow-sm space-y-6">
        <div className="space-y-3 text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-[12px] bg-[#0F6E56] mx-auto">
            <svg viewBox="0 0 48 48" className="w-9 h-9" aria-hidden="true">
              <rect width="48" height="48" rx="12" fill="#0F6E56" />
              <circle cx="24" cy="24" r="14" fill="none" stroke="#fff" strokeWidth="3" />
              <g transform="rotate(45 24 24)">
                <polygon points="24,13 28,24 24,35 20,24" fill="#fff" />
              </g>
              <circle cx="24" cy="24" r="2" fill="#0F6E56" />
            </svg>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
              ClimateCompass
            </p>
            <h1 className="text-2xl font-semibold text-[var(--ink)]">{title}</h1>
            <p className="text-sm text-[var(--ink-2)]">{subtitle}</p>
          </div>
        </div>

        {children}

        {footer && <div className="pt-4 border-t border-[var(--line)] text-center text-xs">{footer}</div>}
      </section>

      <p className="text-[11px] text-center text-[var(--ink-2)] flex items-center justify-center gap-1.5">
        <ShieldCheck className="w-3.5 h-3.5 text-[var(--primary)] shrink-0" aria-hidden="true" />
        <span>
          {hi
            ? "पासवर्ड सुरक्षित हैश के साथ सहेजे जाते हैं और URL में कभी नहीं दिखते।"
            : "Protected with salted password checks and session timeout."}
        </span>
      </p>
    </div>
  );
}
