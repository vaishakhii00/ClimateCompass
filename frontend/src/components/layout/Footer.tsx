"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Compass } from "lucide-react";

export const Footer: React.FC = () => {
  const [year, setYear] = useState<number | null>(null);

  useEffect(() => {
    setYear(new Date().getFullYear());
  }, []);

  return (
    <footer className="w-full border-t border-[var(--line)] bg-[var(--surface-2)] text-[var(--ink-2)] text-xs py-8 mt-10 no-print">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-2.5">
            <div className="flex items-center space-x-2">
              <div className="p-1 rounded-[6px] bg-[var(--primary)] text-[var(--primary-contrast)]">
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              </div>
              <span className="font-bold text-sm text-[var(--ink)] tracking-tight">
                ClimateCompass
              </span>
            </div>
            <p className="text-[var(--ink-2)] leading-relaxed text-[13px]">
              Navigate your design choices, city by city. Free passive home design explorer built to help Indian households stay cooler in summer, warmer in winter, and save energy.
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="font-semibold text-xs text-[var(--ink)]">Core Tools</h3>
            <ul className="space-y-1.5 text-[13px]">
              <li>
                <Link href="/" className="hover:text-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded transition">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/evaluate" className="hover:text-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded transition">
                  Design Studio (3D)
                </Link>
              </li>
              <li>
                <Link href="/cities" className="hover:text-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded transition">
                  Climate Explorer (30 Cities)
                </Link>
              </li>
              <li>
                <Link href="/materials" className="hover:text-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded transition">
                  Materials &amp; Options
                </Link>
              </li>
              <li>
                <Link href="/recommender" className="hover:text-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded transition">
                  15-Question Survey
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <h3 className="font-semibold text-xs text-[var(--ink)]">Research &amp; Methodology</h3>
            <ul className="space-y-1.5 text-[13px]">
              <li>
                <Link href="/about" className="hover:text-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded transition">
                  About &amp; Methodology
                </Link>
              </li>
              <li>
                <Link href="/pareto" className="hover:text-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded transition">
                  Trade-offs Explorer
                </Link>
              </li>
              <li>
                <Link href="/explain" className="hover:text-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded transition">
                  Why It Works (Drivers)
                </Link>
              </li>
              <li>
                <Link href="/models" className="hover:text-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded transition">
                  Research Models
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <h3 className="font-semibold text-xs text-[var(--ink)]">Notice</h3>
            <p className="text-[13px] leading-relaxed text-[var(--ink-2)]">
              Results are computer estimates to help you compare home designs, not exact site measurements or contractor quotes.
            </p>
            <div className="pt-1 text-[12px] text-[var(--ink-2)]">
              © {year ? `${year} ` : ""}ClimateCompass
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
