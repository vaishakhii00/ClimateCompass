/**
 * frontend/src/lib/api/mock_b2b.ts
 *
 * LocalStorage-persisted B2B workspace data store.
 *
 * // TODO(Person-1-API): Replace every function in this module with authenticated
 * REST calls once Person 1's backend exposes:
 *   - POST /api/v1/auth/company (company registration & onboarding)
 *   - GET/POST/PATCH/DELETE /api/v1/projects (+ versions, duplicate, compare)
 *   - GET/POST/PATCH/DELETE /api/v1/team (+ roles & invites)
 *   - GET/POST /api/v1/reports/share/{token} & /api/v1/feedback
 *   - GET/POST /api/v1/billing (plans, usage, Razorpay/Stripe checkout & invoices)
 */

import { DEFAULT_DESIGN } from "@/lib/constants";
import { predictDesignObjectives } from "@/lib/surrogate";
import { CityKey, DesignVariables } from "@/types";
import {
  BillingState,
  BuildingDimensions,
  CompanyBranding,
  EnvelopeExtras,
  FeedbackSubmission,
  ProjectRecord,
  ProjectTemplateType,
  TeamMember,
  UserRole,
} from "@/types/b2b";

const STORAGE_KEYS = {
  company: "cc_b2b_company_v1",
  projects: "cc_b2b_projects_v1",
  team: "cc_b2b_team_v1",
  billing: "cc_b2b_billing_v1",
  feedback: "cc_b2b_feedback_v1",
  activeRole: "cc_b2b_active_role_v1",
};

export interface ProjectTemplatePreset {
  id: ProjectTemplateType;
  label: string;
  subtitle: string;
  dimensions: BuildingDimensions;
  design: DesignVariables;
  extras: EnvelopeExtras;
}

export const PROJECT_TEMPLATES: Record<ProjectTemplateType, ProjectTemplatePreset> = {
  shelter: {
    id: "shelter",
    label: "Single-Zone Passive Shelter",
    subtitle: "Canonical 20 m² (5m × 4m) verified EnergyPlus reference footprint",
    dimensions: { length_m: 5, width_m: 4, floor_height_m: 3.0, floors: 1 },
    design: { ...DEFAULT_DESIGN },
    extras: {
      roof_type: "cool_roof_rcc",
      wall_material_id: "mat_clay_brick",
      floor_type: "slab_on_grade",
      glazing_type: "single_clear_6mm",
      louvre_type: "horizontal_overhang",
      louvre_angle_deg: 15,
      sun_hour: 13,
      sun_season: "summer",
    },
  },
  house: {
    id: "house",
    label: "Independent Passive House",
    subtitle: "60 m² residential home preset (10m × 6m, single or two storey)",
    dimensions: { length_m: 10, width_m: 6, floor_height_m: 3.1, floors: 1 },
    design: {
      roof_insulation_thickness: 100,
      wall_insulation_thickness: 50,
      wall_mass_class: "medium",
      roof_solar_absorptance: 0.35,
      wwr: 20,
      orientation: 180,
      shading_depth: 0.75,
      ventilation_ach: 6.0,
    },
    extras: {
      roof_type: "cool_roof_rcc",
      wall_material_id: "mat_clay_brick",
      floor_type: "slab_on_grade",
      glazing_type: "double_low_e",
      louvre_type: "horizontal_overhang",
      louvre_angle_deg: 20,
      sun_hour: 13,
      sun_season: "summer",
    },
  },
  apartment: {
    id: "apartment",
    label: "Mid-Rise Apartment Unit",
    subtitle: "55 m² multi-family dwelling (9.2m × 6m, shaded balcony facade)",
    dimensions: { length_m: 9.2, width_m: 6, floor_height_m: 3.0, floors: 4 },
    design: {
      roof_insulation_thickness: 75,
      wall_insulation_thickness: 50,
      wall_mass_class: "heavy",
      roof_solar_absorptance: 0.4,
      wwr: 25,
      orientation: 90,
      shading_depth: 0.9,
      ventilation_ach: 8.0,
    },
    extras: {
      roof_type: "insulated_deck",
      wall_material_id: "mat_concrete_heavy",
      floor_type: "terrazzo",
      glazing_type: "double_low_e",
      louvre_type: "egg_crate",
      louvre_angle_deg: 25,
      sun_hour: 14,
      sun_season: "summer",
    },
  },
  school: {
    id: "school",
    label: "Primary School Classroom Block",
    subtitle: "120 m² high-daylight ventilated block (15m × 8m, 2 floors)",
    dimensions: { length_m: 15, width_m: 8, floor_height_m: 3.5, floors: 2 },
    design: {
      roof_insulation_thickness: 125,
      wall_insulation_thickness: 75,
      wall_mass_class: "heavy",
      roof_solar_absorptance: 0.3,
      wwr: 30,
      orientation: 0,
      shading_depth: 1.0,
      ventilation_ach: 12.0,
    },
    extras: {
      roof_type: "cool_roof_rcc",
      wall_material_id: "mat_concrete_heavy",
      floor_type: "terrazzo",
      glazing_type: "double_low_e",
      louvre_type: "horizontal_overhang",
      louvre_angle_deg: 20,
      sun_hour: 11,
      sun_season: "equinox",
    },
  },
  clinic: {
    id: "clinic",
    label: "Rural Health Clinic",
    subtitle: "80 m² primary health centre (10m × 8m, thermal stability priority)",
    dimensions: { length_m: 10, width_m: 8, floor_height_m: 3.2, floors: 1 },
    design: {
      roof_insulation_thickness: 150,
      wall_insulation_thickness: 100,
      wall_mass_class: "heavy",
      roof_solar_absorptance: 0.3,
      wwr: 15,
      orientation: 0,
      shading_depth: 0.9,
      ventilation_ach: 6.0,
    },
    extras: {
      roof_type: "cool_roof_rcc",
      wall_material_id: "mat_concrete_heavy",
      floor_type: "raised_insulated",
      glazing_type: "double_low_e",
      louvre_type: "egg_crate",
      louvre_angle_deg: 30,
      sun_hour: 14,
      sun_season: "summer",
    },
  },
};

