# ClimateCompass B2B Frontend (`frontend/`)

Next.js 16 + TypeScript + Tailwind CSS v4 + Three.js + Recharts B2B decision-support web application for climate-adaptive passive building design across Indian cities.

---

## Running the Frontend Locally

### 1. Install Dependencies
```powershell
cd frontend
npm install
```

### 2. Start Person 1's FastAPI Backend (Recommended)
From `backend/`:
```powershell
.\.venv\Scripts\python.exe -m uvicorn api.main:app --host 127.0.0.1 --port 8000
```
*(Or set `NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api/v1` in `frontend/.env.local`.)*

### 3. Start the Next.js Dev Server
```powershell
cd frontend
npm run dev -- -p 3000
```
Open http://localhost:3000 (Overview) or http://localhost:3000/dashboard (B2B Studio Dashboard).

### 4. Run Tests, Typecheck, and Production Build
```powershell
npm test
npx tsc --noEmit
npm run build
```

---

## Connecting to Person 1's APIs (`src/lib/api/client.ts`)

All REST calls go through the typed client layer in `src/lib/api/client.ts` with automatic timeouts, error envelopes, and deterministic fallback to bundled artifacts in `src/data/` when offline:

| UI Control / Feature | Person 1 FastAPI Endpoint | Request Fields | Response Fields |
|---|---|---|---|
| System Health & Manifest Check | `GET /api/v1/health` | — | `status`, `manifest_checksum`, `cached_artifacts_count` |
| City Selector & India Map | `GET /api/v1/cities` | — | `cities[].city`, `zone`, `confidence_tier`, `coordinates` |
| Location Search & Proxy Match | `GET /api/v1/match` | `query`, `lat`, `lon` | `matched_city_key`, `distance_km`, `nearest_match_notice` |
| Climate Profile & Scenarios | `GET /api/v1/cities/{city}/climate` | `city` | `baseline_climate`, `future_scenarios`, `applicability_pct` |
| Comfort Norms & EPW Monthly | `GET /api/v1/cities/{city}/comfort-norms` | `city` | `monthly_climate_summary`, `occupant_preferences_db2`, `r2_baseline` |
| 15-Question Survey & Fit Score | `POST /api/v1/profile/evaluate` | `city`, `building_type`, `usually_feel`, `hours_occupied`, `has_cooling`, `priority` | `packages`, `comfort_fit_score`, `cost_range` |
| Package Comparison | `GET /api/v1/packages` | `city`, `building_type`, `priority`, `future_climate` | `budget`, `balanced`, `best_comfort`, `cost_disclaimer` |
| Design Studio & Pareto Explorer | `GET /api/v1/designs/pareto` | `city`, `building_type`, `verified_only` | `designs[].pareto_id`, `O1_ml`, `O1_adapt`, `O2`, `is_verified` |
| SHAP Feature Breakdown | `GET /api/v1/designs/{id}/explain` | `id`, `city` | `drivers[].feature`, `shap_value`, `direction` |
| Branded Builder PDF Export | `POST /api/v1/export/pdf` | `package_data`, `profile`, `language`, `project_title` | Binary `application/pdf` stream |

---

## Mocked B2B Endpoints (`// TODO(Person-1-API)`)

Until Person 1 adds multi-tenant persistence endpoints, the following B2B workflows use localStorage-persisted mock services in `src/lib/api/mock_b2b.ts` and `src/lib/api/roi.ts`:
- `mock_b2b.ts`: Company registration/onboarding, Projects CRUD + templates + version history, Team & Roles (`Admin`, `Designer`, `Viewer`, `Client`), Client Share Links (`/share/[token]`), Feedback/NPS, and Billing/Invoices (Razorpay & Stripe stubs).
- `roi.ts`: Strict Decision D-025 null-gating by default (`UNAVAILABLE` when `dsr_rates.json` is unpopulated), with an explicit opt-in Demo ROI Preview toggle for stakeholder demonstrations.
