"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Plus,
  Search,
  LayoutGrid,
  Table as TableIcon,
  Copy,
  Trash2,
  Edit3,
  History,
  GitCompare,
  Users,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  RotateCcw,
} from "lucide-react";
import { useAppContext } from "@/context/AppContext";
import { CITIES_DATA } from "@/lib/constants";
import { PROJECT_TEMPLATES } from "@/lib/api/mock_b2b";
import { predictDesignObjectives } from "@/lib/surrogate";
import { CityKey } from "@/types";
import {
  ProjectRecord,
  ProjectStatus,
  ProjectTemplateType,
} from "@/types/b2b";
import { Dialog } from "@/components/ui/Dialog";
import { ConfidenceBadge } from "@/components/common/ConfidenceBadge";
import { TableRowsSkeleton } from "@/components/ui/Skeleton";

const STATUS_BADGE: Record<ProjectStatus, string> = {
  Completed: "bg-[var(--good)]/10 text-[var(--good)] border-[var(--good)]/30",
  Simulating: "bg-[var(--cool)]/10 text-[var(--cool)] border-[var(--cool)]/30",
  Draft: "bg-[var(--surface-2)] text-[var(--ink-2)] border-[var(--line)]",
  Archived: "bg-[var(--warn)]/10 text-[var(--warn)] border-[var(--warn)]/30",
};

