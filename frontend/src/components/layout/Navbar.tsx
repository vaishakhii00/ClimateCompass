"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Compass,
  Home,
  MapPin,
  ClipboardList,
  Box,
  HelpCircle,
  Search,
  Moon,
  Sun,
  Menu,
  X,
  Layers,
  Activity,
  Sparkles
} from "lucide-react";
import { CommandPalette } from "@/components/common/CommandPalette";

export const Navbar: React.FC = () => {
  const pathname = usePathname();
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [shortcutKey, setShortcutKey] = useState("⌘K");

  const drawerRef = useRef<HTMLDivElement>(null);
  const hamburgerBtnRef = useRef<HTMLButtonElement>(null);

  // Initialize theme from localStorage or prefers-color-scheme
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

  // Focus trap and Escape listener for mobile/tablet drawer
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

    // Auto-focus first focusable element inside drawer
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

  const navLinks = [
    { name: "Home", href: "/", icon: <Home className="w-4 h-4" /> },
    { name: "Design Studio", href: "/evaluate", icon: <Box className="w-4 h-4" /> },
    { name: "Climate Explorer", href: "/cities", icon: <MapPin className="w-4 h-4" /> },
    { name: "Materials", href: "/materials", icon: <Layers className="w-4 h-4" /> },
    { name: "About", href: "/about", icon: <HelpCircle className="w-4 h-4" /> },
  ];

  const moreLinks = [
    { name: "Survey", desc: "15-question comfort check", href: "/recommender", icon: <ClipboardList className="w-4 h-4" /> },
    { name: "Trade-offs", desc: "Compare best home designs", href: "/pareto", icon: <Layers className="w-4 h-4" /> },
    { name: "Why It Works", desc: "See what affects comfort most", href: "/explain", icon: <Sparkles className="w-4 h-4" /> },
    { name: "Research Models", desc: "Accuracy & test scores", href: "/models", icon: <Activity className="w-4 h-4" /> },
  ];

  return (
    <>
      <header className="sticky top-0 z-30 w-full h-16 min-h-[64px] max-h-[64px] border-b border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] shadow-sm transition-colors duration-200">
        <div className="max-w-[1280px] w-full mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Logo Brand */}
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

          {/* Desktop Navigation Links (>= 1024px) */}
          <nav
            className="hidden lg:flex items-center space-x-1 p-1 rounded-[10px] bg-[var(--surface-2)] border border-[var(--line)]"
            aria-label="Main Navigation"
          >
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center space-x-1.5 px-2.5 xl:px-3 py-1.5 rounded-[8px] text-xs font-semibold whitespace-nowrap transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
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

          {/* Right Actions: Search trigger, Theme toggle, Hamburger menu */}
          <div className="flex items-center space-x-2 shrink-0">
            {/* Search / Command trigger */}
            <button
              type="button"
              onClick={() => setIsCommandOpen(true)}
              className="flex items-center space-x-2 px-2.5 xl:px-3 py-1.5 min-h-[38px] rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink-2)] hover:text-[var(--ink)] transition text-xs"
              title={`Search commands, cities, and models (${shortcutKey})`}
            >
              <Search className="w-3.5 h-3.5 text-[var(--ink-2)]" aria-hidden="true" />
              <span className="sr-only sm:hidden lg:inline xl:hidden">Search</span>
              <span className="hidden sm:inline lg:hidden xl:inline whitespace-nowrap">Search...</span>
              <kbd className="hidden sm:inline px-1.5 py-0.5 rounded bg-[var(--surface)] border border-[var(--line)] text-[10px] text-[var(--ink-2)] tabular-nums">
                {shortcutKey}
              </kbd>
            </button>

            {/* Dark/Light mode toggle */}
            <button
              onClick={toggleTheme}
              id="theme-toggle-btn"
              type="button"
              className="flex items-center space-x-1.5 px-2.5 xl:px-3 py-1.5 min-h-[38px] rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)] text-xs font-medium cursor-pointer transition shadow-sm text-[var(--ink)] hover:bg-[var(--surface)]"
              title={isDark ? "Switch to light theme" : "Switch to dark theme"}
              aria-label={isDark ? "Dark theme: switch to light theme" : "Light theme: switch to dark theme"}
            >
              {isDark ? (
                <>
                  <Moon className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
                  <span className="text-[var(--ink)] hidden sm:inline lg:hidden xl:inline text-xs font-medium whitespace-nowrap">Dark theme</span>
                </>
              ) : (
                <>
                  <Sun className="w-4 h-4 text-[var(--warn)]" aria-hidden="true" />
                  <span className="text-[var(--ink)] hidden sm:inline lg:hidden xl:inline text-xs font-medium whitespace-nowrap">Light theme</span>
                </>
              )}
            </button>

            {/* Hamburger menu button (< 1024px) */}
            <button
              ref={hamburgerBtnRef}
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center p-2 rounded-[8px] bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink)] hover:bg-[var(--surface)]"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile / Tablet Navigation Drawer (< 1024px) */}
      {mobileMenuOpen && (
          <div
            id="mobile-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Site Navigation"
            className="fixed inset-0 z-50 lg:hidden"
          >
            {/* Backdrop overlay */}
            <div
              className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
              onClick={() => {
                setMobileMenuOpen(false);
                hamburgerBtnRef.current?.focus();
              }}
              aria-hidden="true"
            />

            {/* Drawer content */}
            <div
              ref={drawerRef}
              className="fixed top-0 right-0 bottom-0 w-72 sm:w-80 bg-[var(--surface)] border-l border-[var(--line)] shadow-lg p-5 flex flex-col justify-between overflow-y-auto z-10"
            >
              <div className="space-y-4">
                {/* Drawer Header */}
                <div className="flex items-center justify-between pb-3 border-b border-[var(--line)]">
                  <div className="flex items-center space-x-2">
                    <div className="p-1.5 rounded-[8px] bg-[var(--primary)] text-white">
                      <Compass className="w-4 h-4" />
                    </div>
                    <span className="font-bold text-sm text-[var(--ink)]">Navigation</span>
                  </div>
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

                {/* Navigation Links */}
                <nav className="space-y-1">
                  {navLinks.map((link) => {
                    const isActive = pathname === link.href;
                    return (
                      <Link
                        key={link.href}
                        href={link.href}
                        aria-current={isActive ? "page" : undefined}
                        onClick={() => {
                          setMobileMenuOpen(false);
                          hamburgerBtnRef.current?.focus();
                        }}
                        className={`flex items-center space-x-2.5 px-3 py-2.5 min-h-[44px] rounded-[8px] text-sm font-medium whitespace-nowrap transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                          isActive
                            ? "bg-[var(--surface-2)] text-[var(--ink)] border border-[var(--line)] font-semibold"
                            : "text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)]/60"
                        }`}
                      >
                        {link.icon}
                        <span className="whitespace-nowrap">{link.name}</span>
                      </Link>
                    );
                  })}

                  <div className="pt-3 mt-3 border-t border-[var(--line)]">
                    <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-2)]">
                      More
                    </div>
                    {moreLinks.map((link) => {
                      const isActive = pathname === link.href;
                      return (
                        <Link
                          key={link.href}
                          href={link.href}
                          aria-current={isActive ? "page" : undefined}
                          onClick={() => {
                            setMobileMenuOpen(false);
                            hamburgerBtnRef.current?.focus();
                          }}
                          className={`flex items-center space-x-2.5 px-3 py-2 min-h-[44px] rounded-[8px] text-sm font-medium whitespace-nowrap transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${
                            isActive
                              ? "bg-[var(--surface-2)] text-[var(--ink)] border border-[var(--line)] font-semibold"
                              : "text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)]/60"
                          }`}
                        >
                          {link.icon}
                          <span className="whitespace-nowrap">{link.name}</span>
                        </Link>
                      );
                    })}
                  </div>
                </nav>
              </div>

              {/* Drawer Footer info */}
              <div className="pt-4 border-t border-[var(--line)] text-xs text-[var(--ink-2)] space-y-1">
                <p className="font-semibold text-[var(--ink)]">ClimateCompass</p>
                <p className="text-[11px]">Navigate your design choices, city by city</p>
              </div>
            </div>
          </div>
        )}

      {/* Global Command Palette */}
      <CommandPalette
        isOpen={isCommandOpen}
        onClose={() => setIsCommandOpen(false)}
      />
    </>
  );
};