export const DEFAULT_COMPANY: CompanyBranding = {
  companyName: "TerraBuild Passive Studio",
  tagline: "Climate-Responsive Architecture & Advisory",
  gstinOrReg: "08AABCT1234F1Z5",
  primaryColor: "#0F766E",
  accentColor: "#C2410C",
  logoText: "TB",
  logoDataUrl: null,
  contactEmail: "projects@terrabuild.example",
  city: "Jodhpur, Rajasthan",
  onboardingCompleted: true,
};

const DEFAULT_TEAM: TeamMember[] = [
  {
    id: "usr-1",
    name: "Aarav Mehta",
    email: "aarav@terrabuild.example",
    role: "Admin",
    status: "Active",
    lastActive: "2026-12-15T11:20:00Z",
    projectsCount: 4,
  },
  {
    id: "usr-2",
    name: "Priya Nair",
    email: "priya@terrabuild.example",
    role: "Designer",
    status: "Active",
    lastActive: "2026-12-15T09:45:00Z",
    projectsCount: 3,
  },
  {
    id: "usr-3",
    name: "Rohan Deshmukh",
    email: "rohan@terrabuild.example",
    role: "Viewer",
    status: "Active",
    lastActive: "2026-12-14T17:10:00Z",
    projectsCount: 2,
  },
  {
    id: "usr-4",
    name: "Sunita Sharma (Client)",
    email: "sunita@marwar-housing.example",
    role: "Client",
    status: "Invited",
    lastActive: "2026-12-12T14:00:00Z",
    projectsCount: 1,
  },
];

