import { CityKey, ConfidenceTier, DesignVariables, EvaluationPackagesResponse, PassivePackage } from "./index";

export type UserRole = "Admin" | "Designer" | "Viewer" | "Client";

export type ProjectStatus = "Draft" | "Simulating" | "Completed" | "Archived";

export type ProjectTemplateType = "house" | "apartment" | "school" | "clinic" | "shelter";

export type ExperienceMode = "beginner" | "expert";

export interface BuildingDimensions {
  length_m: number;     // 3 - 50 m
  width_m: number;      // 3 - 40 m
  floor_height_m: number; // 2.4 - 4.5 m
  floors: number;       // 1 - 12
}

export interface EnvelopeExtras {
  roof_type: "rcc_slab" | "insulated_deck" | "cool_roof_rcc";
  wall_material_id: string;
  floor_type: "slab_on_grade" | "raised_insulated" | "terrazzo";
  glazing_type: "single_clear_6mm" | "double_low_e" | "tinted_solar";
  louvre_type: "none" | "horizontal_overhang" | "vertical_fins" | "egg_crate";
  louvre_angle_deg: number; // 0 - 60
  sun_hour: number;         // 6 - 18 (for 3D sun path preview)
  sun_season: "summer" | "equinox" | "winter";
}

export interface DesignVariant {
  id: string;
  name: string;
  createdAt: string;
  author: string;
  design: DesignVariables;
  dimensions: BuildingDimensions;
  extras: EnvelopeExtras;
  predicted_O1_ml: number;
  predicted_O1_adapt: number;
  predicted_O2: number;
  isBaseline?: boolean;
  notes?: string;
}

export interface ProjectVersion {
  versionId: string;
  versionNumber: number;
  savedAt: string;
  savedBy: string;
  summary: string;
  design: DesignVariables;
  dimensions: BuildingDimensions;
  extras: EnvelopeExtras;
  status: ProjectStatus;
}

export interface ProjectActivity {
  id: string;
  actor: string;
  role: UserRole;
  action: string;
  timestamp: string;
}

export interface ProjectRecord {
  id: string;
  name: string;
  clientName: string;
  city: CityKey;
  locationLabel: string;
  template: ProjectTemplateType;
  status: ProjectStatus;
  confidence: ConfidenceTier;
  createdAt: string;
  updatedAt: string;
  ownerName: string;
  sharedWith: string[];
  notes: string;
  dimensions: BuildingDimensions;
  extras: EnvelopeExtras;
  design: DesignVariables;
  baselineDesign: DesignVariables;
  variants: DesignVariant[];
  versions: ProjectVersion[];
  activity: ProjectActivity[];
  shareToken: string;
  lastPackages?: EvaluationPackagesResponse | null;
  selectedPackageId?: PassivePackage["id"];
}

export interface CompanyBranding {
  companyName: string;
  tagline: string;
  gstinOrReg: string;
  primaryColor: string;
  accentColor: string;
  logoText: string;
  logoDataUrl: string | null;
  contactEmail: string;
  city: string;
  onboardingCompleted: boolean;
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: "Active" | "Invited";
  lastActive: string;
  projectsCount: number;
}

export interface FeedbackSubmission {
  id: string;
  projectId?: string;
  shareToken?: string;
  rating: number; // 1 - 5
  npsScore: number; // 0 - 10
  comment: string;
  submittedBy: string;
  submittedAt: string;
}

export interface BillingInvoice {
  id: string;
  date: string;
  amountInr: number;
  planName: string;
  status: "Paid" | "Pending" | "Demo";
  gateway: "Razorpay (Stub)" | "Stripe (Stub)";
}

export interface BillingState {
  currentPlanId: "starter" | "studio_pro" | "enterprise";
  billingCycle: "monthly" | "annual";
  projectsUsed: number;
  projectsLimit: number;
  teamSeatsUsed: number;
  teamSeatsLimit: number;
  pdfExportsThisMonth: number;
  pdfExportsLimit: number;
  invoices: BillingInvoice[];
}

export interface ApiHealthInfo {
  reachable: boolean;
  status: "healthy" | "uninitialized" | "unreachable";
  version: string;
  manifestChecksum: string | null;
  cachedArtifactsCount: number;
  liveEnergyPlusRuntime: boolean;
  checkedAt: string;
  error?: string;
}
