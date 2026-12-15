"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Building2, Palette, FolderPlus, CheckCircle2, AlertCircle, ArrowRight, ArrowLeft } from "lucide-react";
import { useAppContext } from "@/context/AppContext";
import { CITIES_DATA } from "@/lib/constants";
import { PROJECT_TEMPLATES } from "@/lib/api/mock_b2b";
import { predictDesignObjectives } from "@/lib/surrogate";
import { CityKey } from "@/types";
import { ProjectRecord, ProjectTemplateType } from "@/types/b2b";

export default function OnboardingPage() {
  const router = useRouter();
  const { company, updateCompany, projects, updateProjects, team, activeRole } = useAppContext();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [companyName, setCompanyName] = useState(company.companyName);
  const [tagline, setTagline] = useState(company.tagline);
  const [gstin, setGstin] = useState(company.gstinOrReg);
  const [contactEmail, setContactEmail] = useState(company.contactEmail);
  const [companyCity, setCompanyCity] = useState(company.city);
  const [primaryColor, setPrimaryColor] = useState(company.primaryColor);
  const [accentColor, setAccentColor] = useState(company.accentColor);
  const [logoText, setLogoText] = useState(company.logoText);
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(company.logoDataUrl);

  // Step 3: First Project Wizard
  const [firstProjName, setFirstProjName] = useState("");
  const [firstClient, setFirstClient] = useState("");
  const [firstCity, setFirstCity] = useState<CityKey>("Jodhpur");
  const [firstTemplate, setFirstTemplate] = useState<ProjectTemplateType>("house");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setErrorMsg("Logo image must be under 1 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setLogoDataUrl(reader.result);
        setErrorMsg(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const validateStep1 = () => {
    if (companyName.trim().length < 2) {
      setErrorMsg("Company name is required.");
      return;
    }
    if (!contactEmail.includes("@")) {
      setErrorMsg("Enter a valid company email address.");
      return;
    }
    setErrorMsg(null);
    setStep(2);
  };

  const handleCompleteOnboarding = (e: React.FormEvent) => {
    e.preventDefault();
    if (firstProjName.trim().length > 0 && firstProjName.trim().length < 3) {
      setErrorMsg("Project name must be at least 3 characters, or leave it blank to skip.");
      return;
    }
    setErrorMsg(null);
    updateCompany({
      companyName: companyName.trim(),
      tagline: tagline.trim() || "Climate-Responsive Design Studio",
      gstinOrReg: gstin.trim(),
      contactEmail: contactEmail.trim(),
      city: companyCity.trim(),
      primaryColor,
      accentColor,
      logoText: (logoText.trim() || companyName.slice(0, 2)).toUpperCase(),
      logoDataUrl,
      onboardingCompleted: true,
    });

    if (firstProjName.trim().length >= 3) {
      const now = new Date().toISOString();
      const tpl = PROJECT_TEMPLATES[firstTemplate];
      const cityInfo = CITIES_DATA[firstCity];
      const pred = predictDesignObjectives(firstCity, tpl.design);
      const id = `proj-${Date.now()}`;
      const newProj: ProjectRecord = {
        id,
        name: firstProjName.trim(),
        clientName: firstClient.trim() || "Initial Client",
        city: firstCity,
        locationLabel: `${cityInfo.name}, India`,
        template: firstTemplate,
        status: "Draft",
        confidence: cityInfo.confidence,
        createdAt: now,
        updatedAt: now,
        ownerName: team[0]?.name || "Admin",
        sharedWith: [team[0]?.name || "Admin"],
        notes: tpl.subtitle,
        dimensions: { ...tpl.dimensions },
        extras: { ...tpl.extras },
        design: { ...tpl.design },
        baselineDesign: { ...tpl.design },
        variants: [
          {
            id: `${id}-v1`,
            name: `${tpl.label} Baseline`,
            createdAt: now,
            author: team[0]?.name || "Admin",
            design: { ...tpl.design },
            dimensions: { ...tpl.dimensions },
            extras: { ...tpl.extras },
            predicted_O1_ml: pred.O1_ml,
            predicted_O1_adapt: pred.O1_adapt,
            predicted_O2: pred.O2,
            isBaseline: true,
          },
        ],
        versions: [
          {
            versionId: `${id}-rev1`,
            versionNumber: 1,
            savedAt: now,
            savedBy: team[0]?.name || "Admin",
            summary: "Created via onboarding wizard",
            design: { ...tpl.design },
            dimensions: { ...tpl.dimensions },
            extras: { ...tpl.extras },
            status: "Draft",
          },
        ],
        activity: [
          {
            id: `act-${Date.now()}`,
            actor: team[0]?.name || "Admin",
            role: activeRole,
            action: "Completed onboarding & created first project",
            timestamp: now,
          },
        ],
        shareToken: `${firstCity.toLowerCase()}-${Date.now().toString(36)}`,
        selectedPackageId: "pkg_balanced",
      };
      updateProjects([newProj, ...projects]);
      router.push(`/evaluate?project=${encodeURIComponent(id)}&city=${encodeURIComponent(firstCity)}`);
      return;
    }

    router.push("/dashboard");
  };

  return (
    <div className="max-w-2xl mx-auto py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
            Getting Started · Step {step} of 3
          </p>
          <h1 className="text-2xl font-semibold text-[var(--ink)] mt-1">
            Set up your ClimateCompass workspace
          </h1>
        </div>
        <Link href="/dashboard" className="text-xs font-semibold text-[var(--link)] hover:underline">
          Skip setup for now
        </Link>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { num: 1, label: "Company Details", icon: Building2 },
          { num: 2, label: "Logo & Brand", icon: Palette },
          { num: 3, label: "First Project", icon: FolderPlus },
        ].map((s) => {
          const Icon = s.icon;
          const active = step === s.num;
          const done = step > s.num;
          return (
            <div
              key={s.num}
              className={`p-3 rounded-[8px] border text-xs flex items-center gap-2 ${
                active
                  ? "border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--ink)] font-semibold"
                  : done
                  ? "border-[var(--good)]/40 bg-[var(--good)]/10 text-[var(--good)]"
                  : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink-2)]"
              }`}
            >
              {done ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <Icon className="w-4 h-4 shrink-0" />}
              <span>{s.label}</span>
            </div>
          );
        })}
      </div>

      {errorMsg && (
        <div role="alert" className="p-3 rounded-[8px] border border-[var(--bad)]/40 bg-[var(--bad)]/10 text-xs text-[var(--bad)] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleCompleteOnboarding} className="p-6 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] shadow-sm space-y-5">
        {step === 1 && (
          <div className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="ob-company" className="text-xs font-semibold">Company / Practice Name *</label>
              <input
                id="ob-company"
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs"
                required
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="ob-tagline" className="text-xs font-semibold">Practice Tagline</label>
              <input
                id="ob-tagline"
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="ob-email" className="text-xs font-semibold">Work Email *</label>
                <input
                  id="ob-email"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs"
                  required
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="ob-city" className="text-xs font-semibold">Headquarters City</label>
                <input
                  id="ob-city"
                  type="text"
                  value={companyCity}
                  onChange={(e) => setCompanyCity(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="ob-gst" className="text-xs font-semibold">GSTIN / Registration ID (optional)</label>
              <input
                id="ob-gst"
                type="text"
                value={gstin}
                onChange={(e) => setGstin(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs font-mono"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={validateStep1}
                className="px-5 py-2.5 rounded-[8px] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <span>Next: Branding</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
              <div className="space-y-1">
                <label htmlFor="ob-monogram" className="text-xs font-semibold">Monogram (2 letters)</label>
                <input
                  id="ob-monogram"
                  type="text"
                  maxLength={3}
                  value={logoText}
                  onChange={(e) => setLogoText(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs uppercase"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="ob-primary" className="text-xs font-semibold">Primary Report Color</label>
                <input
                  id="ob-primary"
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="w-full h-10 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] p-1"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="ob-accent" className="text-xs font-semibold">Accent Color</label>
                <input
                  id="ob-accent"
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="w-full h-10 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] p-1"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ob-logo-file" className="text-xs font-semibold">Upload Company Logo (PNG/SVG, &lt; 1 MB)</label>
              <input
                id="ob-logo-file"
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                className="block w-full text-xs text-[var(--ink-2)]"
              />
            </div>

            <div
              className="p-4 rounded-[10px] border border-[var(--line)] bg-[var(--surface-2)] flex items-center gap-3"
              style={{ borderLeftWidth: "4px", borderLeftColor: primaryColor }}
            >
              <div
                className="w-10 h-10 rounded-[8px] flex items-center justify-center text-white text-xs font-bold"
                style={{ backgroundColor: primaryColor }}
              >
                {logoDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logoDataUrl} alt="Logo preview" className="w-full h-full object-cover rounded-[8px]" />
                ) : (
                  logoText.toUpperCase() || "CC"
                )}
              </div>
              <div>
                <p className="text-sm font-semibold text-[var(--ink)]">{companyName || "Your Company"}</p>
                <p className="text-xs text-[var(--ink-2)]">{tagline}</p>
              </div>
            </div>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="px-5 py-2.5 rounded-[8px] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <span>Next: First Project</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <p className="text-xs text-[var(--ink-2)]">
              Optionally launch your first client project now, or leave the project name blank to go straight to your Dashboard.
            </p>

            <div className="space-y-1">
              <label htmlFor="ob-proj-name" className="text-xs font-semibold">First Project Name</label>
              <input
                id="ob-proj-name"
                type="text"
                value={firstProjName}
                onChange={(e) => setFirstProjName(e.target.value)}
                placeholder="e.g. Udaipur Passive Villa"
                className="w-full min-h-[40px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label htmlFor="ob-proj-client" className="text-xs font-semibold">Client Name</label>
                <input
                  id="ob-proj-client"
                  type="text"
                  value={firstClient}
                  onChange={(e) => setFirstClient(e.target.value)}
                  placeholder="Client name"
                  className="w-full min-h-[40px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="ob-proj-city" className="text-xs font-semibold">Climate Station</label>
                <select
                  id="ob-proj-city"
                  value={firstCity}
                  onChange={(e) => setFirstCity(e.target.value as CityKey)}
                  className="w-full min-h-[40px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs"
                >
                  {(Object.keys(CITIES_DATA) as CityKey[]).map((c) => (
                    <option key={c} value={c}>
                      {CITIES_DATA[c].name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="ob-proj-tpl" className="text-xs font-semibold">Template</label>
                <select
                  id="ob-proj-tpl"
                  value={firstTemplate}
                  onChange={(e) => setFirstTemplate(e.target.value as ProjectTemplateType)}
                  className="w-full min-h-[40px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs"
                >
                  {Object.values(PROJECT_TEMPLATES).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-4 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-[8px] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Create workspace &amp; open project</span>
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