export const DEFAULT_BILLING: BillingState = {
  currentPlanId: "studio_pro",
  billingCycle: "annual",
  projectsUsed: 4,
  projectsLimit: 25,
  teamSeatsUsed: 4,
  teamSeatsLimit: 10,
  pdfExportsThisMonth: 12,
  pdfExportsLimit: 100,
  invoices: [
    {
      id: "INV-2026-1201",
      date: "2026-12-01",
      amountInr: 4999,
      planName: "Studio Pro (Monthly Demo)",
      status: "Demo",
      gateway: "Razorpay (Stub)",
    },
    {
      id: "INV-2026-1101",
      date: "2026-11-01",
      amountInr: 4999,
      planName: "Studio Pro (Monthly Demo)",
      status: "Paid",
      gateway: "Stripe (Stub)",
    },
  ],
};

function makeSeedProjects(): ProjectRecord[] {
  const buildSeed = (
    id: string,
    name: string,
    clientName: string,
    city: CityKey,
    locationLabel: string,
    template: ProjectTemplateType,
    status: ProjectRecord["status"],
    confidence: ProjectRecord["confidence"],
    ownerName: string,
    shareToken: string
  ): ProjectRecord => {
    const tpl = PROJECT_TEMPLATES[template];
    const predBase = predictDesignObjectives(city, DEFAULT_DESIGN);
    const predOpt = predictDesignObjectives(city, tpl.design);
    const now = "2026-12-15T10:00:00Z";
    return {
      id,
      name,
      clientName,
      city,
      locationLabel,
      template,
      status,
      confidence,
      createdAt: "2026-12-02T09:00:00Z",
      updatedAt: now,
      ownerName,
      sharedWith: ["Aarav Mehta", "Priya Nair"],
      notes: `Pre-seeded ${tpl.label} project configured for ${locationLabel}.`,
      dimensions: { ...tpl.dimensions },
      extras: { ...tpl.extras },
      design: { ...tpl.design },
      baselineDesign: { ...DEFAULT_DESIGN },
      variants: [
        {
          id: `${id}-v-base`,
          name: "Conventional Baseline (R2)",
          createdAt: "2026-12-02T09:00:00Z",
          author: ownerName,
          design: { ...DEFAULT_DESIGN },
          dimensions: { ...tpl.dimensions },
          extras: { ...tpl.extras },
          predicted_O1_ml: predBase.O1_ml,
          predicted_O1_adapt: predBase.O1_adapt,
          predicted_O2: predBase.O2,
          isBaseline: true,
        },
        {
          id: `${id}-v-opt`,
          name: "Balanced Passive Variant",
          createdAt: now,
          author: ownerName,
          design: { ...tpl.design },
          dimensions: { ...tpl.dimensions },
          extras: { ...tpl.extras },
          predicted_O1_ml: predOpt.O1_ml,
          predicted_O1_adapt: predOpt.O1_adapt,
          predicted_O2: predOpt.O2,
        },
      ],
      versions: [
        {
          versionId: `${id}-rev1`,
          versionNumber: 1,
          savedAt: "2026-12-02T09:15:00Z",
          savedBy: ownerName,
          summary: "Initial template baseline imported",
          design: { ...DEFAULT_DESIGN },
          dimensions: { ...tpl.dimensions },
          extras: { ...tpl.extras },
          status: "Draft",
        },
        {
          versionId: `${id}-rev2`,
          versionNumber: 2,
          savedAt: now,
          savedBy: "Priya Nair",
          summary: "Applied cool roof coating & exterior shading overhangs",
          design: { ...tpl.design },
          dimensions: { ...tpl.dimensions },
          extras: { ...tpl.extras },
          status,
        },
      ],
      activity: [
        {
          id: `${id}-act1`,
          actor: ownerName,
          role: "Admin",
          action: `Created project from ${tpl.label} template`,
          timestamp: "2026-12-02T09:00:00Z",
        },
        {
          id: `${id}-act2`,
          actor: "Priya Nair",
          role: "Designer",
          action: "Updated roof insulation and exported builder spec",
          timestamp: now,
        },
      ],
      shareToken,
      selectedPackageId: "pkg_balanced",
    };
  };

  return [
    buildSeed(
      "proj-jodhpur-housing",
      "Marwar Desert EWS Shelter Cluster",
      "Marwar Housing Trust",
      "Jodhpur",
      "Jodhpur, Rajasthan",
      "shelter",
      "Completed",
      "Low",
      "Aarav Mehta",
      "marwar-jodhpur-2026"
    ),
    buildSeed(
      "proj-mumbai-apartments",
      "Konkan Coastal Passive Residences",
      "Konkan Urban Developers",
      "Mumbai",
      "Mumbai, Maharashtra",
      "apartment",
      "Completed",
      "Medium",
      "Priya Nair",
      "konkan-mumbai-2026"
    ),
    buildSeed(
      "proj-bengaluru-school",
      "Deccan Eco-Campus Classroom Block",
      "Vidya Public Foundation",
      "Bengaluru",
      "Bengaluru, Karnataka",
      "school",
      "Simulating",
      "Medium",
      "Priya Nair",
      "deccan-bengaluru-2026"
    ),
    buildSeed(
      "proj-shimla-clinic",
      "Himachal Solar-Passive Health Clinic",
      "HillCare Community Health",
      "Shimla",
      "Shimla, Himachal Pradesh",
      "clinic",
      "Draft",
      "Low",
      "Aarav Mehta",
      "himachal-shimla-2026"
    ),
  ];
}

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

