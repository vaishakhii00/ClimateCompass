"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Compass,
  Home,
  MapPin,
  Box,
  HelpCircle,
  Search,
  Moon,
  Sun,
  Layers,
  Languages,
  Sparkles,
  GraduationCap,
  PanelLeft,
} from "lucide-react";
import { CommandPalette } from "@/components/common/CommandPalette";
import { useAppContext } from "@/context/AppContext";

export const Navbar: React.FC = () => {
  const pathname = usePathname();
  const { mode, toggleMode, language, toggleLanguage, t, setSidebarOpen } = useAppContext();
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const [shortcutKey, setShortcutKey] = useState("⌘K");

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = localStorage.getItem("theme");
        const isHtmlDark =
          document.documentElement.classList.contains("dark") ||
          document.documentElement.getAttribute("data-theme") === "dark";
        const prefersDark =
          typeof window !== "undefined" &&
          window.matchMedia("(prefers-color-scheme: dark)").matches;
        const isDarkMode = saved ? saved === "dark" : (isHtmlDark || prefersDark);
        setIsDark(isDarkMode);
      } catch {}

      try {
        const nav = navigator as unknown as { userAgentData?: { platform?: string }; platform?: string; userAgent?: string };
        const platform = nav.userAgentData?.platform || nav.platform || nav.userAgent || "";
        const isMac = /mac/i.test(platform);
        setShortcutKey(isMac ? "⌘K" : "Ctrl K");
      } catch {
        setShortcutKey("Ctrl K");
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const toggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (nextDark) {
      document.documentElement.classList.add("dark");
      document.documentElement.classList.remove("light");
      document.documentElement.setAttribute("data-theme", "dark");
      try {
        localStorage.setItem("theme", "dark");
      } catch {}
    } else {
      document.documentElement.classList.remove("dark");
      document.documentElement.classList.add("light");
      document.documentElement.setAttribute("data-theme", "light");
      try {
        localStorage.setItem("theme", "light");
      } catch {}
    }
  };

  // Top-level links preserved for consistent navigation & existing test contracts
  const navLinks = [
    { name: "Home", href: "/", icon: <Home className="w-4 h-4" /> },
    { name: "Design Studio", href: "/evaluate", icon: <Box className="w-4 h-4" /> },
    { name: "Climate Explorer", href: "/cities", icon: <MapPin className="w-4 h-4" /> },
    { name: "Materials", href: "/materials", icon: <Layers className="w-4 h-4" /> },
    { name: "About", href: "/about", icon: <HelpCircle className="w-4 h-4" /> },
  ];

  return (
    <>
      <header className="sticky top-0 z-30 w-full h-16 min-h-[64px] max-h-[64px] border-b border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] shadow-sm transition-colors duration-200 overflow-x-clip">
        <div className="w-full mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-1.5 sm:gap-3">
          {/* Left: Mobile Sidebar Toggle + Logo Brand */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden h-9 w-9 shrink-0 flex items-center justify-center rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)] hover:bg-[var(--surface)]"
              aria-label="Open workspace sidebar"
            >
              <PanelLeft className="w-4 h-4" aria-hidden="true" />
            </button>

            <Link
              href="/"
              title="ClimateCompass — Navigate your design choices, city by city"
              className="flex items-center space-x-2 group min-w-0 h-11 pr-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded-[8px]"
            >
              <div
                role="img"
                aria-label="ClimateCompass compass logo"
                className="p-1.5 rounded-[8px] bg-[var(--primary)] text-[var(--primary-contrast)] shadow-sm group-hover:opacity-90 transition shrink-0 flex items-center justify-center"
              >
                <Compass className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
              </div>
              <div className="flex flex-col justify-center leading-tight min-w-0">
                <span className="font-bold text-[14px] sm:text-base tracking-tight text-[var(--ink)] whitespace-nowrap truncate">
                  ClimateCompass
                </span>
                <span className="hidden sm:block text-[11px] leading-tight text-[var(--ink-2)] mt-0.5 whitespace-nowrap">
                  Navigate your design choices, city by city
                </span>
                <span className="sr-only"> (Home)</span>
              </div>
            </Link>
          </div>

          {/* Center: Quick Top Links (>= 1280px) */}
          <nav
            className="hidden xl:flex items-center space-x-1 p-1 rounded-[10px] bg-[var(--surface-2)] border border-[var(--line)]"
            aria-label="Main Navigation"
          >
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-[8px] text-xs font-semibold whitespace-nowrap transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                    isActive
                      ? "bg-[var(--primary)] text-[var(--primary-contrast)] shadow-sm"
                      : "text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface)]"
                  }`}
                >
                  {link.icon}
                  <span className="whitespace-nowrap">{link.name}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Actions: Mode Toggle, Language Toggle, Search, Theme */}
          <div className="flex items-center space-x-1 sm:space-x-2 shrink-0">
            <button
              type="button"
              onClick={toggleMode}
              title={mode === "beginner" ? t.topbar.beginnerHint : t.topbar.expertHint}
              aria-label={`Switch experience mode (current: ${mode === "beginner" ? "Beginner" : "Expert"})`}
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[38px] rounded-[8px] border text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                mode === "expert"
                  ? "bg-[var(--primary)]/10 border-[var(--primary)]/40 text-[var(--primary)]"
                  : "bg-[var(--surface-2)] border-[var(--line)] text-[var(--ink)] hover:bg-[var(--surface)]"
              }`}
            >
              {mode === "expert" ? (
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <GraduationCap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span className="whitespace-nowrap">
                {mode === "beginner" ? t.topbar.beginnerMode : t.topbar.expertMode}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleLanguage}
              aria-label={language === "en" ? "Switch language to Hindi" : "Switch language to English"}
              className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 h-9 sm:min-h-[38px] rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)] hover:bg-[var(--surface)] text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            >
              <Languages className="w-3.5 h-3.5 text-[var(--primary)]" aria-hidden="true" />
              <span className="sm:hidden">{language === "en" ? "EN" : "हिं"}</span>
              <span className="hidden sm:inline">{language === "en" ? "EN / हिं" : "हिं / EN"}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsCommandOpen(true)}
              className="flex items-center space-x-1.5 px-2 sm:px-2.5 py-1.5 h-9 sm:min-h-[38px] rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink-2)] hover:text-[var(--ink)] transition text-xs"
              title={`Search pages and cities (${shortcutKey})`}
              aria-label="Open command search"
            >
              <Search className="w-3.5 h-3.5 text-[var(--ink-2)]" aria-hidden="true" />
              <kbd className="hidden md:inline px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--line)] text-[10px] text-[var(--ink-2)] tabular-nums">
                {shortcutKey}
              </kbd>
            </button>

            <button
              onClick={toggleTheme}
              id="theme-toggle-btn"
              type="button"
              className="flex items-center justify-center px-2 sm:px-2.5 py-1.5 h-9 sm:min-h-[38px] rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)] text-xs font-medium cursor-pointer transition shadow-sm text-[var(--ink)] hover:bg-[var(--surface)]"
              title={isDark ? "Switch to light theme" : "Switch to dark theme"}
              aria-label={isDark ? "Dark theme: switch to light theme" : "Light theme: switch to dark theme"}
            >
              {isDark ? (
                <Moon className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
              ) : (
                <Sun className="w-4 h-4 text-[var(--warn)]" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      <CommandPalette isOpen={isCommandOpen} onClose={() => setIsCommandOpen(false)} />
    </>
  );
};
