"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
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
  X,
  Building2,
  ChevronDown,
  ChevronUp,
  LogOut,
  LogIn,
} from "lucide-react";
import { useAppContext } from "@/context/AppContext";

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    t,
    mode,
    toggleMode,
    language,
    company,
    activeRole,
    apiHealth,
    sidebarOpen,
    setSidebarOpen,
    isAuthenticated,
    currentUser,
    logout,
  } = useAppContext();
  const [showResearch, setShowResearch] = useState(false);

  const handleLogout = () => {
    logout();
    setSidebarOpen(false);
    router.replace("/login");
  };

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
      <div className="space-y-4">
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
              <p className="text-[11px] text-[var(--ink-2)] truncate">{activeRole}</p>
            </div>
          </div>
          <Link
            href="/onboarding"
            onClick={() => setSidebarOpen(false)}
            className="text-[11px] font-semibold text-[var(--link)] hover:underline shrink-0"
          >
            Setup
          </Link>
        </div>

        {/* Mobile Mode Toggle */}
        <div className="sm:hidden flex items-center justify-between p-2.5 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]">
          <span className="text-xs font-semibold text-[var(--ink)]">
            {mode === "beginner" ? t.topbar.beginnerMode : t.topbar.expertMode}
          </span>
          <button
            type="button"
            onClick={toggleMode}
            className="px-2.5 py-1 rounded-[6px] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold"
          >
            Switch
          </button>
        </div>

        {/* Primary 8 Workspace Links */}
        <nav className="space-y-1" aria-label="Workspace Navigation">
          {renderLinks(workspaceNav)}
        </nav>

        {/* Collapsible Tools & Research */}
        <div className="pt-3 border-t border-[var(--line)] space-y-1.5">
          <button
            type="button"
            onClick={() => setShowResearch((v) => !v)}
            aria-expanded={showResearch}
            className="w-full flex items-center justify-between px-3 py-2 rounded-[8px] text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)]"
          >
            <span>More tools &amp; research</span>
            {showResearch ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {showResearch && (
            <nav className="space-y-1" aria-label="Climate Tools and Research">
              {renderLinks(researchNav)}
            </nav>
          )}
        </div>
      </div>

      {/* Bottom Status & Account Session */}
      <div className="space-y-2">
        <div className="px-3 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]/50 flex items-center justify-between text-[11px] text-[var(--ink-2)]">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span
              className={`w-2 h-2 rounded-full ${
                apiHealth.reachable ? "bg-[var(--good)]" : "bg-[var(--warn)]"
              }`}
            />
            {apiHealth.reachable ? "Engine online" : "Offline mode"}
          </span>
          <Link href="/settings" onClick={() => setSidebarOpen(false)} className="text-[var(--link)] hover:underline">
            Details
          </Link>
        </div>

        {isAuthenticated && currentUser ? (
          <div className="p-2.5 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]/70 flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <p className="font-semibold text-[var(--ink)] truncate">{currentUser.name}</p>
              <p className="text-[11px] text-[var(--ink-2)] truncate">{currentUser.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Log out"
              className="px-2.5 py-1.5 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--bad)] hover:text-[var(--bad)] text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{language === "hi" ? "लॉग आउट" : "Log out"}</span>
            </button>
          </div>
        ) : (
          <Link
            href="/login"
            onClick={() => setSidebarOpen(false)}
            className="w-full min-h-[38px] px-3 py-2 rounded-[8px] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold flex items-center justify-center gap-1.5 hover:opacity-90"
          >
            <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{language === "hi" ? "स्टूडियो में लॉग इन करें" : "Log in to workspace"}</span>
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside
        aria-label="Primary Workspace Sidebar"
        className="hidden lg:block w-64 shrink-0 border-r border-[var(--line)] bg-[var(--surface)] sticky top-16 h-[calc(100vh-64px)]"
      >
        {sidebarContent}
      </aside>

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
              <span className="font-bold text-sm text-[var(--ink)]">ClimateCompass</span>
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
