"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Save, CheckCircle2, RefreshCw, AlertCircle, ChevronDown } from "lucide-react";
import { useAppContext } from "@/context/AppContext";
import { API_V1_BASE } from "@/lib/api/client";

export default function SettingsPage() {
  const {
    company,
    updateCompany,
    mode,
    setMode,
    language,
    setLanguage,
    apiHealth,
    refreshApiHealth,
  } = useAppContext();

  const hi = language === "hi";
  const [companyName, setCompanyName] = useState(company.companyName);
  const [tagline, setTagline] = useState(company.tagline);
  const [primaryColor, setPrimaryColor] = useState(company.primaryColor);
  const [contactEmail, setContactEmail] = useState(company.contactEmail);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg(null);
    if (companyName.trim().length < 2) {
      setErrorMsg(
        hi
          ? "अपनी कंपनी या फर्म का छोटा नाम लिखें (कम से कम 2 अक्षर)।"
          : "Enter your company or firm name (at least 2 letters)."
      );
      return;
    }
    const emailTrim = contactEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
      setErrorMsg(
        hi
          ? "यह ईमेल पता सही नहीं लग रहा। कृपया जांचकर दोबारा लिखें।"
          : "That email doesn't look right. Check for typos and try again."
      );
      return;
    }
    setErrorMsg(null);
    updateCompany({
      ...company,
      companyName: companyName.trim(),
      tagline: tagline.trim() || company.tagline,
      primaryColor,
      contactEmail: emailTrim,
    });
    setSavedMsg(
      hi ? "आपकी कंपनी और भाषा की पसंद सहेजी गई।" : "Your company branding and preferences are saved."
    );
  };

  return (
    <div className="max-w-3xl space-y-8 pb-10">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--ink)]">
          {hi ? "कार्यक्षेत्र सेटिंग्स" : "Workspace Settings"}
        </h1>
        <p className="text-sm text-[var(--ink-2)]">
          {hi
            ? "क्लाइंट रिपोर्ट पर दिखने वाला कंपनी नाम, रंग, भाषा और सरल/विशेषज्ञ दृश्य बदलें।"
            : "Set your company name and colors for client reports, pick your language, and choose your detail level."}
        </p>
      </div>

      {errorMsg && (
        <div role="alert" className="p-3 rounded-[8px] border border-[var(--bad)]/40 bg-[var(--bad)]/10 text-xs text-[var(--bad)] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {savedMsg && (
        <div role="status" className="p-3 rounded-[8px] border border-[var(--good)]/30 bg-[var(--good)]/10 text-xs text-[var(--ink)] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[var(--good)]" />
          <span>{savedMsg}</span>
        </div>
      )}

      {/* Experience & Language */}
      <section className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] space-y-4">
        <h2 className="text-base font-semibold text-[var(--ink)]">
          {hi ? "भाषा और जानकारी का स्तर" : "Language & View Style"}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="space-y-1.5">
            <label className="font-semibold text-[var(--ink)]">
              {hi ? "आप कितना विवरण देखना चाहते हैं?" : "How much detail do you want?"}
            </label>
            <div className="flex gap-2">
              {(["beginner", "expert"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`flex-1 py-2 rounded-[8px] border font-semibold ${
                    mode === m
                      ? "bg-[var(--primary)] text-[var(--primary-contrast)] border-[var(--primary)]"
                      : "bg-[var(--surface-2)] text-[var(--ink)] border-[var(--line)]"
                  }`}
                >
                  {m === "beginner" ? (hi ? "सरल मोड" : "Beginner Mode") : hi ? "विशेषज्ञ मोड" : "Expert Mode"}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold text-[var(--ink)]">
              {hi ? "ऐप की भाषा" : "App language"}
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setLanguage("en")}
                className={`flex-1 py-2 rounded-[8px] border font-semibold ${
                  language === "en"
                    ? "bg-[var(--primary)] text-[var(--primary-contrast)] border-[var(--primary)]"
                    : "bg-[var(--surface-2)] text-[var(--ink)] border-[var(--line)]"
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage("hi")}
                className={`flex-1 py-2 rounded-[8px] border font-semibold ${
                  language === "hi"
                    ? "bg-[var(--primary)] text-[var(--primary-contrast)] border-[var(--primary)]"
                    : "bg-[var(--surface-2)] text-[var(--ink)] border-[var(--line)]"
                }`}
              >
                हिन्दी
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Company Branding Form */}
      <form noValidate onSubmit={handleSave} className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            {hi ? "क्लाइंट रिपोर्ट के लिए कंपनी पहचान" : "Your Company Details on Reports"}
          </h2>
          <Link href="/onboarding" className="text-xs font-semibold text-[var(--link)] hover:underline">
            {hi ? "सेटअप गाइड फिर चलाएं →" : "Open setup guide →"}
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <label className="space-y-1">
            <span className="font-semibold">{hi ? "कंपनी का नाम" : "Company name"}</span>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full min-h-[38px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">{hi ? "संपर्क ईमेल" : "Contact email"}</span>
            <input
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="w-full min-h-[38px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">{hi ? "टैगलाइन" : "Tagline"}</span>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full min-h-[38px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">{hi ? "ब्रांड रंग" : "Brand color"}</span>
            <input
              type="color"
              value={primaryColor}
              onChange={(e) => setPrimaryColor(e.target.value)}
              className="w-full h-[38px] rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] p-1"
            />
          </label>
        </div>

        <button
          type="submit"
          className="px-4 py-2 rounded-[8px] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Save className="w-4 h-4" />
          <span>{hi ? "कंपनी विवरण सहेजें" : "Save company details"}</span>
        </button>
      </form>

      {/* Advanced Simulation Server Diagnostics */}
      <details className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] text-xs group">
        <summary className="flex items-center justify-between p-5 cursor-pointer list-none font-semibold text-sm text-[var(--ink)] select-none">
          <span>Advanced diagnostics</span>
          <ChevronDown className="w-4 h-4 text-[var(--ink-3)] transition-transform group-open:rotate-180" />
        </summary>
        <div className="px-5 pb-5 pt-1 space-y-3 border-t border-[var(--line)]">
          <div className="flex items-center justify-between pt-2">
            <h2 className="text-sm font-semibold text-[var(--ink)]">Simulation Server Diagnostics</h2>
            <button
              type="button"
              onClick={() => refreshApiHealth()}
              className="px-3 py-1.5 rounded-[6px] border border-[var(--line)] bg-[var(--surface-2)] font-semibold inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Test Connection</span>
            </button>
          </div>
          <p className="text-[var(--ink-2)]">
            Configured REST base: <code>{API_V1_BASE}</code> · Status:{" "}
            <strong className={apiHealth.reachable ? "text-[var(--good)]" : "text-[var(--warn)]"}>
              {apiHealth.reachable ? `Healthy (${apiHealth.cachedArtifactsCount} artifacts)` : "Offline Fallback Active"}
            </strong>
          </p>
        </div>
      </details>
    </div>
  );
}
