"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Save, CheckCircle2, RefreshCw } from "lucide-react";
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

  const [companyName, setCompanyName] = useState(company.companyName);
  const [tagline, setTagline] = useState(company.tagline);
  const [primaryColor, setPrimaryColor] = useState(company.primaryColor);
  const [contactEmail, setContactEmail] = useState(company.contactEmail);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateCompany({
      ...company,
      companyName: companyName.trim() || company.companyName,
      tagline: tagline.trim() || company.tagline,
      primaryColor,
      contactEmail: contactEmail.trim() || company.contactEmail,
    });
    setSavedMsg("Workspace branding and preferences saved.");
  };

  return (
    <div className="max-w-3xl space-y-8 pb-10">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--ink)]">Workspace Settings</h1>
        <p className="text-sm text-[var(--ink-2)]">
          Configure company report branding, default experience mode, language, and backend connectivity.
        </p>
      </div>

      {savedMsg && (
        <div role="status" className="p-3 rounded-[8px] border border-[var(--good)]/30 bg-[var(--good)]/10 text-xs text-[var(--ink)] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[var(--good)]" />
          <span>{savedMsg}</span>
        </div>
      )}

      {/* Experience & Language */}
      <section className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] space-y-4">
        <h2 className="text-base font-semibold text-[var(--ink)]">Experience &amp; Language</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="space-y-1.5">
            <label className="font-semibold text-[var(--ink)]">Interface Detail Level</label>
            <div className="flex gap-2">
              {(["beginner", "expert"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`flex-1 py-2 rounded-[8px] border font-semibold capitalize ${
                    mode === m
                      ? "bg-[var(--primary)] text-[var(--primary-contrast)] border-[var(--primary)]"
                      : "bg-[var(--surface-2)] text-[var(--ink)] border-[var(--line)]"
                  }`}
                >
                  {m} Mode
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold text-[var(--ink)]">UI Language (English / हिंदी)</label>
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
      <form onSubmit={handleSave} className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--ink)]">Company Branding for Client Reports</h2>
          <Link href="/onboarding" className="text-xs font-semibold text-[var(--link)] hover:underline">
            Re-run Onboarding Wizard →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <label className="space-y-1">
            <span className="font-semibold">Company Name</span>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full min-h-[38px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Contact Email</span>
            <input
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="w-full min-h-[38px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Tagline</span>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full min-h-[38px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]"
            />
          </label>
          <label className="space-y-1">
            <span className="font-semibold">Brand Color</span>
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
          <span>Save Branding</span>
        </button>
      </form>

      {/* Person 1 API Configuration */}
      <section className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] space-y-3 text-xs">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--ink)]">Person 1 Backend Connection</h2>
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
      </section>
    </div>
  );
}
