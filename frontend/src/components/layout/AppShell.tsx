"use client";

import React, { Suspense, useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PersistentDisclaimer } from "@/components/common/PersistentDisclaimer";
import { Navbar } from "@/components/layout/Navbar";
import { Sidebar } from "@/components/layout/Sidebar";
import { Footer } from "@/components/layout/Footer";
import { useAppContext } from "@/context/AppContext";
import { isAuthRoute, isProtectedRoute, sanitizeNextPath } from "@/lib/auth/authService";
import { LoadingCardState } from "@/components/common/StateFeedback";

function AppShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { hydrated, isAuthenticated } = useAppContext();

  const needsAuth = isProtectedRoute(pathname);
  const onAuthScreen = isAuthRoute(pathname);
  const isCleanStandalone =
    pathname?.startsWith("/share/") || pathname === "/onboarding" || onAuthScreen;

  useEffect(() => {
    if (!hydrated) return;
    if (needsAuth && !isAuthenticated) {
      const target = pathname || "/dashboard";
      router.replace(`/login?next=${encodeURIComponent(target)}`);
      return;
    }
    if (onAuthScreen && isAuthenticated && (pathname === "/login" || pathname === "/signup")) {
      const nextTarget = sanitizeNextPath(searchParams.get("next"));
      router.replace(nextTarget);
    }
  }, [hydrated, needsAuth, onAuthScreen, isAuthenticated, pathname, router, searchParams]);

  if (needsAuth && (!hydrated || !isAuthenticated)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] text-[var(--ink)] px-4">
        <div className="max-w-md w-full">
          <LoadingCardState message="Checking your workspace session..." />
        </div>
      </div>
    );
  }

  if (isCleanStandalone) {
    return (
      <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)]">
        <main className="flex-1 max-w-[1160px] w-full mx-auto px-4 sm:px-6 py-8 flex flex-col justify-center">
          {children}
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <PersistentDisclaimer />
      <Navbar />
      <div className="flex-1 flex w-full min-w-0">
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

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)]">
          <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 pt-6 pb-12">
            {children}
          </main>
        </div>
      }
    >
      <AppShellInner>{children}</AppShellInner>
    </Suspense>
  );
}
