"use client";

import React, { useState, useEffect, useRef } from "react";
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
  Menu,
  X,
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [shortcutKey, setShortcutKey] = useState("⌘K");

  const drawerRef = useRef<HTMLDivElement>(null);
  const hamburgerBtnRef = useRef<HTMLButtonElement>(null);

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

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setMobileMenuOpen(false);
        hamburgerBtnRef.current?.focus();
        return;
      }

      if (e.key === "Tab" && drawerRef.current) {
        const focusableElements = drawerRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusableElements.length === 0) return;
        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === firstElement) {
            e.preventDefault();
            lastElement.focus();
          }
        } else {
          if (document.activeElement === lastElement) {
            e.preventDefault();
            firstElement.focus();
          }
        }
      }
    };

    const timer = setTimeout(() => {
      if (drawerRef.current) {
        const first = drawerRef.current.querySelector<HTMLElement>(
          'button, a[href], [tabindex]:not([tabindex="-1"])'
        );
        first?.focus();
      }
    }, 50);

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      clearTimeout(timer);
    };
  }, [mobileMenuOpen]);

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
      <header className="sticky top-0 z-30 w-full h-16 min-h-[64px] max-h-[64px] border-b border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] shadow-sm transition-colors duration-200">
        <div className="w-full mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Left: Mobile Sidebar Toggle + Logo Brand */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)] hover:bg-[var(--surface)]"
              aria-label="Open workspace sidebar"
            >
              <PanelLeft className="w-4 h-4" aria-hidden="true" />
            </button>

            <Link
              href="/"
              title="ClimateCompass — Navigate your design choices, city by city"
              className="flex items-center space-x-2.5 group shrink-0 h-11 pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] rounded-[8px]"
            >
              <div
                role="img"
                aria-label="ClimateCompass compass logo"
                className="p-1.5 rounded-[8px] bg-[var(--primary)] text-[var(--primary-contrast)] shadow-sm group-hover:opacity-90 transition shrink-0 flex items-center justify-center"
              >
                <Compass className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="flex flex-col justify-center leading-tight">
                <span className="font-bold text-[15px] sm:text-base tracking-tight text-[var(--ink)] whitespace-nowrap">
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

          {/* Right Actions: Beginner/Expert Toggle, Language Toggle, Search, Theme, Mobile Menu */}
          <div className="flex items-center space-x-2 shrink-0">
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
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[38px] rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)] hover:bg-[var(--surface)] text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
            >
              <Languages className="w-3.5 h-3.5 text-[var(--primary)]" aria-hidden="true" />
              <span>{language === "en" ? "EN / हिं" : "हिं / EN"}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsCommandOpen(true)}
              className="flex items-center space-x-1.5 px-2.5 py-1.5 min-h-[38px] rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink-2)] hover:text-[var(--ink)] transition text-xs"
              title={`Search commands, cities, and models (${shortcutKey})`}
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
              className="flex items-center space-x-1.5 px-2.5 py-1.5 min-h-[38px] rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)] text-xs font-medium cursor-pointer transition shadow-sm text-[var(--ink)] hover:bg-[var(--surface)]"
              title={isDark ? "Switch to light theme" : "Switch to dark theme"}
              aria-label={isDark ? "Dark theme: switch to light theme" : "Light theme: switch to dark theme"}
            >
              {isDark ? (
                <Moon className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
              ) : (
                <Sun className="w-4 h-4 text-[var(--warn)]" aria-hidden="true" />
              )}
            </button>

            <button
              ref={hamburgerBtnRef}
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="xl:hidden min-h-[40px] min-w-[40px] flex items-center justify-center p-2 rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)] hover:bg-[var(--surface)]"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileMenuOpen ? "Close quick navigation" : "Open quick navigation"}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Quick Navigation"
          className="fixed inset-0 z-50 xl:hidden"
        >
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
            onClick={() => {
              setMobileMenuOpen(false);
              hamburgerBtnRef.current?.focus();
            }}
            aria-hidden="true"
          />
          <div
            ref={drawerRef}
            className="fixed top-0 right-0 bottom-0 w-72 sm:w-80 bg-[var(--surface)] border-l border-[var(--line)] shadow-lg p-5 flex flex-col justify-between overflow-y-auto z-10"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[var(--line)]">
                <span className="font-bold text-sm text-[var(--ink)]">Quick Navigation</span>
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    hamburgerBtnRef.current?.focus();
                  }}
                  className="p-1.5 rounded-[8px] text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)]"
                  aria-label="Close navigation menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex items-center justify-between p-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]">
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

              <nav className="space-y-1">
                {navLinks.map((link) => {
                  const isActive = pathname === link.href;
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center space-x-2.5 px-3 py-2.5 min-h-[44px] rounded-[8px] text-sm font-medium ${
                        isActive
                          ? "bg-[var(--surface-2)] text-[var(--ink)] border border-[var(--line)] font-semibold"
                          : "text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)]/60"
                      }`}
                    >
                      {link.icon}
                      <span>{link.name}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="pt-4 border-t border-[var(--line)] text-xs text-[var(--ink-2)] space-y-1">
              <p className="font-semibold text-[var(--ink)]">ClimateCompass</p>
              <p className="text-[11px]">Navigate your design choices, city by city</p>
            </div>
          </div>
        </div>
      )}

      <CommandPalette isOpen={isCommandOpen} onClose={() => setIsCommandOpen(false)} />
    </>
  );
};