function ProjectsContent() {
  const searchParams = useSearchParams();
  const { projects, updateProjects, team, activeRole, language, t, hydrated } = useAppContext();

  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | ProjectStatus>("ALL");
  const [templateFilter, setTemplateFilter] = useState<"ALL" | ProjectTemplateType>("ALL");
  const [sortBy, setSortBy] = useState<"updated" | "name" | "status">("updated");

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProjectRecord | null>(null);
  const [historyTarget, setHistoryTarget] = useState<ProjectRecord | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  // Form state & validation
  const [formName, setFormName] = useState("");
  const [formClient, setFormClient] = useState("");
  const [formCity, setFormCity] = useState<CityKey>("Jodhpur");
  const [formTemplate, setFormTemplate] = useState<ProjectTemplateType>("house");
  const [formStatus, setFormStatus] = useState<ProjectStatus>("Draft");
  const [formNotes, setFormNotes] = useState("");
  const [formSharedWith, setFormSharedWith] = useState<string[]>(["Aarav Mehta"]);
  const [formError, setFormError] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const canEdit = activeRole === "Admin" || activeRole === "Designer";

  useEffect(() => {
    if (searchParams?.get("create") === "1" && canEdit) {
      const t = setTimeout(() => {
        setEditingId(null);
        setFormName("");
        setFormClient("");
        setFormCity("Jodhpur");
        setFormTemplate("house");
        setFormStatus("Draft");
        setFormNotes("");
        setFormSharedWith([team[0]?.name || "Aarav Mehta"]);
        setFormError(null);
        setFormOpen(true);
      }, 0);
      return () => clearTimeout(t);
    }
  }, [searchParams, canEdit, team]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...projects]
      .filter((p) => {
        if (statusFilter !== "ALL" && p.status !== statusFilter) return false;
        if (templateFilter !== "ALL" && p.template !== templateFilter) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.clientName.toLowerCase().includes(q) ||
          p.locationLabel.toLowerCase().includes(q) ||
          p.template.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === "name") return a.name.localeCompare(b.name);
        if (sortBy === "status") return a.status.localeCompare(b.status);
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [projects, search, statusFilter, templateFilter, sortBy]);

  const workspaceActivity = useMemo(() => {
    return projects
      .flatMap((p) =>
        p.activity.map((a) => ({
          ...a,
          projectName: p.name,
          projectId: p.id,
        }))
      )
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 8);
  }, [projects]);

  const openCreateModal = () => {
    setEditingId(null);
    setFormName("");
    setFormClient("");
    setFormCity("Jodhpur");
    setFormTemplate("house");
    setFormStatus("Draft");
    setFormNotes("");
    setFormSharedWith([team[0]?.name || "Aarav Mehta"]);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (p: ProjectRecord) => {
    setEditingId(p.id);
    setFormName(p.name);
    setFormClient(p.clientName);
    setFormCity(p.city);
    setFormTemplate(p.template);
    setFormStatus(p.status);
    setFormNotes(p.notes);
    setFormSharedWith(p.sharedWith);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSaveProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (formName.trim().length < 3) {
      setFormError(
        language === "hi"
          ? "अपने प्रोजेक्ट के लिए कम से कम 3 अक्षरों का छोटा नाम लिखें।"
          : "Give your project a short name (at least 3 letters)."
      );
      return;
    }
    if (formClient.trim().length < 2) {
      setFormError(
        language === "hi"
          ? "कृपया बताएं कि यह डिज़ाइन किस क्लाइंट या संस्था के लिए है।"
          : "Please enter who this building is for (your client or company)."
      );
      return;
    }

    const now = new Date().toISOString();
    const cityInfo = CITIES_DATA[formCity];
    const tpl = PROJECT_TEMPLATES[formTemplate];

    if (editingId) {
      const next = projects.map((p) => {
        if (p.id !== editingId) return p;
        const nextVersionNum = (p.versions[p.versions.length - 1]?.versionNumber || 1) + 1;
        return {
          ...p,
          name: formName.trim(),
          clientName: formClient.trim(),
          city: formCity,
          locationLabel: `${cityInfo.name}, India`,
          template: formTemplate,
          status: formStatus,
          confidence: cityInfo.confidence,
          notes: formNotes.trim(),
          sharedWith: formSharedWith,
          updatedAt: now,
          versions: [
            ...p.versions,
            {
              versionId: `${p.id}-rev${nextVersionNum}`,
              versionNumber: nextVersionNum,
              savedAt: now,
              savedBy: team[0]?.name || "Workspace Editor",
              summary: `Edited metadata (${formStatus}, ${cityInfo.name})`,
              design: { ...p.design },
              dimensions: { ...p.dimensions },
              extras: { ...p.extras },
              status: formStatus,
            },
          ],
          activity: [
            {
              id: `act-${Date.now()}`,
              actor: team[0]?.name || "Workspace Editor",
              role: activeRole,
              action: `Updated project details (${formStatus})`,
              timestamp: now,
            },
            ...p.activity,
          ],
        };
      });
      updateProjects(next);
      setBannerMsg(`Updated "${formName.trim()}" and recorded version snapshot.`);
    } else {
      const id = `proj-${Date.now()}`;
      const predOpt = predictDesignObjectives(formCity, tpl.design);
      const created: ProjectRecord = {
        id,
        name: formName.trim(),
        clientName: formClient.trim(),
        city: formCity,
        locationLabel: `${cityInfo.name}, India`,
        template: formTemplate,
        status: formStatus,
        confidence: cityInfo.confidence,
        createdAt: now,
        updatedAt: now,
        ownerName: team[0]?.name || "Aarav Mehta",
        sharedWith: formSharedWith,
        notes: formNotes.trim() || tpl.subtitle,
        dimensions: { ...tpl.dimensions },
        extras: { ...tpl.extras },
        design: { ...tpl.design },
        baselineDesign: { ...tpl.design },
        variants: [
          {
            id: `${id}-v1`,
            name: `${tpl.label} Baseline`,
            createdAt: now,
            author: team[0]?.name || "Aarav Mehta",
            design: { ...tpl.design },
            dimensions: { ...tpl.dimensions },
            extras: { ...tpl.extras },
            predicted_O1_ml: predOpt.O1_ml,
            predicted_O1_adapt: predOpt.O1_adapt,
            predicted_O2: predOpt.O2,
            isBaseline: true,
          },
        ],
        versions: [
          {
            versionId: `${id}-rev1`,
            versionNumber: 1,
            savedAt: now,
            savedBy: team[0]?.name || "Aarav Mehta",
            summary: `Created from ${tpl.label} template`,
            design: { ...tpl.design },
            dimensions: { ...tpl.dimensions },
            extras: { ...tpl.extras },
            status: formStatus,
          },
        ],
        activity: [
          {
            id: `act-${Date.now()}`,
            actor: team[0]?.name || "Aarav Mehta",
            role: activeRole,
            action: `Created project from ${tpl.label} template`,
            timestamp: now,
          },
        ],
        shareToken: `${formCity.toLowerCase()}-${Date.now().toString(36)}`,
        selectedPackageId: "pkg_balanced",
      };
      updateProjects([created, ...projects]);
      setBannerMsg(`Created "${created.name}" from ${tpl.label} template.`);
    }

    setFormOpen(false);
  };

  const handleDuplicate = (p: ProjectRecord) => {
    const now = new Date().toISOString();
    const copy: ProjectRecord = {
      ...p,
      id: `proj-${Date.now()}`,
      name: `${p.name} (Copy)`,
      status: "Draft",
      createdAt: now,
      updatedAt: now,
      shareToken: `${p.city.toLowerCase()}-${Date.now().toString(36)}`,
      activity: [
        {
          id: `act-${Date.now()}`,
          actor: team[0]?.name || "Workspace Editor",
          role: activeRole,
          action: `Duplicated from "${p.name}"`,
          timestamp: now,
        },
        ...p.activity,
      ],
    };
    updateProjects([copy, ...projects]);
    setBannerMsg(`Duplicated "${p.name}" as "${copy.name}".`);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    updateProjects(projects.filter((p) => p.id !== deleteTarget.id));
    setCompareIds((prev) => prev.filter((id) => id !== deleteTarget.id));
    setBannerMsg(`Deleted project "${deleteTarget.name}".`);
    setDeleteTarget(null);
  };

  const handleRestoreVersion = (proj: ProjectRecord, versionId: string) => {
    const ver = proj.versions.find((v) => v.versionId === versionId);
    if (!ver) return;
    const now = new Date().toISOString();
    const nextNum = (proj.versions[proj.versions.length - 1]?.versionNumber || 1) + 1;
    const updated = projects.map((p) => {
      if (p.id !== proj.id) return p;
      return {
        ...p,
        design: { ...ver.design },
        dimensions: { ...ver.dimensions },
        extras: { ...ver.extras },
        status: ver.status,
        updatedAt: now,
        versions: [
          ...p.versions,
          {
            versionId: `${p.id}-rev${nextNum}`,
            versionNumber: nextNum,
            savedAt: now,
            savedBy: team[0]?.name || "Workspace Editor",
            summary: `Restored from v${ver.versionNumber}`,
            design: { ...ver.design },
            dimensions: { ...ver.dimensions },
            extras: { ...ver.extras },
            status: ver.status,
          },
        ],
        activity: [
          {
            id: `act-${Date.now()}`,
            actor: team[0]?.name || "Workspace Editor",
            role: activeRole,
            action: `Restored version v${ver.versionNumber}`,
            timestamp: now,
          },
          ...p.activity,
        ],
      };
    });
    updateProjects(updated);
    const refreshed = updated.find((p) => p.id === proj.id) || null;
    setHistoryTarget(refreshed);
    setBannerMsg(`Restored "${proj.name}" to snapshot v${ver.versionNumber}.`);
  };

  const toggleCompareSelection = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const comparedProjects = compareIds
    .map((id) => projects.find((p) => p.id === id))
    .filter((p): p is ProjectRecord => Boolean(p));

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--ink)]">
            {language === "hi" ? "आपके प्रोजेक्ट्स" : "Your Building Projects"}
          </h1>
          <p className="text-sm text-[var(--ink-2)]">
            {language === "hi"
              ? "तैयार टेम्पलेट से शुरू करें, बदलाव सहेजें और डिज़ाइनों की तुलना करें।"
              : "Start from a ready building template, save versions, and compare options side by side."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={comparedProjects.length !== 2}
            onClick={() => setCompareOpen(true)}
            className="min-h-[40px] px-3.5 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface)] text-xs font-semibold text-[var(--ink)] inline-flex items-center gap-1.5 disabled:opacity-45 hover:border-[var(--primary)]"
          >
            <GitCompare className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
            <span>Compare ({comparedProjects.length}/2)</span>
          </button>

          <button
            type="button"
            disabled={!canEdit}
            onClick={openCreateModal}
            title={canEdit ? "Create a new project" : "Viewers and Clients cannot create projects"}
            className="min-h-[40px] px-4 py-2 rounded-[8px] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm hover:opacity-90 disabled:opacity-50"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{language === "hi" ? "नया प्रोजेक्ट" : "New Project"}</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {bannerMsg && (
        <div
          role="status"
          className="p-3 rounded-[8px] border border-[var(--good)]/30 bg-[var(--good)]/10 text-xs font-medium text-[var(--ink)] flex items-center justify-between gap-3"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[var(--good)] shrink-0" aria-hidden="true" />
            {bannerMsg}
          </span>
          <button type="button" onClick={() => setBannerMsg(null)} className="text-[var(--ink-2)] hover:text-[var(--ink)]">
            Dismiss
          </button>
        </div>
      )}

      {/* Search, Filter, Sort & View Controls */}
      <div className="p-4 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-center">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-[var(--ink-2)] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects, clients, or cities..."
            aria-label="Search projects"
            className="w-full min-h-[40px] pl-9 pr-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "ALL" | ProjectStatus)}
          aria-label="Filter by status"
          className="min-h-[40px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs text-[var(--ink)]"
        >
          <option value="ALL">All statuses</option>
          <option value="Draft">Draft</option>
          <option value="Simulating">Simulating</option>
          <option value="Completed">Completed</option>
          <option value="Archived">Archived</option>
        </select>

        <select
          value={templateFilter}
          onChange={(e) => setTemplateFilter(e.target.value as "ALL" | ProjectTemplateType)}
          aria-label="Filter by template"
          className="min-h-[40px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs text-[var(--ink)]"
        >
          <option value="ALL">All templates</option>
          {Object.values(PROJECT_TEMPLATES).map((tpl) => (
            <option key={tpl.id} value={tpl.id}>
              {tpl.label}
            </option>
          ))}
        </select>

        <div className="flex items-center justify-between gap-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "updated" | "name" | "status")}
            aria-label="Sort projects"
            className="flex-1 min-h-[40px] px-2.5 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs text-[var(--ink)]"
          >
            <option value="updated">Sort: Updated</option>
            <option value="name">Sort: Name</option>
            <option value="status">Sort: Status</option>
          </select>

          <div className="flex rounded-[8px] border border-[var(--line)] overflow-hidden">
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              aria-label="Card view"
              aria-pressed={viewMode === "cards"}
              className={`p-2 ${viewMode === "cards" ? "bg-[var(--primary)] text-[var(--primary-contrast)]" : "bg-[var(--surface-2)] text-[var(--ink-2)]"}`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-label="Table view"
              aria-pressed={viewMode === "table"}
              className={`p-2 ${viewMode === "table" ? "bg-[var(--primary)] text-[var(--primary-contrast)]" : "bg-[var(--surface-2)] text-[var(--ink-2)]"}`}
            >
              <TableIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content + Workspace Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        <div className="xl:col-span-3">
          {!hydrated ? (
            <TableRowsSkeleton rows={4} />
          ) : filtered.length === 0 ? (
            <div className="p-10 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] text-center space-y-3">
              <p className="text-sm font-semibold text-[var(--ink)]">{t.states.emptyProjects}</p>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("ALL");
                  setTemplateFilter("ALL");
                }}
                className="px-4 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs font-semibold text-[var(--ink)]"
              >
                Reset filters
              </button>
            </div>
          ) : viewMode === "cards" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filtered.map((proj) => {
                const pred = predictDesignObjectives(proj.city, proj.design);
                const isSelectedForCompare = compareIds.includes(proj.id);
                return (
                  <article
                    key={proj.id}
                    className={`p-5 rounded-[var(--radius)] border bg-[var(--surface)] shadow-sm flex flex-col justify-between gap-4 transition ${
                      isSelectedForCompare ? "border-[var(--primary)] ring-1 ring-[var(--primary)]" : "border-[var(--line)]"
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <h2 className="text-base font-semibold text-[var(--ink)] truncate">{proj.name}</h2>
                          <p className="text-xs text-[var(--ink-2)]">
                            {proj.clientName} · {proj.locationLabel}
                          </p>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${STATUS_BADGE[proj.status]}`}
                        >
                          {proj.status}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-[var(--surface-2)] border border-[var(--line)] text-[11px] font-medium text-[var(--ink)] capitalize">
                          {proj.template}
                        </span>
                        <ConfidenceBadge tier={proj.confidence} />
                        <span className="text-[11px] text-[var(--ink-2)] tabular-nums">
                          {proj.dimensions.length_m}×{proj.dimensions.width_m}m · {proj.dimensions.floors}F
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 p-3 rounded-[8px] bg-[var(--surface-2)]/70 border border-[var(--line)] text-xs">
                        <div>
                          <p className="text-[11px] text-[var(--ink-2)]">Est. Discomfort (O1)</p>
                          <p className="font-bold text-[var(--ink)] tabular-nums">{pred.O1_ml.toFixed(1)}%</p>
                        </div>
                        <div>
                          <p className="text-[11px] text-[var(--ink-2)]">Est. Cooling/Heat (O2)</p>
                          <p className="font-bold text-[var(--ink)] tabular-nums">{pred.O2.toFixed(1)} kWh/m²</p>
                        </div>
                      </div>

                      <p className="text-[11px] text-[var(--ink-2)]">
                        Shared with: {proj.sharedWith.join(", ") || "Only owner"} · v{proj.versions.length}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={`/evaluate?project=${encodeURIComponent(proj.id)}&city=${encodeURIComponent(proj.city)}`}
                          className="px-2.5 py-1.5 rounded-[6px] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <span>Studio</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </Link>
                        <Link
                          href={`/reports?project=${encodeURIComponent(proj.id)}`}
                          className="px-2.5 py-1.5 rounded-[6px] border border-[var(--line)] bg-[var(--surface-2)] text-xs font-semibold text-[var(--ink)]"
                        >
                          Report
                        </Link>
                        <button
                          type="button"
                          onClick={() => toggleCompareSelection(proj.id)}
                          aria-pressed={isSelectedForCompare}
                          className={`px-2.5 py-1.5 rounded-[6px] border text-xs font-semibold ${
                            isSelectedForCompare
                              ? "border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]"
                              : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink-2)] hover:text-[var(--ink)]"
                          }`}
                        >
                          {isSelectedForCompare ? "Selected" : "Compare"}
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setHistoryTarget(proj)}
                          title="Version history"
                          aria-label={`Version history for ${proj.name}`}
                          className="p-1.5 rounded-[6px] text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)]"
                        >
                          <History className="w-4 h-4" />
                        </button>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(proj)}
                              title="Edit project"
                              aria-label={`Edit ${proj.name}`}
                              className="p-1.5 rounded-[6px] text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)]"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicate(proj)}
                              title="Duplicate project"
                              aria-label={`Duplicate ${proj.name}`}
                              className="p-1.5 rounded-[6px] text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)]"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(proj)}
                              title="Delete project"
                              aria-label={`Delete ${proj.name}`}
                              className="p-1.5 rounded-[6px] text-[var(--bad)] hover:bg-[var(--bad)]/10"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--line)] bg-[var(--surface-2)] text-[var(--ink-2)]">
                    <th className="py-3 px-4 font-semibold">Project</th>
                    <th className="py-3 px-3 font-semibold">City</th>
                    <th className="py-3 px-3 font-semibold">Template</th>
                    <th className="py-3 px-3 font-semibold">Status</th>
                    <th className="py-3 px-3 font-semibold text-right">Versions</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {filtered.map((proj) => (
                    <tr key={proj.id} className="hover:bg-[var(--surface-2)]/50">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[var(--ink)]">{proj.name}</p>
                        <p className="text-[11px] text-[var(--ink-2)]">{proj.clientName}</p>
                      </td>
                      <td className="py-3 px-3">{proj.locationLabel}</td>
                      <td className="py-3 px-3 capitalize">{proj.template}</td>
                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${STATUS_BADGE[proj.status]}`}>
                          {proj.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums">v{proj.versions.length}</td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        <Link
                          href={`/evaluate?project=${encodeURIComponent(proj.id)}&city=${encodeURIComponent(proj.city)}`}
                          className="text-[var(--primary)] font-semibold hover:underline"
                        >
                          Studio
                        </Link>
                        <Link
                          href={`/reports?project=${encodeURIComponent(proj.id)}`}
                          className="text-[var(--ink)] font-semibold hover:underline"
                        >
                          Report
                        </Link>
                        <button
                          type="button"
                          onClick={() => toggleCompareSelection(proj.id)}
                          className="text-[var(--link)] font-semibold hover:underline"
                        >
                          {compareIds.includes(proj.id) ? "Selected" : "Compare"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setHistoryTarget(proj)}
                          className="text-[var(--ink-2)] hover:text-[var(--ink)] font-semibold"
                        >
                          History
                        </button>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(proj)}
                              className="text-[var(--ink)] font-semibold hover:underline"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicate(proj)}
                              className="text-[var(--ink-2)] hover:text-[var(--ink)] font-semibold"
                            >
                              Duplicate
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(proj)}
                              className="text-[var(--bad)] font-semibold hover:underline"
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Team Workspace Activity Feed */}
        <aside className="p-5 rounded-[var(--radius)] border border-[var(--line)] bg-[var(--surface)] shadow-sm space-y-4 h-fit">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--ink)] flex items-center gap-2">
              <Users className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
              <span>Team Workspace Feed</span>
            </h2>
            <Link href="/team" className="text-[11px] font-semibold text-[var(--link)] hover:underline">
              Team →
            </Link>
          </div>
          <div className="space-y-3 divide-y divide-[var(--line)]">
            {workspaceActivity.map((item) => (
              <div key={item.id} className="pt-3 first:pt-0 text-xs space-y-0.5">
                <p className="font-semibold text-[var(--ink)]">
                  {item.actor}{" "}
                  <span className="font-normal text-[var(--ink-2)]">({item.role})</span>
                </p>
                <p className="text-[var(--ink-2)]">{item.action}</p>
                <p className="text-[11px] text-[var(--primary)] truncate">{item.projectName}</p>
              </div>
            ))}
          </div>
        </aside>
      </div>

      {/* Create / Edit Modal */}
      <Dialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? "Edit Project" : "New Project from Template"}
        description="Templates pre-fill building dimensions, thermal mass, glazing, and shading parameters."
      >
        <form onSubmit={handleSaveProject} className="space-y-4">
          {formError && (
            <div role="alert" className="p-3 rounded-[8px] border border-[var(--bad)]/40 bg-[var(--bad)]/10 text-xs text-[var(--bad)] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="space-y-1">
            <label htmlFor="proj-name" className="text-xs font-semibold text-[var(--ink)]">
              Project Name *
            </label>
            <input
              id="proj-name"
              type="text"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="e.g. Jaipur Affordable Passive Block"
              className="w-full min-h-[40px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs text-[var(--ink)]"
              required
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="proj-client" className="text-xs font-semibold text-[var(--ink)]">
              Client / Organization *
            </label>
            <input
              id="proj-client"
              type="text"
              value={formClient}
              onChange={(e) => setFormClient(e.target.value)}
              placeholder="e.g. Rajasthan Housing Board"
              className="w-full min-h-[40px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs text-[var(--ink)]"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="proj-city" className="text-xs font-semibold text-[var(--ink)]">
                Reference Climate Station
              </label>
              <select
                id="proj-city"
                value={formCity}
                onChange={(e) => setFormCity(e.target.value as CityKey)}
                className="w-full min-h-[40px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs text-[var(--ink)]"
              >
                {(Object.keys(CITIES_DATA) as CityKey[]).map((c) => (
                  <option key={c} value={c}>
                    {CITIES_DATA[c].name} ({CITIES_DATA[c].zone})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="proj-status" className="text-xs font-semibold text-[var(--ink)]">
                Status
              </label>
              <select
                id="proj-status"
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value as ProjectStatus)}
                className="w-full min-h-[40px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs text-[var(--ink)]"
              >
                <option value="Draft">Draft</option>
                <option value="Simulating">Simulating</option>
                <option value="Completed">Completed</option>
                <option value="Archived">Archived</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="proj-template" className="text-xs font-semibold text-[var(--ink)]">
              Building Template
            </label>
            <select
              id="proj-template"
              value={formTemplate}
              onChange={(e) => setFormTemplate(e.target.value as ProjectTemplateType)}
              className="w-full min-h-[40px] px-3 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs text-[var(--ink)]"
            >
              {Object.values(PROJECT_TEMPLATES).map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.label} — {tpl.dimensions.length_m}×{tpl.dimensions.width_m}m ({tpl.dimensions.floors}F)
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[var(--ink)]">Share with Team Members</label>
            <div className="flex flex-wrap gap-2 pt-1">
              {team.map((member) => {
                const checked = formSharedWith.includes(member.name);
                return (
                  <label
                    key={member.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] border border-[var(--line)] bg-[var(--surface-2)] text-xs cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setFormSharedWith((prev) =>
                          checked ? prev.filter((x) => x !== member.name) : [...prev, member.name]
                        )
                      }
                    />
                    <span>{member.name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="proj-notes" className="text-xs font-semibold text-[var(--ink)]">
              Project Notes
            </label>
            <textarea
              id="proj-notes"
              rows={2}
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              className="w-full p-2.5 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs text-[var(--ink)]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs font-semibold text-[var(--ink)]"
            >
              {language === "hi" ? "रद्द करें" : "Cancel"}
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-[8px] bg-[var(--primary)] text-[var(--primary-contrast)] text-xs font-semibold"
            >
              {editingId
                ? language === "hi"
                  ? "बदलाव सहेजें"
                  : "Save project updates"
                : language === "hi"
                  ? "प्रोजेक्ट बनाएं"
                  : "Save & start project"}
            </button>
          </div>
        </form>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={language === "hi" ? "प्रोजेक्ट हटाएं?" : "Delete this project?"}
        description={
          language === "hi"
            ? "इससे आपका प्रोजेक्ट और इसके सहेजे गए डिज़ाइन इस कार्यक्षेत्र से हमेशा के लिए हट जाएंगे।"
            : "This permanently removes your project and all saved design versions from your workspace."
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--ink)]">
            {language === "hi" ? (
              <>
                क्या आप वाकई <span className="font-semibold">{deleteTarget?.name}</span> को हटाना चाहते हैं?
              </>
            ) : (
              <>
                Remove <span className="font-semibold">{deleteTarget?.name}</span> from your workspace? You can't undo this step.
              </>
            )}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="px-4 py-2 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)] text-xs font-semibold"
            >
              {language === "hi" ? "नहीं, रखें" : "Keep project"}
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              className="px-4 py-2 rounded-[8px] bg-[var(--bad)] text-white text-xs font-semibold"
            >
              {language === "hi" ? "हां, हटाएं" : "Yes, delete project"}
            </button>
          </div>
        </div>
      </Dialog>

      {/* Version History Dialog */}
      <Dialog
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        title={`Version History — ${historyTarget?.name || ""}`}
        description="Restore any saved snapshot to revert envelope parameters and dimensions."
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-3">
          {historyTarget?.versions
            .slice()
            .reverse()
            .map((v) => (
              <div
                key={v.versionId}
                className="p-3.5 rounded-[8px] border border-[var(--line)] bg-[var(--surface-2)]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[var(--ink)]">v{v.versionNumber}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${STATUS_BADGE[v.status]}`}>
                      {v.status}
                    </span>
                    <span className="text-[var(--ink-2)]">by {v.savedBy}</span>
                  </div>
                  <p className="text-[var(--ink)]">{v.summary}</p>
                  <p className="text-[11px] text-[var(--ink-2)]">
                    Roof {v.design.roof_insulation_thickness}mm · Wall {v.design.wall_insulation_thickness}mm · WWR {v.design.wwr}% · {v.dimensions.length_m}×{v.dimensions.width_m}m
                  </p>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => handleRestoreVersion(historyTarget, v.versionId)}
                    className="px-3 py-1.5 rounded-[6px] border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--primary)] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[var(--primary)]" />
                    <span>Restore</span>
                  </button>
                )}
              </div>
            ))}
        </div>
      </Dialog>

      {/* Side-by-Side Compare Two Projects Dialog */}
      <Dialog
        open={compareOpen && comparedProjects.length === 2}
        onClose={() => setCompareOpen(false)}
        title="Side-by-Side Project Comparison"
        maxWidthClass="max-w-3xl"
      >
        {comparedProjects.length === 2 && (() => {
          const [pA, pB] = comparedProjects;
          const predA = predictDesignObjectives(pA.city, pA.design);
          const predB = predictDesignObjectives(pB.city, pB.design);
          const rows: Array<[string, string, string]> = [
            ["Client", pA.clientName, pB.clientName],
            ["Climate Station", pA.locationLabel, pB.locationLabel],
            ["Confidence Tier", pA.confidence, pB.confidence],
            ["Template", pA.template, pB.template],
            ["Dimensions", `${pA.dimensions.length_m}×${pA.dimensions.width_m}×${pA.dimensions.floor_height_m}m (${pA.dimensions.floors}F)`, `${pB.dimensions.length_m}×${pB.dimensions.width_m}×${pB.dimensions.floor_height_m}m (${pB.dimensions.floors}F)`],
            ["Roof Insulation", `${pA.design.roof_insulation_thickness} mm`, `${pB.design.roof_insulation_thickness} mm`],
            ["Wall Insulation", `${pA.design.wall_insulation_thickness} mm (${pA.design.wall_mass_class})`, `${pB.design.wall_insulation_thickness} mm (${pB.design.wall_mass_class})`],
            ["Roof Absorptance", pA.design.roof_solar_absorptance.toFixed(2), pB.design.roof_solar_absorptance.toFixed(2)],
            ["WWR & Overhang", `${pA.design.wwr}% · ${pA.design.shading_depth}m`, `${pB.design.wwr}% · ${pB.design.shading_depth}m`],
            ["Discomfort Hours (O1 ML)", `${predA.O1_ml.toFixed(1)}%`, `${predB.O1_ml.toFixed(1)}%`],
            ["HVAC Energy Demand (O2)", `${predA.O2.toFixed(1)} kWh/m²/yr`, `${predB.O2.toFixed(1)} kWh/m²/yr`],
          ];
          return (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--line)] bg-[var(--surface-2)]">
                    <th className="py-2.5 px-3 font-semibold">Attribute</th>
                    <th className="py-2.5 px-3 font-semibold">{pA.name}</th>
                    <th className="py-2.5 px-3 font-semibold">{pB.name}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {rows.map(([label, a, b]) => (
                    <tr key={label}>
                      <td className="py-2 px-3 font-medium text-[var(--ink-2)]">{label}</td>
                      <td className="py-2 px-3 font-semibold text-[var(--ink)]">{a}</td>
                      <td className="py-2 px-3 font-semibold text-[var(--ink)]">{b}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })()}
      </Dialog>
    </div>
  );
}

export default function ProjectsPage() {
  return (
    <Suspense fallback={<TableRowsSkeleton rows={4} />}>
      <ProjectsContent />
    </Suspense>
  );
}
