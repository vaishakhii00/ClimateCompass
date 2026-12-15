"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { PersistentDisclaimer } from "@/components/common/PersistentDisclaimer";
import { Navbar } from "@/components/layout/Navbar";
import { Sidebar } from "@/components/layout/Sidebar";
import { Footer } from "@/components/layout/Footer";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isCleanPublicRoute = pathname?.startsWith("/share/") || pathname === "/onboarding";

  if (isCleanPublicRoute) {
    return (
      <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)]">
        <main className="flex-1 max-w-[1160px] w-full mx-auto px-4 sm:px-6 py-8">
          {children}
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <PersistentDisclaimer />
      <Navbar />
      <div className="flex-1 flex w-full">
        <Sidebar />
        <div className="flex-1 min-w-0 flex flex-col">
          <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 pt-6 pb-12 relative z-10">
            {children}
          </main>
          <Footer />
        </div>
      </div>
    </div>
  );
}
