/**
 * frontend/src/lib/api/client.ts
 *
 * Typed REST API client layer connecting the ClimateCompass B2B frontend
 * to Person 1's FastAPI backend (/api/v1/*).
 *
 * Every backend call flows through `requestJson`, handles timeouts and HTTP errors
 * consistently, and returns `{ data, source, endpoint, latencyMs }` so the UI can
 * surface live API connectivity vs deterministic offline artifact fallback.
 */

import {
  BuildingType,
  CityKey,
  ClothingType,
  CoolingType,
  EvaluationPackagesResponse,
  LocationMatchResponse,
  UserFeel,
  UserPriority,
} from "@/types";
import { ApiHealthInfo } from "@/types/b2b";
import { matchLocation as offlineMatchLocation, evaluateQuestionnaire as offlineEvaluateQuestionnaire } from "@/lib/api";

export const DEFAULT_API_ORIGIN =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/v1\/?$/, "") || "http://127.0.0.1:8000";

export const API_V1_BASE = `${DEFAULT_API_ORIGIN}/api/v1`;

export class ApiClientError extends Error {
  status: number;
  endpoint: string;
  details?: string;

  constructor(message: string, status: number, endpoint: string, details?: string) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.endpoint = endpoint;
    this.details = details;
  }
}

export type DataSourceOrigin = "live-api" | "offline-fallback" | "mock-b2b";

export interface ApiEnvelope<T> {
  data: T;
  source: DataSourceOrigin;
  endpoint: string;
  latencyMs: number;
  warning?: string;
}

export interface ControlApiMapping {
  controlGroup: string;
  endpoint: string;
  method: "GET" | "POST";
  requestFields: string[];
  responseFields: string[];
  notes: string;
}

/**
 * Explicit Control -> Person 1 API Endpoint -> Request/Response Map
 * Rendered inside Design Studio and documented in README.md.
 */
