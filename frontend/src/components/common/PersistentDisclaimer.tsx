"use client";

import React, { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { X, Info } from "lucide-react";

export const PersistentDisclaimer: React.FC = () => {
  const pathname = usePathname();
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    try {
      const isDismissed = sessionStorage.getItem("simulation_banner_dismissed");
      if (!isDismissed) {
        setDismissed(false);
      }
    } catch {
      setDismissed(false);
    }
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem("simulation_banner_dismissed", "true");
    } catch {}
  };

  if (pathname === "/" || dismissed) return null;

  return (
    <aside
      aria-label="Planning Guide Notice"
      className="w-full bg-[var(--surface-2)] border-b border-[var(--line)] text-[var(--ink)] text-xs px-4 py-2 transition z-40"
    >
      <div className="max-w-[1280px] mx-auto flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Info className="w-4 h-4 text-[var(--primary)] shrink-0" />
          <span className="text-[var(--ink-2)]">
            Results are computer estimates to help you compare home designs, not exact site measurements or contractor quotes.
          </span>
        </div>

        <button
          onClick={handleDismiss}
          className="text-[var(--ink-2)] hover:text-[var(--ink)] p-1 rounded transition shrink-0 ml-4"
          title="Dismiss notice"
          aria-label="Dismiss notice"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
};
