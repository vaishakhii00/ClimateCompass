"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FolderKanban,
  Box,
  FileBarChart2,
  Users,
  HelpCircle,
  CreditCard,
  Settings,
  Compass,
  MapPin,
  ClipboardList,
  Layers,
  Sparkles,
  Activity,
  Info,
  RefreshCw,
  X,
  Building2,
} from "lucide-react";
import { useAppContext } from "@/context/AppContext";

export function Sidebar() {
  const pathname = usePathname();
  const { t, company, activeRole, apiHealth, refreshApiHealth, sidebarOpen, setSidebarOpen } = useAppContext();

  const workspaceNav = [
    { label: t.nav.dashboard, href: "/dashboard", icon: LayoutDashboard },
    { label: t.nav.projects, href: "/projects", icon: FolderKanban },
    { label: t.nav.designStudio, href: "/evaluate", icon: Box },
    { label: t.nav.reports, href: "/reports", icon: FileBarChart2 },
    { label: t.nav.team, href: "/team", icon: Users },
    { label: t.nav.help, href: "/help", icon: HelpCircle },
    { label: t.nav.billing, href: "/billing", icon: CreditCard },
    { label: t.nav.settings, href: "/settings", icon: Settings },
  ];

  const researchNav = [
    { label: t.nav.overview, href: "/", icon: Compass },
    { label: t.nav.climateExplorer, href: "/cities", icon: MapPin },
    { label: t.nav.survey, href: "/recommender", icon: ClipboardList },
    { label: t.nav.materials, href: "/materials", icon: Layers },
    { label: t.nav.pareto, href: "/pareto", icon: Layers },
    { label: t.nav.explain, href: "/explain", icon: Sparkles },
    { label: t.nav.models, href: "/models", icon: Activity },
    { label: t.nav.about, href: "/about", icon: Info },
  ];

  const renderLinks = (items: typeof workspaceNav) =>
    items.map((item) => {
      const Icon = item.icon;
      const isActive =
        item.href === "/" ? pathname === "/" : pathname === item.href || pathname?.startsWith(`${item.href}/`);
      return (
        <Link
          key={item.href}
          href={item.href}
          onClick={() => setSidebarOpen(false)}
          aria-current={isActive ? "page" : undefined}
          className={`flex items-center gap-2.5 px-3 py-2 min-h-[40px] rounded-[8px] text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
            isActive
              ? "bg-[var(--primary)] text-[var(--primary-contrast)] shadow-sm"
              : "text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)]"
          }`}
        >
          <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{item.label}</span>
        </Link>
      );
    });

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between p-4 gap-5 overflow-y-auto">
      <div className="space-y-5">
        {/* Active Company Card */}
        <div className="p-3 rounded-[10px] border border-[var(--line)] bg-[var(--surface-2)]/70 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-[8px] flex items-center justify-center text-white text-xs font-bold shrink-0"
              style={{ backgroundColor: company.primaryColor || "#0F766E" }}
              aria-hidden="true"
            >
              {company.logoDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={company.logoDataUrl} alt="" className="w-full h-full object-cover rounded-[8px]" />
              ) : (
                company.logoText || <Building2 className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[var(--ink)] truncate">{company.companyName}</p>
              <p className="text-[11px] text-[var(--ink-2)] truncate">
                Role: <span className="font-semibold text-[var(--primary)]">{activeRole}</span>
              </p>
            </div>
          </div>
          <Link
            href="/onboarding"
            onClick={() => setSidebarOpen(false)}
            className="text-[11px] font-semibold text-[var(--link)] hover:underline shrink-0"
            title={t.topbar.onboardingBtn}
          >
            Setup
          </Link>
        </div>

        {/* Workspace Group */}
        <div className="space-y-1.5">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-2)]">
            {t.nav.workspaceGroup}
          </p>
          <nav className="space-y-1" aria-label="Workspace Navigation">
            {renderLinks(workspaceNav)}
          </nav>
        </div>

        {/* Research & Climate Engine Group */}
        <div className="space-y-1.5 pt-3 border-t border-[var(--line)]">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-2)]">
            {t.nav.researchGroup}
          </p>
          <nav className="space-y-1" aria-label="Research Engine Navigation">
            {renderLinks(researchNav)}
          </nav>
        </div>
      </div>

      {/* Live API Status Footer */}
      <div className="p-3 rounded-[10px] border border-[var(--line)] bg-[var(--surface-2)]/60 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)]">
            <span
              className={`w-2 h-2 rounded-full ${
                apiHealth.reachable ? "bg-[var(--good)]" : "bg-[var(--warn)]"
              }`}
            />
            {apiHealth.reachable ? t.topbar.apiConnected : t.topbar.apiOffline}
          </span>
          <button
            type="button"
            onClick={() => refreshApiHealth()}
            className="p-1.5 rounded-[6px] text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            title={t.topbar.retryApi}
            aria-label={t.topbar.retryApi}
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
        <p className="text-[11px] text-[var(--ink-2)] leading-snug">
          {apiHealth.reachable
            ? `${apiHealth.cachedArtifactsCount} SHA-256 artifacts loaded (FastAPI v${apiHealth.version})`
            : "Using deterministic precomputed fallback JSON until Person 1 API (:8000) is reachable."}
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        aria-label="Primary Workspace Sidebar"
        className="hidden lg:block w-64 shrink-0 border-r border-[var(--line)] bg-[var(--surface)] sticky top-16 h-[calc(100vh-64px)]"
      >
        {sidebarContent}
      </aside>

      {/* Mobile / Tablet Slide-over Sidebar */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace Menu"
        >
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <div className="fixed top-0 left-0 bottom-0 w-72 bg-[var(--surface)] border-r border-[var(--line)] shadow-xl z-10 flex flex-col">
            <div className="flex items-center justify-between px-4 h-16 border-b border-[var(--line)]">
              <span className="font-bold text-sm text-[var(--ink)]">ClimateCompass B2B</span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close workspace menu"
                className="p-2 rounded-[8px] text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{sidebarContent}</div>
          </div>
        </div>
      )}
    </>
  );
}