export const CONTROL_API_MAP: ControlApiMapping[] = [
  {
    controlGroup: "System Health & Manifest Guard",
    endpoint: "/api/v1/health",
    method: "GET",
    requestFields: [],
    responseFields: ["status", "version", "manifest_checksum", "cached_artifacts_count", "live_energyplus_runtime"],
    notes: "Verifies 161 SHA-256 precomputed artifacts are loaded on Person 1's FastAPI server.",
  },
  {
    controlGroup: "City / Station Selector & Map",
    endpoint: "/api/v1/cities",
    method: "GET",
    requestFields: [],
    responseFields: ["cities[].city", "cities[].zone", "cities[].confidence_tier", "cities[].coordinates"],
    notes: "Loads simulated Indian climate stations and Decision D-017 confidence tiers.",
  },
  {
    controlGroup: "Location Search & Nearest Station Match",
    endpoint: "/api/v1/match",
    method: "GET",
    requestFields: ["query", "lat", "lon"],
    responseFields: ["matched_city_key", "distance_km", "is_direct_station", "nearest_match_notice"],
    notes: "Matches any Indian pin/city to the nearest simulated EPW weather station via Haversine distance.",
  },
  {
    controlGroup: "Climate Profile & Future Scenarios (+1.5C / +3.0C)",
    endpoint: "/api/v1/cities/{city}/climate",
    method: "GET",
    requestFields: ["city"],
    responseFields: ["baseline_climate", "future_scenarios", "applicability_pct", "spearman_rho"],
    notes: "Returns baseline and morphed future climate summaries plus DB II envelope applicability.",
  },
  {
    controlGroup: "Regional Comfort Norms & DB II Comparison",
    endpoint: "/api/v1/cities/{city}/comfort-norms",
    method: "GET",
    requestFields: ["city"],
    responseFields: ["monthly_climate_summary", "occupant_preferences_db2", "r2_baseline"],
    notes: "Provides EPW monthly dry-bulb means and ASHRAE DB II comfort vote distributions (flags Shimla D-011).",
  },
  {
    controlGroup: "Occupant Comfort Survey & Fit Score",
    endpoint: "/api/v1/profile/evaluate",
    method: "POST",
    requestFields: ["city", "building_type", "usually_feel", "hours_occupied", "has_cooling", "priority", "future_climate"],
    responseFields: ["packages.budget", "packages.balanced", "packages.best_comfort", "comfort_fit_score", "cost_range"],
    notes: "Evaluates user profile against city comfort norms and returns 3 Pareto-backed packages.",
  },
  {
    controlGroup: "Package Recommendations (Budget / Balanced / Best-comfort)",
    endpoint: "/api/v1/packages",
    method: "GET",
    requestFields: ["city", "building_type", "priority", "future_climate"],
    responseFields: ["budget", "balanced", "best_comfort", "cost_disclaimer"],
    notes: "Retrieves verified Pareto packages with CPWD DSR null-gated cost ranges (Decision D-025).",
  },
  {
    controlGroup: "8 Envelope Sliders & Nearest Pareto Comparison",
    endpoint: "/api/v1/designs/pareto",
    method: "GET",
    requestFields: ["city", "building_type", "verified_only"],
    responseFields: ["designs[].pareto_id", "designs[].O1_ml", "designs[].O1_adapt", "designs[].O2", "designs[].is_verified"],
    notes: "Fetches the 100 NSGA-II Pareto designs (and 10 EnergyPlus-verified points) used by the surrogate & comparator.",
  },
  {
    controlGroup: "SHAP Feature Importance & Material Drivers",
    endpoint: "/api/v1/designs/{id}/explain",
    method: "GET",
    requestFields: ["id", "city"],
    responseFields: ["drivers[].feature", "drivers[].shap_value", "drivers[].direction"],
    notes: "Returns TreeExplainer SHAP driver contributions for a Pareto design.",
  },
  {
    controlGroup: "Builder-Ready PDF Report Export",
    endpoint: "/api/v1/export/pdf",
    method: "POST",
    requestFields: ["package_data", "profile", "language", "project_title"],
    responseFields: ["application/pdf (binary stream)"],
    notes: "Compiles vector ReportLab PDF with EN/HI Devanagari support and SHA-256 manifest footer.",
  },
];

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 4500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(init.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function requestJson<T>(
  path: string,
  init?: RequestInit,
  timeoutMs = 4500
): Promise<{ data: T; latencyMs: number; endpoint: string }> {
  const endpoint = path.startsWith("http") ? path : `${API_V1_BASE}${path.startsWith("/") ? path : `/${path}`}`;
  const start = typeof performance !== "undefined" ? performance.now() : Date.now();

  let res: Response;
  try {
    res = await fetchWithTimeout(endpoint, init, timeoutMs);
  } catch (err) {
    const message = err instanceof Error && err.name === "AbortError"
      ? `Request timed out after ${timeoutMs}ms`
      : "Person 1 FastAPI server unreachable";
    throw new ApiClientError(message, 0, endpoint);
  }

  if (!res.ok) {
    let detail = "";
    try {
      detail = await res.text();
    } catch {}
    throw new ApiClientError(`HTTP ${res.status} from ${endpoint}`, res.status, endpoint, detail);
  }

  const data = (await res.json()) as T;
  const end = typeof performance !== "undefined" ? performance.now() : Date.now();
  return { data, latencyMs: Math.round(end - start), endpoint };
}

export async function checkBackendHealth(): Promise<ApiHealthInfo> {
  const checkedAt = new Date().toISOString();
  try {
    const { data } = await requestJson<{
      status: string;
      version: string;
      manifest_checksum: string;
      cached_artifacts_count: number;
      live_energyplus_runtime: boolean;
    }>("/health", { method: "GET" }, 2500);

    return {
      reachable: true,
      status: data.status === "healthy" ? "healthy" : "uninitialized",
      version: data.version || "2.0.0",
      manifestChecksum: data.manifest_checksum || null,
      cachedArtifactsCount: Number(data.cached_artifacts_count || 0),
      liveEnergyPlusRuntime: Boolean(data.live_energyplus_runtime),
      checkedAt,
    };
  } catch (err) {
    return {
      reachable: false,
      status: "unreachable",
      version: "2.0.0",
      manifestChecksum: null,
      cachedArtifactsCount: 0,
      liveEnergyPlusRuntime: false,
      checkedAt,
      error: err instanceof Error ? err.message : "Backend offline",
    };
  }
}

export async function fetchCitiesFromApi(): Promise<ApiEnvelope<unknown>> {
  try {
    const { data, latencyMs, endpoint } = await requestJson<unknown>("/cities");
    return { data, source: "live-api", endpoint, latencyMs };
  } catch (err) {
    const citiesJson = (await import("@/data/cities.json")).default;
    return {
      data: citiesJson,
      source: "offline-fallback",
      endpoint: `${API_V1_BASE}/cities`,
      latencyMs: 0,
      warning: err instanceof Error ? err.message : "Using bundled city dataset",
    };
  }
}

export async function matchLocationWithApi(
  query: string,
  lat?: number,
  lon?: number
): Promise<ApiEnvelope<LocationMatchResponse>> {
  const params = new URLSearchParams({ query });
  if (lat !== undefined) params.set("lat", String(lat));
  if (lon !== undefined) params.set("lon", String(lon));

  try {
    const { data, latencyMs, endpoint } = await requestJson<LocationMatchResponse>(`/match?${params.toString()}`);
    return { data, source: "live-api", endpoint, latencyMs };
  } catch (err) {
    const fallback = await offlineMatchLocation(query, lat, lon);
    return {
      data: fallback,
      source: "offline-fallback",
      endpoint: `${API_V1_BASE}/match`,
      latencyMs: 0,
      warning: err instanceof Error ? err.message : "Offline station matching active",
    };
  }
}

export async function evaluateProfileWithApi(params: {
  city: CityKey;
  building_type: BuildingType;
  usually_feel: UserFeel;
  hours_occupied: number;
  has_cooling: CoolingType;
  summer_clothing: ClothingType;
  winter_clothing: ClothingType;
  priority: UserPriority;
  future_climate: boolean;
}): Promise<ApiEnvelope<EvaluationPackagesResponse>> {
  try {
    const { data, latencyMs, endpoint } = await requestJson<EvaluationPackagesResponse>("/profile/evaluate", {
      method: "POST",
      body: JSON.stringify(params),
    });
    return { data, source: "live-api", endpoint, latencyMs };
  } catch (err) {
    const fallback = await offlineEvaluateQuestionnaire(params);
    return {
      data: fallback,
      source: "offline-fallback",
      endpoint: `${API_V1_BASE}/profile/evaluate`,
      latencyMs: 0,
      warning: err instanceof Error ? err.message : "Using precomputed local Pareto package artifacts",
    };
  }
}

export async function fetchParetoWithApi(city: CityKey, verifiedOnly = false): Promise<ApiEnvelope<unknown[]>> {
  const qs = new URLSearchParams({ city, verified_only: String(verifiedOnly) });
  try {
    const { data, latencyMs, endpoint } = await requestJson<{ designs?: unknown[] } | unknown[]>(
      `/designs/pareto?${qs.toString()}`
    );
    const list = Array.isArray(data) ? data : data.designs || [];
    return { data: list, source: "live-api", endpoint, latencyMs };
  } catch (err) {
    const map: Record<CityKey, () => Promise<{ default: unknown[] }>> = {
      Jodhpur: () => import("@/data/pareto_Jodhpur.json"),
      Mumbai: () => import("@/data/pareto_Mumbai.json"),
      New_Delhi: () => import("@/data/pareto_New_Delhi.json"),
      Bengaluru: () => import("@/data/pareto_Bengaluru.json"),
      Shimla: () => import("@/data/pareto_Shimla.json"),
    };
    const mod = await map[city]();
    const list = verifiedOnly ? mod.default.filter((d: any) => Boolean(d.is_verified)) : mod.default;
    return {
      data: list,
      source: "offline-fallback",
      endpoint: `${API_V1_BASE}/designs/pareto`,
      latencyMs: 0,
      warning: err instanceof Error ? err.message : "Using bundled Pareto dataset",
    };
  }
}

export async function fetchDesignExplainWithApi(designId: string, city: CityKey): Promise<ApiEnvelope<unknown>> {
  try {
    const { data, latencyMs, endpoint } = await requestJson<unknown>(
      `/designs/${encodeURIComponent(designId)}/explain?city=${encodeURIComponent(city)}`
    );
    return { data, source: "live-api", endpoint, latencyMs };
  } catch (err) {
    const shapSummary = (await import("@/data/shap_summary.json")).default;
    return {
      data: shapSummary,
      source: "offline-fallback",
      endpoint: `${API_V1_BASE}/designs/${designId}/explain`,
      latencyMs: 0,
      warning: err instanceof Error ? err.message : "Using bundled SHAP summary",
    };
  }
}

export async function fetchCityComfortNormsWithApi(city: CityKey): Promise<ApiEnvelope<unknown>> {
  try {
    const { data, latencyMs, endpoint } = await requestJson<unknown>(`/cities/${encodeURIComponent(city)}/comfort-norms`);
    return { data, source: "live-api", endpoint, latencyMs };
  } catch (err) {
    const norms = (await import("@/data/city_comfort_norms.json")).default as Record<string, unknown>;
    return {
      data: norms[city] ?? norms.Jodhpur,
      source: "offline-fallback",
      endpoint: `${API_V1_BASE}/cities/${city}/comfort-norms`,
      latencyMs: 0,
      warning: err instanceof Error ? err.message : "Using bundled comfort norms",
    };
  }
}

export async function fetchModelLabWithApi(): Promise<ApiEnvelope<unknown>> {
  try {
    const { data, latencyMs, endpoint } = await requestJson<unknown>("/model-lab");
    return { data, source: "live-api", endpoint, latencyMs };
  } catch (err) {
    const leaderboard = (await import("@/data/models_leaderboard.json")).default;
    return {
      data: leaderboard,
      source: "offline-fallback",
      endpoint: `${API_V1_BASE}/model-lab`,
      latencyMs: 0,
      warning: err instanceof Error ? err.message : "Using bundled Model Lab artifacts",
    };
  }
}