// TODO(Person-1-API): Replace with GET/PUT /api/v1/auth/company
export function loadCompanyBranding(): CompanyBranding {
  return readStorage<CompanyBranding>(STORAGE_KEYS.company, DEFAULT_COMPANY);
}

export function saveCompanyBranding(next: CompanyBranding): CompanyBranding {
  writeStorage(STORAGE_KEYS.company, next);
  return next;
}

// TODO(Person-1-API): Replace with GET/POST/PATCH/DELETE /api/v1/projects
export function loadProjects(): ProjectRecord[] {
  const existing = readStorage<ProjectRecord[] | null>(STORAGE_KEYS.projects, null);
  if (existing && Array.isArray(existing) && existing.length > 0) return existing;
  const seeded = makeSeedProjects();
  writeStorage(STORAGE_KEYS.projects, seeded);
  return seeded;
}

export function saveProjects(list: ProjectRecord[]): ProjectRecord[] {
  writeStorage(STORAGE_KEYS.projects, list);
  return list;
}

export function getProjectByShareToken(token: string): ProjectRecord | null {
  const all = loadProjects();
  return all.find((p) => p.shareToken === token) || all[0] || null;
}

// TODO(Person-1-API): Replace with GET/POST/PATCH/DELETE /api/v1/team
export function loadTeamMembers(): TeamMember[] {
  return readStorage<TeamMember[]>(STORAGE_KEYS.team, DEFAULT_TEAM);
}

export function saveTeamMembers(list: TeamMember[]): TeamMember[] {
  writeStorage(STORAGE_KEYS.team, list);
  return list;
}

export function loadActiveRole(): UserRole {
  return readStorage<UserRole>(STORAGE_KEYS.activeRole, "Admin");
}

export function saveActiveRole(role: UserRole): UserRole {
  writeStorage(STORAGE_KEYS.activeRole, role);
  return role;
}

// TODO(Person-1-API): Replace with GET/POST /api/v1/billing
export function loadBillingState(): BillingState {
  return readStorage<BillingState>(STORAGE_KEYS.billing, DEFAULT_BILLING);
}

export function saveBillingState(next: BillingState): BillingState {
  writeStorage(STORAGE_KEYS.billing, next);
  return next;
}

// TODO(Person-1-API): Replace with GET/POST /api/v1/feedback
export function loadFeedbackList(): FeedbackSubmission[] {
  return readStorage<FeedbackSubmission[]>(STORAGE_KEYS.feedback, []);
}

export function submitFeedback(entry: Omit<FeedbackSubmission, "id" | "submittedAt">): FeedbackSubmission {
  const list = loadFeedbackList();
  const created: FeedbackSubmission = {
    ...entry,
    id: `fb-${Date.now()}`,
    submittedAt: new Date().toISOString(),
  };
  writeStorage(STORAGE_KEYS.feedback, [created, ...list]);
  return created;
}
