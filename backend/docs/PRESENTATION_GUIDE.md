# ClimateCompass — Complete Research Review & Presentation Guide

> **Project Name:** **ClimateCompass** *(formerly `ClimateAdapt-Comfort`; folder `Comfort-home-main-2`; orphaned rule module `rules.py` still labelled `ThermoHome AI`)*  
> **Tagline:** *"Navigate your design choices, city by city"*  
> **Note on Evidence & Integrity:** Every number, file path, symbol name, and test count below comes directly from files inspected in `/Users/vaishakhi/Downloads/Comfort-home-main-2`. Unverified external citations are explicitly marked `SUGGESTED - VERIFY BEFORE PRESENTING`. Unimplemented items are explicitly marked `NOT FOUND IN CODE`.

---

## 1. PROJECT OVERVIEW

### Summary
**ClimateCompass** is a simulation-based passive home design research pipeline and local web decision-support tool (`Next.js 16` + `FastAPI`) for Indian climate zones. It couples empirical thermal-comfort models trained on field survey data (**ASHRAE DB II**, `109,033` raw rows -> `58,512` complete-case rows) with **EnergyPlus 26.2.0** physics simulations, **XGBoost** surrogate regressors (`25` models across `5` flagship cities $\times$ `5` targets), **NSGA-II** multi-objective optimization (`500` Pareto candidates, `50` EnergyPlus-verified), and **SHAP (`TreeExplainer`)** feature attribution. Later expansion (`v2.1` / Phase 8+) added 3 additional building typologies (`house`, `apartment`, `commercial`), $+1.5^\circ\text{C}$ and $+3.0^\circ\text{C}$ morphed weather scenarios, a `25`-city batch simulation (`30` Indian cities total on the web map), a Comfort Fit questionnaire, and a null-gated Bill of Materials (BOM) framework.

### Problem Statement & Research Question
Low-rise homes across India experience severe seasonal heat and cold stress, yet passive envelope guidance often relies on generic thumb rules rather than coupled thermal comfort + building energy optimization tested under climate-specific weather files.

> **Locked Research Question (`backend/docs/PROJECT_SPEC.md:12`, `README.md:11`):**  
> *"Does a thermal-comfort model trained on global field data, coupled to building simulation, recommend shelter designs that reduce discomfort hours and energy demand, and does it beat PMV and adaptive-model baselines?"*

### Core Objectives (`backend/docs/PROJECT_SPEC.md:49, 119-122`)
1. **Minimize Occupant Discomfort (`O1_ml` & `O1_adapt`, %):** Percentage of occupied hours outside thermal comfort, scored jointly by the ML Champion classifier (`O1_ml`, split into `warm_ml` and `cool_ml`) and physical **ASHRAE 55 Adaptive 90%** (`O1_adapt`, `D-013`).
2. **Minimize Annual HVAC Energy Demand (`O2`, kWh/m²/yr):** Annual ideal-loads cooling + heating energy (`26 °C` cooling / `20 °C` heating setpoints, `A-005`).
3. **Stretch Objective (`O3`, Embodied Carbon) & Costs (`D-025`):** Planned ICE embodied carbon and CPWD DSR 2021 envelope cost ranges, strictly **null-gated** when rates/factors are unpopulated or licence-restricted.
4. **Evaluate 4 Success Criteria (`S1`–`S4`):**
   - **S1 (`FAIL`):** ML Champion `Ablation_A3_OutdoorTemp` Holdout A/B Macro-F1 `0.4785` vs Physical Adaptive 90% `0.4939` (margin **`-0.0154`**, below the required `+0.05`; `README.md:19-22`, `backend/data/processed/model_results.json`, `frontend/src/data/models_leaderboard.json`).
   - **S2 (`PARTIAL`):** **`23 / 25`** augmented XGBoost surrogates achieve held-out $R^2 \ge 0.95$; mean $O_2$ $R^2 = 0.987$; 2 failures are `Mumbai O1_ml` (`0.9406`) and `Shimla warm_ml` (`0.9225`) (`README.md:23-25`, `backend/data/processed/surrogate_metrics_comparison.csv`, `frontend/src/data/surrogate_metrics.json`).
   - **S3 (`PASS`):** **`36 / 50`** (`72.0%`) EnergyPlus-verified Pareto shelter designs beat **BOTH** R1 (Lightweight) and R2 (Conventional) reference shelters across all 3 objectives simultaneously across all 5 flagship cities (`Jodhpur 7/10`, `Mumbai 7/10`, `New Delhi 6/10`, `Bengaluru 8/10`, `Shimla 8/10`; `README.md:26-33`, `backend/data/processed/s3_evaluation_results.csv`, `frontend/src/data/s3_evaluation.json`).
   - **S4 (`PASS` — with documented spec transition):** Offline local decision-support application runs without paid APIs and displays D-015/D-017 applicability flags (`backend/reports/phase6_dashboard.md:32-40` for Streamlit v1; superseded in v2 by Next.js 16 + read-only FastAPI passing `13/13` API tests in `backend/tests/test_api_v1.py`, `74/74` frontend tests, and `0` Axe WCAG 2.1 AA violations).

### Target Users
- **Homeowners / Self-builders:** Plain-language 15-question Comfort Survey, 30-city map, interactive 3D house preview, printable spec summary.
- **Architects / Building Students:** Interactive 8-parameter Design Studio (`/evaluate`), 100-design Pareto trade-off frontier (`/pareto`), material thermal specs (`/materials`).
- **Thermal-Comfort & Building Simulation Researchers:** Auditable negative results (`S1 FAIL`), dual-judge Spearman correlations, SHAP drivers (`/explain`), leaderboard (`/models`), reproducible CSV/JSON tables (`/about`).

### Novelty & Contribution (`backend/docs/PROJECT_SPEC.md:14`)
1. **Integrated Open Pipeline:** Couples building-disjoint ML thermal sensation modeling, EnergyPlus 26.2.0 parametric simulation, surrogate optimization (`NSGA-II`), direct EnergyPlus re-verification, and `TreeExplainer` SHAP in one reproducible local codebase.
2. **Evidence-Gated Negative-Result Transparency:** Explicitly reports `S1 FAIL` (`-0.0154`), retains dual judges (`ML + Adaptive 90%`) when Spearman correlation collapses (`r_s = 0.109` in Jodhpur, `0.195` in New Delhi), gates `28 / 30` cities as `Low` confidence (`D-017`), and refuses to fabricate contractor cost quotes (`D-025`).

---

## 2. COMPLETE FILE-BY-FILE BREAKDOWN

### Full Folder Tree (excluding `node_modules/`, `.next/`, `__pycache__/`, `.pytest_cache/`)

```text
Comfort-home-main-2/
├── AGENTS.md                        # Mandatory AI session rules & evidence gating
├── PROJECT_RULES.md / GSD-STYLE.md  # Internal GSD agent governance & authoring guides
├── README.md / README_draft.md      # Top-level overview & draft readme
├── VERSION                          # Version string
├── ClimateAdapt_Comfort_Project_Report.pdf
├── .gitignore / .gitattributes      # Monorepo ignores + CRLF lock for backend/data/export/*.json
├── adapters/                        # CLAUDE.md, GEMINI.md, GPT_OSS.md guidance docs
├── scripts/                         # One-command launchers & GSD validators (.sh + .ps1)
│   ├── run_product.sh / .ps1        # Validates SHA-256 manifest + DSR costs, launches uvicorn & Next.js
│   └── validate-*.sh / .ps1         # Agent/skill/template/workflow/encoding validators
├── Comfort-home-main/               # Legacy v1 pre-split snapshot (contains Streamlit prototype files)
├── backend/
│   ├── requirements.txt             # 21 pinned Python packages (Python 3.13.7 target)
│   ├── model_capabilities.yaml      # Model capability metadata
│   ├── rules.py                     # ORPHANED "ThermoHome AI" rule-based recommender
│   ├── run_all.ps1                  # PowerShell wrapper calling src/run_all.py
│   ├── api/                         # Canonical read-only FastAPI v1 service (D-027)
│   │   ├── main.py, config.py, loader.py, models.py, pdf.py
│   │   ├── fonts/                   # NotoSansDevanagari-{Regular,Bold,_Full}.ttf (present, UNUSED in pdf.py!)
│   │   ├── locales/                 # en.json, hi.json
│   │   └── routes/                  # cities.py, comfort.py, packages.py, pareto.py, model_lab.py, export_pdf.py
│   ├── src/
│   │   ├── run_all.py               # 10-stage research pipeline orchestrator
│   │   ├── geometry.py              # Canonical shelter_v1 (20.00 m²) & Phase 8 typologies
│   │   ├── api/                     # Earlier v2 API prototype (main.py, recommender.py)
│   │   ├── data/                    # clean.py, make_splits.py, build_building_group_map.py, download_koppen.py, inspect_meta.py, diagnose_a2.py, cpwd_cost.py
│   │   ├── models/                  # baselines.py, train.py, train_surrogates.py, augment_and_refit.py, evaluate_surrogates.py, explain.py
│   │   ├── sim/                     # sampler.py, render.py, runner.py, parse.py, batch.py, extract_hourly.py, morph_epw.py, smoke_test*.py, template.idf, templates/*.idf
│   │   ├── optimize/                # coupling.py, run_phase4a.py, references.py, nsga2.py
│   │   ├── costs/                   # bom.py, estimate.py, carbon.py, packages.py
│   │   └── comfort/                 # city_norms.py, profile.py, fit.py
│   ├── data/
│   │   ├── raw/                     # Immutable raw data (only weather_baseline_manifest.json bundled)
│   │   ├── processed/               # splits.json, *.csv, *.json, pareto_*.parquet, morphed weather, pilot/batch sims
│   │   ├── export/                  # Phase 8 exported JSONs + manifest.json (161 SHA-256 checksums)
│   │   └── costs/                   # dsr_rates.json (null-gated), dsr_rates_template.csv, materials.json, tariffs.json
│   ├── models/                      # champion_comfort_model.joblib (only champion bundled; 25 surrogates gitignored)
│   ├── paper/                       # methods_and_limitations.md + tables/table1..5 (.csv & .md)
│   ├── docs/                        # PROJECT_SPEC.md, PHASES.md, TRACKER.md, DATA_AND_MODELS.md, COSTS.md, COMFORT_FIT.md, FOLDER_GUIDE.md, HOW_TO_RUN.md, THESIS_ARTEFACTS.md, openapi.json
│   ├── reports/                     # phase*.md, final_results*.md, audit_fix_plan.md, figures/*.png, evidence/ (76 files)
│   ├── tests/                       # 11 pytest files
│   └── tools/                       # 151 batch/audit/export/verification scripts
└── frontend/
    ├── package.json                 # Next.js 16.5.0, React 19.3.0, Recharts, Three.js, Lucide, Tailwind v4, tsx
    ├── .env.example / .env.local    # NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api/v1
    ├── public/data/                 # Static JSON mirrors for browser fetch
    ├── src/app/                     # 9 routes + layout.tsx, globals.css, icon.svg
    ├── src/components/              # Navbar, Footer, IndiaClimateMap, CityCard, Shelter3DViewer, CommandPalette, Tooltip, common/*, ui/*
    ├── src/data/                    # 31 precomputed static JSON files (cities, pareto_*, shap_summary, models_leaderboard, etc.)
    ├── src/lib/                     # api.ts, stats.ts, metrics.ts, surrogate.ts, studio_utils.ts, constants.ts, design_params.ts, format.ts, glossary.ts, i18n.ts, sample_designs.ts, data.ts, utils.ts
    ├── src/types/index.ts           # TypeScript interfaces
    └── tests/                       # 13 TypeScript test files (74 tests via tsx --test)
```

### Key File Groups & How They Connect

- **Backend Data & ML (`backend/src/data/` & `backend/src/models/`):**
  - `clean.py` (`build_koppen_group_map`, `map_target`, `run_cleaning_pipeline`): Reads DB II `db_measurements_v2.1.0.csv.gz` + `db_metadata.csv` -> writes `comfort_clean.parquet` (`58,512` rows), `koppen_group_map.csv` (`31` climate classes), `phase2_cleaning_log.txt`.
  - `build_building_group_map.py` + `make_splits.py`: Creates `building_group_map.csv` and `splits.json` (`5`-fold building-disjoint GroupKFold + `4` Leave-One-Köppen-Group-Out holdouts A/B/C/D).
  - `baselines.py`: Scores PMV, Adaptive 80%/90%, IMAC NV/MM on identical complete-case test rows -> `baseline_results.json`.
  - `train.py` (`tune_xgboost`, `building_bootstrap_ci`): Tunes `XGBClassifier` (Optuna `15` trials), trains `8` ML models + ablations, selects D-012 winner (`Ablation_A3_OutdoorTemp`), calibrates with sigmoid `CalibratedClassifierCV` -> `models/champion_comfort_model.joblib` & `model_results.json`.
  - `train_surrogates.py` + `augment_and_refit.py` + `evaluate_surrogates.py`: Fits `25` `XGBRegressor` surrogates (Optuna `40` trials, 5-fold CV) on `7,483` augmented `(city, design)` rows (`1,485`–`1,500`/city, 80/20 split) -> `surrogate_metrics_comparison.csv` & `surrogate_metrics.csv`.
  - `explain.py` (`get_top_drivers`): Runs `shap.TreeExplainer` on `champion_comfort_model.joblib` + `25` surrogates -> `shap_champion_db2.csv`, `shap_champion_sim_cities.csv`, `shap_surrogates_summary.csv`, and SHAP PNG plots.
- **Simulation & Optimization (`backend/src/sim/` & `backend/src/optimize/`):**
  - `sampler.py` -> `1,000` (base, seed `42`) + `500` (aug, seed `1042`) 8-D LHS designs.
  - `render.py` -> Renders EnergyPlus 26.2.0 IDFs from `template.idf` or `templates/{house,apartment,commercial}.idf` (injecting EPW 0.5m monthly ground temps per D-035 and temperature-controlled ventilation per D-031).
  - `runner.py` & `batch.py` & `parse.py` & `extract_hourly.py` -> Parallel EnergyPlus execution across **`2` modes (`free_running` and `ideal_loads`)**, saving `sim_runs.parquet` (`9,988 / 10,000` runs) and hourly float32 series.
  - `morph_epw.py` -> Applies $+1.5^\circ\text{C}$ and $+3.0^\circ\text{C}$ Belcher et al. / Magnus-Tetens shifts -> `backend/data/processed/weather_morphed/`.
  - `coupling.py` & `run_phase4a.py` -> Computes cyclic 7-day `T_rm` (`alpha=0.8`), A-004 daily `clo`, `O1_ml` (discrete argmax `model.predict()`), `O1_adapt`, Spearman $r_s$, applicability bounds -> `objectives.parquet` & `applicability.csv`.
  - `references.py` & `nsga2.py` -> Simulates `R1_Lightweight`, `R2_Conventional`, and ENS/ECBC `R3`; optimizes `[O1_ml, O1_adapt, O2]` with `pymoo` `NSGA2` (`pop=100`, `gen=200`, `seed=42`); re-simulates `10` selected Pareto designs/city in EnergyPlus (`50` total) -> `pareto_{city}.parquet`, `pareto_verification_results.csv`, `s3_evaluation_results.csv`.
- **v2 Costs, Comfort Fit & Read-Only API (`backend/src/costs/`, `backend/src/comfort/`, `backend/api/`):**
  - `src/geometry.py` -> Canonical `shelter_v1` (`20.00 m²`, `5m x 4m x 3m`) + `house` (`60 m²`), `apartment` (`55 m²`), `commercial` (`80 m²`).
  - `src/costs/{bom,estimate,carbon,packages}.py` -> Computes physical BOM, enforces `status="UNAVAILABLE"` / `null` when CPWD DSR rates are `"TO BE FILLED"`, enforces ICE carbon `"not available"`, and selects verified `budget` / `balanced` / `best_comfort` packages. (`src/data/cpwd_cost.py` is an older CSV helper used only by legacy `src/api/`.)
  - `src/comfort/{city_norms,profile,fit}.py` -> Builds `city_comfort_norms.json`, maps survey answers to sensitivity weights, and computes deterministic 0–100 Comfort Fit Score.
  - `backend/api/{main,loader,models,pdf}.py` + `routes/*` -> Verifies SHA-256 checksums across `161` files in `backend/data/export/manifest.json` at startup (`ArtifactStore.verify_and_load()`), exposes `/api/v1/*` JSON endpoints, and generates ReportLab + Matplotlib PDFs.
- **`backend/rules.py` Connection Status (Explicit):**
  - **`backend/rules.py` ("ThermoHome AI") does NOT connect to the ML pipeline, simulation engine, optimization engine, FastAPI backend (`backend/api/`), legacy `src/api/`, OR Next.js `frontend/`!** Its sole caller in the entire repository is `backend/tests/test_rules.py` (`from rules import recommend`). It is an isolated legacy prototype artifact left over from the removed Streamlit prototype era (`TRACKER.md:266, 276`).
- **Frontend (`frontend/src/` & `frontend/tests/`):**
  - Static JSON bundle (`frontend/src/data/*.json`) powers offline client-side evaluation (`stats.ts`, `metrics.ts`, `surrogate.ts`, `api.ts`), falling back gracefully when FastAPI (`127.0.0.1:8000`) is stopped; `9` Next.js App Router pages (`/`, `/cities`, `/recommender`, `/evaluate`, `/materials`, `/about`, `/pareto`, `/explain`, `/models`) + `13` `tsx` test files (`74` tests).

---

## 3. TECH STACK AND TOOLS (WHAT / WHY / HOW)

| Tool / Library | Version (`requirements.txt` / `package.json`) | What It Does Here | Why Chosen Over Alternatives | How Used (File & Function) |
|---|---|---|---|---|
| **EnergyPlus** (`ENERGYPLUS_EXE`) | `26.2.0-4bd7a1f26f` (`PROJECT_SPEC.md:33`) | Sub-hourly/annual thermodynamic building simulation (`free_running` + `ideal_loads`) | Industry-standard, free DOE/NREL BSD-licensed engine vs paid IES-VE / TRNSYS | Invoked via `subprocess.run` in `backend/src/sim/runner.py:run_single_simulation`; templated in `render.py:render_shelter_idf` |
| **Python / pandas / numpy / pyarrow** | Python `3.13.7` target (`3.12` venv here), pandas `2.3.2`, numpy `2.2.6`, pyarrow `21.0.0` | Data wrangling, hourly matrix transforms, Parquet serialization | Free open ecosystem; Parquet preserves compact float32 hourly arrays vs slow CSVs | `backend/src/data/clean.py`, `src/sim/parse.py`, `src/optimize/coupling.py`, `src/sim/extract_hourly.py` |
| **pythermalcomfort** | `4.6.1` | ISO 7730 PMV baseline & ASHRAE 55 running-mean verification | Standardized validated equations vs error-prone custom PMV reimplementation | `pmv_ppd_iso` in `backend/src/models/baselines.py:29`; `running_mean_outdoor_temperature` check in `backend/tests/test_coupling.py:44` |
| **scikit-learn** | `1.7.1` | Building-disjoint splits, LogReg/RF/MLP baselines, probability calibration, $R^2$/MAE/KMeans | Mature, free, deterministic `GroupKFold` & calibration vs uncalibrated black boxes | `GroupKFold` in `make_splits.py`; `LogisticRegression`, `RandomForestClassifier`, `MLPClassifier`, `CalibratedClassifierCV` in `train.py`; `KMeans` in `nsga2.py` |
| **XGBoost** (`XGBClassifier` / `XGBRegressor`) | `3.4.1` | NaN-tolerant thermal sensation classifier (`D-004a`) + 25 fast surrogate regressors | Handles missing `tr` natively (`D-004a`), fast `hist` training vs deep nets on tabular data | `train.py` (`XGBClassifier`); `train_surrogates.py`, `augment_and_refit.py` (`XGBRegressor`); `run_phase4a.py` (gain) |
| **Optuna** (`TPESampler`) | `5.0.0` | Automated hyperparameter search inside CV folds (`15` comfort trials, `40` surrogate trials) | Bayesian TPE outperforms brute GridSearch in runtime vs 25 models | `tune_xgboost` in `backend/src/models/train.py:72`; `backend/src/models/train_surrogates.py` |
| **scipy** (`qmc.LatinHypercube`, `spearmanr`) | `1.15.3` | 8-D space-filling LHS design sampling + dual-judge Spearman rank correlation | Stratifies all 8 design axes evenly vs naive Monte Carlo | `LatinHypercube` in `backend/src/sim/sampler.py`; `spearmanr` in `backend/src/optimize/run_phase4a.py` |
| **pymoo** (`NSGA2`) | `0.6.2` | 3-objective Pareto search (`O1_ml`, `O1_adapt`, `O2`, `pop=100`, `gen=200`) | Native multi-objective NSGA-II (SBX+PM) vs weighted-sum scalarization | `ShelterOptimizationProblem`, `minimize(..., NSGA2(...))` in `backend/src/optimize/nsga2.py` |
| **shap** (`TreeExplainer`) | `0.53.0` | Global & local exact tree Shapley attributions for DB II & 25 surrogates | Exact, additive feature attributions vs opaque global gain alone | `shap.TreeExplainer` & `get_top_drivers()` in `backend/src/models/explain.py` |
| **FastAPI + Uvicorn + Pydantic** | `>=0.115.0` / `>=0.32.0` / `>=2.9.0` | Read-only REST API (`/api/v1`), OpenAPI schema, SHA-256 startup gate (`loader.py`) | Strict Pydantic v2 typing & fast async serving vs Flask/Django overhead | `backend/api/{main,loader,models}.py`, `backend/api/routes/*.py` (`D-027`) |
| **ReportLab + Matplotlib** | `>=4.0.0` / `3.10.6` | Builder PDF spec generation with 12-month chart PNG (`Agg`) + PNG scatter/SHAP plots | Free programmatic vector PDFs vs WeasyPrint/browser-print dependencies | `build_builder_pdf()`, `generate_monthly_chart()` in `backend/api/pdf.py` |
| **Next.js 16 + React 19 + TypeScript + Tailwind CSS v4** | `16.5.0` / `19.3.0` / `^5` / `^4` | Static-capable App Router UI (`9` routes), accessibility, dark/light themes | Replaced removed Streamlit prototype (`TRACKER.md:276`) with responsive production UI (`D-028`) | `frontend/src/app/**/page.tsx`, `frontend/src/components/**`, `frontend/src/lib/**` |
| **Recharts + Three.js + Lucide** | `3.10.1` / `0.187.0` / `1.61.0` | Pareto scatter & monthly outdoor charts, interactive 3D house preview, accessible icons | Lightweight React-friendly SVG charts + real-time 3D WebGL feedback vs static images | `pareto/page.tsx`, `recommender/page.tsx` (`Recharts`); `Shelter3DViewer.tsx` (`Three.js` + `OrbitControls`) |
| **pytest + tsx + Playwright (tool)** | `9.1.1` / `4.23.15` | `51` backend tests (`tests/*.py`), `74` frontend unit tests (`tsx --test`), E2E/Axe checks | Automated regression & data-honesty guards across backend and UI | `backend/tests/*.py`, `frontend/tests/*.test.ts`, `backend/tools/*.py` |
| **Unused / Vestigial Declared Deps** | `openpyxl`, `seaborn`, `requests`, `framer-motion`, `axe-core` (in `package.json`) | Declared in `requirements.txt` / `package.json` without active code imports (`framer-motion`, `seaborn`, `requests`, `openpyxl`) | Leftover from Phase 1/ICE/prototype planning | `backend/requirements.txt`, `frontend/package.json` *(Note: `playwright` & `pypdf` are used in `backend/tools/` but missing from `requirements.txt`)* |

---

## 4. DATA AND RESEARCH BASIS

### Datasets, Standards, Formulas & Constants Inventory

| Concept / Dataset / Constant | Exact Value / Equation | File & Function Where Used | Source Stated in Project (`file:line`) & Status |
|---|---|---|---|
| **ASHRAE DB II (v2.1.0)** | `109,033` rows, `809` buildings, `53` cols (`TSV`, `ta`, `tr`, `rh`, `vel`, `clo`, `met`, `t_mot_isd`) | `backend/src/data/clean.py:run_cleaning_pipeline` | CBE UC Berkeley GitHub `v2.1.0` (`README.md:99-101`, ODbL/ODC-By v1.0). Companion paper *(Földváry Ličina et al., 2018)*: **SUGGESTED - VERIFY BEFORE PRESENTING** (not cited in project) |
| **EPW Weather (TMYx / ISHRAE 2014)** | `1,760` EPWs / `476` raw stations; `5` flagship + `25` batch `TMYx.2011-2025` | `backend/src/sim/render.py`, `backend/tools/run_city_pipeline.py` | Climate.OneBuilding.org (`README.md:102-104`) + ISHRAE 2014 (`D-002`, `PROJECT_SPEC.md:42`). **No automated download log or geodetic check** |
| **ICE Database V5.0 (Jun 2026)** | Embodied carbon (`kgCO2e/kg`); `materials.json` sets all factors `null` (`"not available"`) | `backend/src/costs/carbon.py`, `backend/data/costs/materials.json` | Circular Ecology Educational V5.0 (`README.md:105-107, 131`). Companion *(Hammond & Jones)*: **SUGGESTED - VERIFY BEFORE PRESENTING** |
| **Köppen-Geiger Groups (A/B/C/D)** | `31` raw DB II climate strings -> `A` Tropical, `B` Arid, `C` Temperate, `D` Continental | `backend/src/data/clean.py:build_koppen_group_map`, `download_koppen.py:2` | **Beck et al. (2018)** `Beck_KG_V1_present_0p5.zip` cited in `download_koppen.py:2,28-33` |
| **Fanger PMV (ISO 7730)** | `TSV` mapped `< -0.5` cool, `[-0.5, 0.5]` neutral, `> 0.5` warm; via `pmv_ppd_iso` | `backend/src/models/baselines.py:17-43` | ISO 7730 / ASHRAE 55 / `"Fanger"` (`DATA_AND_MODELS.md:41`). *(Fanger 1970 / Tartarini et al. 2020 `pythermalcomfort`)*: **SUGGESTED - VERIFY BEFORE PRESENTING** |
| **ASHRAE 55 Adaptive (80% / 90%)** | $T_{cmf} = 17.8 + 0.31\,T_{rm}$, limits $\pm 2.5^\circ\text{C}$ (90%), $\pm 3.5^\circ\text{C}$ (80%), valid $10.0 \le T_{rm} \le 33.5^\circ\text{C}$ | `backend/src/models/baselines.py:47-70`, `src/optimize/coupling.py:112-145` | ASHRAE Standard 55 (`PROJECT_SPEC.md:58`, `baselines.py:47`). *(de Dear & Brager 1998/2002)*: **SUGGESTED - VERIFY BEFORE PRESENTING** |
| **7-day Running Mean ($T_{rm}$)** | $T_{rm}=(1-\alpha)\sum_{i=0}^6 \alpha^i T_{d-i} / \sum \alpha^i$, $\alpha = 0.8$ (note: `batch.py:36` uses $\alpha=0.7$ pre-pass) | `backend/src/optimize/coupling.py:42-46` | DB II `main.py` lines 130–160 & ASHRAE 55 (`D-019`, `coupling.py:42-46`) |
| **IMAC NV & MM 90%** | NV: $0.54 T_{rm}+12.83 \pm 2.38^\circ\text{C}$; MM: $0.28 T_{rm}+17.87 \pm 3.46^\circ\text{C}$ | `backend/src/models/baselines.py:74-99` | **Manu et al. (2016) / NBC 2016** cited directly in `baselines.py:75` (missing from `README.md` prose) |
| **ENS 2024 & ECBC 2017 (R3)** | ENS `U_roof <= 1.2`, `U_cold <= 1.8`, `RETV <= 15`; ECBC `U_roof <= 0.33/0.28`, `U_wall <= 0.40/0.55/0.34`, `absorptance <= 0.30`, `WWR <= 0.40` | `backend/src/optimize/references.py:64-239` | BEE `ENS_2024.pdf` (p. 34) & `ECBC_2017.pdf` (pp. 59–60, Table 4-4/4-7/4-10, Sec 4.3.1.1(a)); `Table 11-1` (`run_city_pipeline.py:132`) |
| **Weather Morphing & Magnus-Tetens** | $+1.5^\circ\text{C}/+3.0^\circ\text{C}$ shift; $a=17.67, b=243.5$ | `backend/src/sim/morph_epw.py:13-45` | **Belcher, Hacker, & Powell (2005)** (`final_results_v2.md:104`, `morph_epw.py:13-18`). Magnus-Tetens constants: standard without cited author |
| **Occupancy / Comfort Defaults (A-001..A-005)** | 24h shelter, `1.1 met`, `0.15 m/s`, `clo` in `{0.5, 0.7, 1.0}`, HVAC `20/26 °C`; Office `8.5 / 8.0 W/m²` | `backend/src/optimize/coupling.py`, `src/sim/templates/commercial.idf` | Project Assumptions `A-001..A-011` (`TRACKER.md:153-163`); Office loads attributed to ASHRAE 90.1 (no year/edition) |
| **LHS, XGBoost, Optuna, NSGA-II, SHAP** | LHS `N=1000+500`, Optuna `TPE`, NSGA-II (`pop=100, gen=200, eta_c=15, eta_m=20`), `TreeExplainer` | `sampler.py`, `train.py`, `train_surrogates.py`, `nsga2.py`, `explain.py` | **No papers cited in repo** — *(McKay et al. 1979; Chen & Guestrin 2016; Akiba et al. 2019; Deb et al. 2002; Blank & Deb 2020; Lundberg & Lee 2017/2020)*: **SUGGESTED - VERIFY BEFORE PRESENTING** |
| **CPWD DSR 2021 & $\pm 15\%$ Band** | DSR item codes (`12.41.1`, `6.1.1`, etc.); all active JSON rates `null` (`"TO BE FILLED"`) | `backend/data/costs/dsr_rates.json`, `src/costs/estimate.py` | CPWD DSR 2021 (`D-020`, `D-025`); $\pm 15\%$ contingency is Project Assumption `A-012` (ungrounded) |
| **`rules.py` ("ThermoHome AI") Constants** | `U ≈ 0.20..3.2 W/m²K`, `R ≈ 0.31..5.00 m²K/W`, `"8–10 hour thermal lag"`, `SRI > 70/75/78/82`, `"rejecting >80% heat"`, `Heat Capacity >200 / <80 kJ/m²K`, `cost in ('Low','Med','High')` | `backend/rules.py:84-389` | **NO SOURCE IN PROJECT** — completely ungrounded hard-coded expert heuristics (`SUGGESTED - VERIFY BEFORE PRESENTING` or remove) |
| **HDD/CDD & Legacy `recommender.py`** | HDD base `18 °C`, CDD base `24 °C` (`TRACKER.md:266`); Fit heuristic `comfort_share*0.85 - ... + 15` (`fit.py` vs `recommender.py:181`) | `backend/src/comfort/fit.py`, `src/api/recommender.py`, `frontend/src/lib/api.ts` | Project-defined heuristic (`A-013`, `A-014`); **no external research paper** |

### Extra Papers & Standards Recommended to Verify & Cite (`SUGGESTED - VERIFY BEFORE PRESENTING`)
1. **DB II Dataset:** Földváry Ličina et al. (2018), *Development of the ASHRAE Global Thermal Comfort Database II*, Building and Environment.
2. **Adaptive Comfort:** de Dear & Brager (1998 / 2002), *Developing an adaptive model of thermal comfort and preference*, ASHRAE Transactions / Energy and Buildings.
3. **PMV Model & Library:** Fanger (1970), *Thermal Comfort*; Tartarini et al. (2020), *pythermalcomfort: A Python package for thermal comfort research*, SoftwareX.
4. **XGBoost / SHAP / NSGA-II / Optuna / LHS:** Chen & Guestrin (2016); Lundberg et al. (2020) (*Nature Machine Intelligence*, TreeSHAP); Deb et al. (2002) (*IEEE Trans. Evolutionary Computation*, NSGA-II); Blank & Deb (2020) (*pymoo*); Akiba et al. (2019) (*Optuna*); McKay, Beckman, & Conover (1979) (LHS).
5. **Indian Building Standards:** Full bibliographic details for **BEE Eco-Niwas Samhita (ENS) 2024 Part I**, **BEE ECBC 2017**, **NBC India 2016**, and **CPWD DSR 2021/2023**.

### Literature Survey Comparison Table (`SUGGESTED - VERIFY BEFORE PRESENTING` for external paper details; Grounded Differences Only)

| Study / Basis | Method | Dataset | Key Finding / Scope | Gap | How **ClimateCompass** Differs |
|---|---|---|---|---|---|
| Fanger PMV / ISO 7730 *(cited as standard)* | Steady-state heat-balance physics | Chamber experiments | Predicts mean thermal sensation via $T_a, T_r, RH, v, \text{clo}, \text{met}$ | Underperforms in naturally ventilated buildings (`0.4681` Holdout A/B vs `0.4939` Adapt 90% here) | Evaluates PMV head-to-head on identical DB II rows; preserves radiant $T_r$ (`D-005`) |
| ASHRAE 55 Adaptive *(cited as standard)* | Linear regression of $T_{cmf}$ on running-mean $T_{rm}$ | Field surveys (RP-884 / DB II) | Captures behavioral adaptation (`0.4939` Holdout A/B here) | Invalid outside $10.0 \le T_{rm} \le 33.5^\circ\text{C}$ (`26.03%` Shimla winter invalid); ignores RH/$v$ | Runs as dual judge alongside ML Champion (`D-013`, `D-018`) and flags $<80\%$ validity |
| **IMAC** — Manu et al. (2016) / NBC 2016 *(cited in `baselines.py:75`)* | India-specific NV & MM adaptive equations | Indian field buildings | Strong Indian adaptive benchmarks (`0.4820` MM / `0.4775` NV Holdout A/B here) | Does not optimize building envelopes or run EnergyPlus | Benchmarks IMAC in Phase 2 while coupling EnergyPlus + NSGA-II + SHAP for design variables |
| **DB II** — *(Földváry Ličina et al. 2018 — VERIFY)* | Global compiled comfort survey | `109,033` rows across `809` buildings | Broad multi-climate comfort benchmark | Non-shelter bias (offices/classrooms); missing $T_r$ in `16,469` Indian rows; `0` Shimla TSV votes | Enforces building-disjoint CV (`GroupKFold` + `LOGO`), NaN-tolerant training (`D-004a`), and D-015/D-017 applicability flags |
| **Morphing** — Belcher et al. (2005) *(cited in `morph_epw.py:13`)* | Psychrometric shifting of historical TMY weather | Hourly EPW weather files | Enables $+1.5^\circ\text{C}/+3.0^\circ\text{C}$ stress testing | Omits dynamical monsoon/storm & UHI shifts | Applies Magnus-Tetens invariant morphing across `45` city-typology-scenario grids with Spearman rank preservation checks |

---

## 5. DATA PROCESSING FLOW

### End-to-End Pipeline (Raw Data -> Website UI)

```mermaid
flowchart TD
    A["Raw Data (Immutable)<br/>ASHRAE DB II (109,033 rows)<br/>Indian EPW TMYx/ISHRAE Files"] --> B["Stage 1-2: Clean & Splits<br/>clean.py -> 58,512 complete cases<br/>GroupKFold + LOGO (splits.json)"]
    B --> C["Stage 3: Comfort Models & Baselines<br/>baselines.py (PMV/Adapt/IMAC: 0.4939)<br/>train.py -> XGB Champion A3 (0.4785, S1 FAIL)"]
    A --> D["Stage 4: Sampling & EnergyPlus 26.2.0<br/>sampler.py (1,000+500 LHS, seed 42)<br/>batch.py (2 modes: Free-Running & Ideal-Loads)<br/>9,988/10,000 runs (4,988 pairs)"]
    C --> E["Stage 5: Dual-Judge Coupling<br/>coupling.py (43.71M/43.69M hrs)<br/>O1_ml (argmax) + O1_adapt + O2 + D-017 Tiers"]
    D --> E
    E --> F["Stage 6: 25 XGBoost Surrogates<br/>Optuna 40 trials, 80/20 split (7,483 rows)<br/>23/25 R2 >= 0.95 (S2 PARTIAL)"]
    F --> G["Stage 7: NSGA-II + Direct Verification<br/>500 Pareto -> 50 re-run in EnergyPlus<br/>36/50 beat R1 & R2 (S3 PASS)"]
    G --> H["Stage 8-11: SHAP + Typologies + Export<br/>explain.py + Phase 8 (+1.5/+3.0C) + comfort/costs<br/>data/export/manifest.json (161 SHA-256 hashes)"]
    H --> I["FastAPI api/main.py (:8000)<br/>Read-only SHA-256 verified + ReportLab PDF"]
    H --> J["Next.js 16 frontend/src/data/*.json (:3000)<br/>9 Routes: Map, Survey, 3D Studio, Pareto, Explain, Models, About"]
    I -. optional PDF / API .-> J
```

### Step-by-Step Breakdown
1. **Clean & Split (`src/data/clean.py`, `make_splits.py`):** Drops `2,862` missing TSV rows (`106,171` left), drops `47,659` missing `ta/tr/rh/vel/clo/met` (`58,512` complete cases across `610` buildings, `21` countries), keeps `36` high-vel flags, maps `31` climate strings to `A/B/C/D`. India loses `16,469` of `18,639` valid TSV rows due to missing `tr` (`2,170` complete-case rows across `294` buildings).
2. **Baselines & ML Comfort (`baselines.py`, `train.py`):** Evaluates all models on identical complete-case rows; `Ablation_A3_OutdoorTemp` adds `t_mot_isd`, achieves GKF `0.4733` and Holdout A/B `0.4785` vs Adaptive 90% `0.4939` (`S1 FAIL`), saves calibrated `champion_comfort_model.joblib`.
3. **LHS Sampling & EnergyPlus Batch (`sampler.py`, `render.py`, `batch.py`):** Samples `1,000` initial 8-D designs/city (`seed=42`) + `500` augmentation (`seed=1042`). Each design runs in **two EnergyPlus modes** (`D-008`, `sim/batch.py`):
   - **Mode 1 — `free_running`:** Zero HVAC; measures hourly indoor $T_a$, $T_r$, $RH$, $T_{out}$ for comfort scoring ($O_1$).
   - **Mode 2 — `ideal_loads`:** `ZoneHVAC:IdealLoadsAirSystem` (`20 °C` heat / `26 °C` cool, `A-005`) measuring annual HVAC energy ($O_2$, kWh/m²/yr).
   Initial batch completed **`9,988 / 10,000` (`99.88%`)** runs (`4,988` valid paired designs after `D-014` pairing).
4. **Coupling & Surrogates (`coupling.py`, `train_surrogates.py`, `augment_and_refit.py`):** Applies dual comfort judges across `~43.7M` hourly records, computes Spearman $r_s$ (`D-017`), and fits `25` Optuna-tuned XGBoost surrogates on `7,483` augmented pairs (`1,485`–`1,500`/city).
5. **NSGA-II, Direct Verification & SHA-256 Export (`nsga2.py`, `tools/export_artifacts.py`):** Selects `500` Pareto designs (`100`/city), re-simulates `10`/city (`50` total) in EnergyPlus (`36/50` beat R1 & R2), runs SHAP (`explain.py`), generates `manifest.json` (`161` SHA-256 hashes), and feeds both `backend/api/` and `frontend/src/data/*.json`.

### Plain-Language Worked Example (Verified Real Data: **Jodhpur**)
- **User Inputs (Survey `/recommender`):** City = **Jodhpur** (Hot-Dry, `218.5 m`), Household concern = *"Too hot"*, Occupancy = `12 h/day` (`4,380 h/yr`), Cooling = `"None (Free-running)"`, Priority = `"Balanced (Knee-Point)"`.
- **Pipeline / API Resolution (`frontend/src/lib/api.ts:evaluateQuestionnaire` -> `pareto_Jodhpur.json`):**
  - Matches direct station **Jodhpur** (`0 km`, `D-017` **Low confidence** because `r_s = 0.109 < 0.80`).
  - Selects the EnergyPlus-verified Knee Point **`P_Jodhpur_052`** (`is_verified: true`): **142 mm** roof insulation (`0.1417 m`), **101 mm** wall insulation (`0.1007 m`), **Medium** clay-brick mass, roof absorptance **`0.605`**, WWR **`15.2%`**, overhang **`0.75 m`**, orientation **`350.6°`**, ventilation **`1.00 ACH`**.
  - **Resulting Recommendation vs Jodhpur R2 Conventional (`reference_results.json`):**
    - Verified ML Discomfort (`O1_ml`): **`40.74%`** vs R2 **`76.43%`** (**`-35.69 pp`** improvement; Adaptive 90%: **`35.92%`** vs **`49.89%`**).
    - Verified Energy (`O2` if conditioned): **`33.49 kWh/m²/yr`** vs R2 **`281.88 kWh/m²/yr`** (**`-248.39 kWh/m²/yr`**; displayed as `0 kWh/m²/yr (free-running: no HVAC)` when user selects free-running cooling).
    - **Monthly Chart (`/recommender`):** Plots real weather-file `dry_bulb_mean` (`City Comfort Norms`), explicitly marking indoor before/after curves unavailable in static mode.
    - **Cost Output (`D-025`):** **`"Cost data not included yet"`** / **`"UNAVAILABLE"`** (zero invented Rupee prices).

---

## 6. HOW IT SOLVES THE PROBLEM AND BENEFITS USERS
*(Strictly grounded in existing code & evidence)*
- **Homeowners / Self-builders:** Replaces guesswork with a 15-question plain-language survey (`/recommender`), interactive 3D visual changes (`/evaluate`), and EnergyPlus-verified passive specs compared against conventional brick homes (`R2`), while preventing false budget expectations by withholding unpopulated cost quotes (`D-025`).
- **Architects / Building Students:** Visualizes real comfort-vs-energy Pareto trade-offs (`/pareto`), quantifies design sensitivities (SHAP shows **WWR `31.3%`**, **wall insulation `19.2%`**, and **roof insulation `14.1%`** dominate overall envelope sensitivity across the 25 surrogates; `/explain`), and checks ENS/ECBC `R3` reference gaps across 30 Indian cities (`/cities`).
- **Researchers:** Provides building-disjoint `splits.json`, full failure logs (`S1 FAIL`, `2/25` surrogate misses, bound-pinning & 18 °C ground-sink diagnostics), deterministic `manifest.json` SHA-256 verification (`161` files), and downloadable CSV/JSON paper tables (`/about`).
- **Environment:** Identifies envelope assemblies reducing annual simulated HVAC demand (`O2`) by **`30.3` to `240.5 kWh/m²/yr`** vs R1/R2 across the 5 flagship cities (`README.md:29-33`), and **`3.86%` to `47.45%`** vs R3 across the 30-city expansion (`table1_results_30_cities.csv`). *(Embodied carbon `O3` reduction is NOT claimed because `materials.json` factors are `null` / Educational-use-restricted.)*

---

## 7. MOST VALUABLE FEATURES ALREADY BUILT (Ranked by User Value)

| Rank | Feature | What It Does & Why It Matters | Exact Implementation (`file`) |
|---|---|---|---|
| **1** | **Evidence Gating, Dual Judges & `D-017` Confidence Tiers** | Flags `28/30` cities as `Low` confidence (`2` `Medium`: Mumbai, Bengaluru) and pairs ML + Adaptive 90% so users aren't misled when models extrapolate | `ConfidenceBadge.tsx`, `StatusPairing.tsx`, `frontend/src/lib/stats.ts`, `constants.ts` |
| **2** | **Verified vs Estimated Badges (`D-033`)** | Strictly tags only the `50` re-simulated EnergyPlus designs as `"EnergyPlus verified"` (`pareto_id` matched, never array index) and reveals verification errors | `VerificationBadge.tsx`, `frontend/src/app/pareto/page.tsx`, `backend/src/costs/packages.py` |
| **3** | **30-City Interactive India Map & Explorer** | Searchable Survey of India map + zone filters + `CityCard` grid showing real `R3` vs best passive specs and flagging `"Data not available"` where surveys lack DB II votes | `IndiaClimateMap.tsx`, `CityCard.tsx`, `frontend/src/app/cities/page.tsx`, `cities.json` |
| **4** | **15-Question Comfort Survey & Haversine Matcher** | Translates homeowner answers into a tailored package (`pkg_budget`/`pkg_balanced`/`pkg_best_comfort`), `0–100` Comfort Fit score, and 12-month weather chart | `frontend/src/app/recommender/page.tsx`, `frontend/src/lib/api.ts`, `backend/src/comfort/fit.py` |
| **5** | **Interactive 3D Design Studio + Save / Compare / Share URL** | Live Three.js WebGL house (`OrbitControls`) + 8 sliders (`60 ms` live surrogate), 3 sample presets, `localStorage` save (max `5`), `.txt`/`.csv` export, and clamped share links | `Shelter3DViewer.tsx`, `frontend/src/app/evaluate/page.tsx`, `studio_utils.ts`, `design_params.ts` |
| **6** | **Cryptographic `manifest.json` + Null-Gated DSR Costs (`D-025`)** | Startup fails loudly if any of `161` export files fail SHA-256 or if unfilled DSR rates try to masquerade as quotes | `backend/api/loader.py`, `backend/tools/validate_costs.py`, `backend/src/costs/estimate.py` |
| **7** | **SHAP Attribution Explorer (`/explain`) & Model Lab (`/models`)** | Shows DB II physiological drivers (`ta 0.301`, `t_outdoor 0.214`, `tr 0.201`) + normalized 25-surrogate envelope shares + full S1 leaderboard with honest failure notes | `frontend/src/app/explain/page.tsx`, `models/page.tsx`, `shap_summary.json`, `models_leaderboard.json` |
| **8** | **Materials Catalogue & Builder PDF Export** | Plain-language specs for `12` tested materials (no fake INR prices) + ReportLab PDF with 12-month Matplotlib chart and manifest SHA-256 footer | `frontend/src/app/materials/page.tsx`, `materials.json`, `backend/api/pdf.py` |
| *N/A* | **Bilingual Hindi UI & Working Hindi PDF** | *Backend schema/locales/score strings exist in Hindi, and `NotoSansDevanagari*.ttf` files sit in `backend/api/fonts/`, **but Next.js UI has no Hindi switcher and `api/pdf.py` does not load NotoSansDevanagari*** | `frontend/src/lib/i18n.ts` *(unused in pages)*; `backend/api/pdf.py:45-73` *(buggy)* |

---

## 8. LIMITATIONS AND DRAWBACKS (Brutally Honest)

1. **S1 Negative Result (`README.md:19-22`, `final_results.md:54-60`):** ML Champion (`0.4785`) loses to Physical Adaptive 90% (`0.4939`) on Leave-One-Köppen-Group-Out A/B by `-0.0154`. Moreover, `coupling.py` used discrete `model.predict()` (`argmax`), making probability calibration **completely invariant** (`D-018` deviation).
2. **Low Confidence on `28 / 30` Cities & Thin/Missing Survey Data:**
   - All `5` flagship cities have `<80%` joint DB II envelope coverage (`27.91%` Mumbai to `77.26%` Shimla) due to high monsoon RH (`99th pct = 82.60%` in DB II; `phase4_surrogates.md:57`).
   - **Shimla** has `460` DB II rows with **`0` labelled TSV votes (`D-011`)** and `26.03%` winter hours below Adaptive 90% validity ($T_{rm} < 10^\circ\text{C}$). **Jodhpur** has no city-specific DB II station (`Ahmedabad/Jaipur` proxy); desert classes have `2` buildings each (`PROJECT_SPEC.md:129`).
   - **India DB II row attrition:** `16,469` of `18,639` valid-TSV Indian rows lacked `tr` (`2,170` complete cases; `69.32%` offices, `0%` emergency shelters).
3. **Dual-Judge Disagreement in Delhi & Jodhpur (`final_results_v2.md:87-98`):** Cold-side agreement is strong ($r \approx 0.97$), **but warm discomfort diverges `3.55x`–`4.08x`** (`Jodhpur`: ML `22.62%` vs Adapt `5.54%`, $r_s = 0.109$; `New Delhi`: ML `14.29%` vs Adapt `4.02%`, $r_s = 0.195$).
4. **High Residual Discomfort & Apartment Non-Dominance:** Even the best verified shelter in **Shimla** keeps `67.95%` ML (`40.69%` Adapt) discomfort hours; Bengaluru still has `45.74%` ML (`14.89%` Adapt). In Phase 11 E2E testing (`test_e2e_product.py`), **`27 / 135` packages (mostly `apartment`) failed to beat R2** due to trapped gains in adiabatic party-wall zones.
5. **Surrogate Misses & Near-Zero Verification MRE (`phase4_surrogates.md`, `final_results.md:141-147`):** `2 / 25` surrogates miss $R^2 \ge 0.95$ (`Mumbai O1_ml = 0.9406`, `Shimla warm_ml = 0.9225` due to `0.43%` variance). Earlier NSGA-II produced `59` negative $O_2$ predictions clipped to `0` (`Mumbai min -9.36`), causing verification MREs of **`269.40%` (Mumbai)** and **`120.23%` (Bengaluru)**. Also, Design Studio's client-side `surrogate.ts` is **IDW interpolation (`k=4`) over 100 Pareto points**, NOT an XGBoost `.joblib` model (and omits `orientation`), while `25` surrogate `.joblib` files are omitted from `backend/models/` (`models/` contains only `champion_comfort_model.joblib`).
6. **Simulation-Only Assumptions, Reference Shelters & Morphing Limits:** Zero physical validation; constant `met=1.1`, `vel=0.15 m/s`, `clo={0.5, 0.7, 1.0}`, `ConstantSensibleHeatRatio=0.7`. R1/R2 are uninsulated (`0 mm`) `20 m²` shelters (`A-006/A-007`), making %-improvement vs R1/R2 look larger than vs code-compliant R3 (whose own non-prescribed parameters `0.30 m` overhang, `5.0 ACH`, `0.15 WWR` are assumed). Morphing uses uniform monthly shifts (`D-023`) ignoring UHI and monsoon dynamics; raw EPWs showed up to `7.42 °C` dew-point anomalies and `0.8 °C` divergence between legacy `TMYx` and `TMYx.2011-2025` (`D-034`).
7. **Unpopulated Costs & Failing Backend Tests:** All CPWD DSR cost rates are `null` (`D-025`); ICE V5.0 forbids software/research carbon calculations (`README.md:131`). Running `pytest tests/` in `backend/` currently reports **`48 passed, 2 failed, 1 skipped`**: `test_parse_epw_ground_temperatures` and `test_render_includes_ground_temperature_object` fail because raw `IND_RJ_Jodhpur.423390_TMYx.epw` is not bundled under `backend/data/raw/`, and `test_splits.py` skips parquet checks because raw DB II parquets are omitted.
8. **Code-Level Issues (`rules.py`, `api/pdf.py`, `api.ts`, `audit_fix_plan.md`):**
   - **`backend/rules.py` ("ThermoHome AI") Audit:**
     1. **Unused parameters:** `season` (`rules.py:46, 424`) and `comfort_need` (`rules.py:46, 427`) are echoed untouched in the returned dictionary and **never influence any branch or material**.
     2. **Zone-name parsing bug:** `if "Humid" in zone_norm: ... elif "Dry" in zone_norm: ... elif "Cold" in zone_norm:` (`rules.py:69-77`) misclassifies **`"Cold-Dry"` as `"Hot-Dry"`** and **`"Cold-Humid"` as `"Hot-Humid"`** because `"Dry"`/`"Humid"` are checked before `"Cold"`.
     3. **Hard-coded windward directions:** Always sets polar windward = `North`/`South` (`rules.py:67`) and `Hot-Humid` monsoon windward = `["South", "West"]` (`rules.py:325`, ignoring Bay of Bengal East/SE winds in Chennai/Visakhapatnam).
     4. **String-typed metrics & ungrounded values:** `u_value` and `r_value` are human strings (`"U ≈ 0.24 W/m²K"`, `"SRI > 75 (Albedo ≈ 0.72)"`, `"N/A"`) mixing thermal resistance, SRI, and heat capacity; `"8–10 hour thermal lag"` (`rules.py:203`) and all `U`/`R`/`Cost` tiers lack any data/code source.
   - **Hindi PDF (`backend/api/pdf.py:45-73`)**: Despite `D-032` and `NotoSansDevanagari*.ttf` sitting in `backend/api/fonts/`, `init_fonts()` registers `DejaVuSans.ttf` from matplotlib and returns early — never loading Noto Devanagari!
   - **Survey Fan Energy (`frontend/src/lib/api.ts`)**: `annual_discomfort_hours` scales linearly by `hours * 365` ignoring diurnal afternoon heat peaks (`audit_fix_plan.md:196`); `monthly` PDF chart (`pdf.py:125`) synthesizes `cand_top + 3.0` if `ref_series` is missing; `Shimla` has no rows in `table2_flagship_robustness.json` (rendered blank on `/pareto`).

---

## 9. INCONSISTENCIES TO FIX BEFORE PRESENTING

| Mismatch / Inconsistency | Where Found | Why It Matters | Exact Fix Before Presenting |
|---|---|---|---|
| **4 Different Project / Brand Names** | UI/meta uses `ClimateCompass`; `backend/api/pdf.py:108`, `scripts/run_product.sh`, `data/costs/materials.json` say `ClimateAdapt-Comfort`; `backend/rules.py:4` says `ThermoHome AI`; folder is `Comfort-home-main-2` | Evaluators see mixed product names in live PDF footers and code | Note `"ClimateCompass (formerly ClimateAdapt-Comfort)"` on Slide 1; update `backend/api/pdf.py:108` footer string in a post-submission cleanup PR |
| **`README.md` S4 Claims Streamlit (`src/app/app.py`, `tests/test_app.py`)** | `README.md:34-36` says Streamlit passes `6` UI tests (`tests/test_app.py`), while `README.md:63` says Streamlit prototypes were removed! `src/app/` & `tests/test_app.py` only exist inside legacy `Comfort-home-main/` | Direct contradiction if a reviewer opens `README.md` or runs `pytest tests/test_app.py` | Update `README.md §2 S4` to distinguish `v1 S4 (Streamlit archived in Comfort-home-main/)` vs `v2 S4 (FastAPI 13/13 + Next.js 74/74 + Axe 0 violations)` |
| **README Repo Tree & Data Claims vs Reality** | `README.md:148` lists `25 XGBoost surrogates` in `backend/models/` (`1` file present); `README.md:155` says `8` routes (`9` exist, missing `/materials`); `README.md:131` says carbon files excluded (`materials.json` & `ice_materials_extracted.csv` notes exist); `README.md:17` links `docs/` instead of `backend/docs/` | Reviewer cloning GitHub repo won't find 25 `.joblib` files or broken links | Fix paths (`backend/docs/`), list `/materials`, and state surrogate `.joblib`s are regenerated locally via `augment_and_refit.py` |
| **Hindi / Bilingual Claim Not Wired in Frontend or PDF** | `backend/api/main.py:11` & `i18n.ts` advertise `"Full bilingual English/Hindi support"`, but Next.js UI has **zero language toggle** and `api/pdf.py` ignores `NotoSansDevanagari*.ttf` | Examiner testing Hindi PDF or web toggle will see English UI / missing Devanagari glyphs | State honestly: bilingual **schema/dictionaries exist**, active UI language toggle & Noto font loading in `pdf.py` are **Future Scope** |
| **GPS / Body-Temperature Claims** | Mentioned in earlier `TRACKER.md:266` (`E-053` deleted Streamlit `ThermoHome AI` prototype); **NOT FOUND IN CODE** of active FastAPI/Next.js app | Claiming GPS/body-temp features during demo would be false | State explicitly that v2 uses city selection + Haversine distance matching (`api.ts`), not GPS sensors or body-temp inputs |
| **`43.69M` vs `43.71M` Hourly Records & `6,700` vs `2,170`/`18,714` India Rows** | `README.md:119` (`43.69M` = `4,988` paired $\times 8,760$) vs `frontend/src/data/applicability.json` (`43,712,400 = 43.71M` from `4,990` FR); `DATA_AND_MODELS.md:13` (`6,700` India rows) vs `phase2_cleaning_log.txt` (`18,714` raw / `2,170` clean) | Panel catches conflicting sample sizes across slides | Quote exact definitions: `43,712,400` (`43.71M`) free-running hourly audit samples vs `43,694,880` (`43.69M`) paired hours; `18,714` raw / `2,170` complete-case India rows (`6,700` in `DATA_AND_MODELS.md` is stale/unreconciled) |
| **Dual-Judge Spearman `0.109` vs `0.099` (`Phase 4b` vs `Phase 4a`)** | `cities.json`/`final_results*.md` use Phase 4b (`0.109, 0.945, 0.195, 0.943, 0.868`); `applicability.json`/`COMFORT_FIT.md` use `0.099, 0.946, 0.190, 0.942, 0.867` (and `final_results_v2.md:81` mislabels Mumbai `Low`) | Reviewer reading CSVs vs JSONs spots 0.001–0.010 shift | Always cite canonical Phase 4b (`0.109, 0.945, 0.195, 0.943, 0.868` -> Mumbai & Bengaluru `Medium`) and note Phase 4a discrepancy (already disclosed on `/about`) |
| **Two Failing Backend Tests + Decision/Assumption ID Collisions** | `test_ground_temperature.py` (`2` fails due to unbundled Jodhpur EPW); `TRACKER.md` duplicates `A-008..A-010` and `D-029` (`PROJECT_SPEC.md:69` vs `TRACKER.md:194`) | Running `pytest` live shows 2 red failures if unexplained | Explain upfront raw EPWs are gitignored (`backend/data/raw/`), so 2 EPW-file tests fail when raw data isn't placed |

---

## 10. FUTURE SCOPE AND POSSIBLE ADDITIONS

- **Short-Term (Engineering Cleanup — Days to Weeks):**
  1. Wire `backend/api/fonts/NotoSansDevanagari-Regular.ttf` inside `api/pdf.py:init_fonts()` and add the EN/HI toggle in `frontend/src/app/recommender/page.tsx` using existing `TRANSLATIONS` (`i18n.ts`) -> unlocks real Hindi delivery.
  2. Populate official **CPWD DSR 2021/2023** rates in `backend/data/costs/dsr_rates_template.csv` and state SERC tariffs -> turns `"UNAVAILABLE"` into regional cost + payback ranges (`D-025`).
  3. Reconcile `README.md §2 S4`, archive or delete orphaned `rules.py` / `Comfort-home-main/`, and bundle one test EPW fixture so `pytest` passes `51/51`.
- **Medium-Term (Product & Data Coverage — 1 to 3 Months):**
  1. Expand Design Studio (`/evaluate`) from IDW over 100 Pareto points to serving real trained `XGBRegressor` surrogates + local `SHAP` micro-waterfalls via `/api/v1/designs/{id}/explain`.
  2. Add user-editable floor plans, diurnal occupancy schedules (morning/afternoon/night masks), and ceiling-fan elevated airspeed modeling (`ASHRAE 55` / `IMAC` air-speed offset instead of penalizing fans as AC).
  3. Complete `435`-station batch pipeline (`station_registry.csv`) with full Pareto + R3 verification on the web map.
- **Long-Term / Research-Level (Thesis / Publication Extension — 6+ Months):**
  1. **Physical Field Validation (IoT Sensors & Post-Occupancy Surveys):** Measure indoor $T_a, T_r, RH, v$ and TSV in occupied low-income dwellings across all 5 zones (especially **Shimla** where DB II has 0 votes and **Jodhpur** to test the humidity-penalty disagreement hypothesis).
  2. **RCM / CMIP6 Dynamic Climate Morphing:** Replace uniform monthly temperature shifting (`D-023`) with downscaled CORDEX/CMIP6 diurnal/monsoon projections and Urban Heat Island modeling.
  3. **Multi-Zone Coupled Simulation & Carbon Accounting:** Move beyond `20 m²` single-zone `shelter_v1` to multi-room cross-ventilation (`AirflowNetwork`) and licensed non-educational embodied carbon datasets (`O3`).

---

## 11. EXPECTED PANEL / VIVA QUESTIONS (32 Questions & Honest Grounded Answers)

### Problem, Novelty & Literature
1. **Q1. What exact gap does ClimateCompass fill compared to standard ECBC/ENS compliance checks or standalone EnergyPlus?**  
   *A:* ECBC/ENS checks prescriptive U-values, whereas standalone EnergyPlus only outputs indoor temperatures/energy, not human thermal sensation. ClimateCompass couples DB II empirical sensation (`O1_ml`) and ASHRAE 55 adaptive comfort (`O1_adapt`) with EnergyPlus, surrogate NSGA-II, verification, and SHAP (`PROJECT_SPEC.md §1`).
2. **Q2. Why train an ML comfort model on ASHRAE DB II instead of just using Fanger PMV or IMAC?**  
   *A:* To test empirically whether tree/neural models learning nonlinear interactions (`ta`, `tr`, `rh`, `vel`, `clo`, `met`, `t_mot_isd`) beat PMV and adaptive rules on unseen climates (`S1`). When it didn't (`-0.0154`), keeping dual judges exposed where ML and physics disagree.
3. **Q3. Why is preserving Mean Radiant Temperature (`tr`) without imputing `tr = ta` (Decision D-005) scientifically critical?**  
   *A:* Passive roof insulation, cool coatings (`roof_solar_absorptance`), and shading modify ceiling/wall surface temperatures—which directly changes `tr`. Imputing `tr = ta` erases the radiant physics we optimize (`PROJECT_SPEC.md:45`). In DB II, SHAP confirms `tr` is the #3 comfort driver (`0.201`; `shap_champion_db2.csv`).
4. **Q4. Why include IMAC and Adaptive 90% in the baseline evaluation?**  
   *A:* Global PMV is biased toward steady-state AC chambers; adaptive models (ASHRAE 55, Indian IMAC NV/MM) capture behavioral adaptation in naturally ventilated Indian buildings (`baselines.py:47-99`).

### Data Quality, Splits & Negative Result (`S1 FAIL`)
5. **Q5. Why did you drop from `109,033` rows to `58,512`, and why did India lose ~88% of rows?**  
   *A:* `2,862` rows lacked `thermal_sensation`, and `47,659` lacked at least one of the 6 physical inputs (`phase2_cleaning_log.txt`). In India (`18,714` raw rows), **`16,469` lacked measured `tr`**, leaving `2,170` complete-case rows (`D-005` forbade imputing `tr = ta`). `D-004a` additionally tested NaN-tolerant XGBoost on all `106,171` valid-TSV rows (`0.4402` Holdout A/B).
6. **Q6. Why GroupKFold by `building_id` and Leave-One-Köppen-Group-Out (LOGO) instead of a random train/test split?**  
   *A:* Random row splits leak building microclimate and occupant cohorts between train and test, inflating accuracy. `splits.json` asserts zero `building_id` overlap (`D-006`). Also, `6` (or `12` depending on clean vs raw) of `31` raw climate classes have `<3` buildings, requiring aggregation to major groups `A/B/C/D`.
7. **Q7. Your primary ML hypothesis failed Criterion S1 (`0.4785` vs Adaptive 90% `0.4939`). Doesn't that invalidate the project?**  
   *A:* No — an honest negative result proves our validation is leak-free. On building-held-out GroupKFold within shared climates, ML wins (`0.4733` vs `0.4390`), **but when extrapolating to entirely unseen Köppen zones (Holdout A+B)**, Adaptive 90%'s linear running-mean physics generalizes better (`+0.0154`; `DATA_AND_MODELS.md §3`). We therefore retained both as dual judges (`D-013`).
8. **Q8. Why did pre-fix Ablation A2 collapse to `0.2881` F1 and then recover to `0.4706`?**  
   *A:* A categorical encoding bug leaked/misaligned `cooling_type` categories correlated with geography (`phase2_models.md:128`, fixed in `E-015` using train-only `OneHotEncoder`).
9. **Q9. Why did probability calibration (`CalibratedClassifierCV`) have zero effect on `O1_ml`?**  
   *A:* `coupling.py` switched to discrete `model.predict()` (`argmax` over `{cool, neutral, warm}`). Monotonic sigmoid calibration scales probabilities without changing which class is highest (`D-018` deviation documented in `final_results.md:59-60`).

### Simulation, Coupling & Surrogates (`S2 PARTIAL`)
10. **Q10. What are the "2 EnergyPlus modes" and why run both?**  
    *A:* Mode 1 (`free_running`) turns off HVAC to observe passive indoor `ta, tr, rh` for comfort (`O1`). Mode 2 (`ideal_loads`) activates `20/26 °C` ideal HVAC loads to measure annual energy demand (`O2` in kWh/m²/yr) (`D-008`, `D-014`).
11. **Q11. Why did `12` out of `10,000` EnergyPlus runs fail or get dropped (`9,988` completed -> `4,988` pairs)?**  
    *A:* `12` individual runs failed/dropped across Jodhpur (`990` valid pairs) and 1 each in New Delhi (`999`) and Bengaluru (`999`); strict pairing (`D-014`) drops a design if either mode fails so `O1` and `O2` always match identical designs.
12. **Q12. Why did `2` out of `25` surrogates fail `R² >= 0.95` (`Mumbai O1_ml = 0.9406`, `Shimla warm_ml = 0.9225`)?**  
    *A:* In Shimla, warm discomfort occurs in only `0.43% ± 0.75%` of hours — tiny target variance reduces `R²` even though `MAE` is tiny (`0.213` pp, `NMAE = 1.43%`). In Mumbai, narrow high-humidity swings near the comfort boundary reduce `O1_ml` `R²` (`0.9406`, `MAE = 1.274` pp).
13. **Q13. What bugs did you catch during post-Phase-6 physics audits?**  
    *A:* Two major EnergyPlus model issues (`TRACKER.md:196, 200`): (1) `Always_On` natural ventilation let hot daytime Jodhpur/Mumbai air enter, shifting mean $T_a$ by only `0.24 °C` and pinning `100%` of verified Pareto designs to `1.0 ACH` (fixed with `T_in > 24 °C` & `dT >= 1 °C` control in `D-031`), and (2) default `18.0 °C` ground temperature artificially cooled Jodhpur summers by `8.4 °C` at the 95th percentile and `207 kWh/m²` (fixed with 0.5m EPW header monthly ground temps in `D-035`).

### Optimization, Verification (`S3 PASS`) & Confidence Tiers
14. **Q14. Why use XGBoost surrogates inside NSGA-II instead of running EnergyPlus directly inside NSGA-II?**  
    *A:* Evaluating `20,000` individuals (`pop=100 x gen=200`) per city directly in EnergyPlus would take days; `1,500` runs + Optuna surrogates take ~`11 min`, NSGA-II runs in seconds, and we re-verify `50` Pareto candidates directly in EnergyPlus (`nsga2.py`).
15. **Q15. Explain the `36 / 50` S3 verification result — why didn't `14 / 50` beat R1 & R2?**  
    *A:* A design passes S3 only if its **direct EnergyPlus run** beats BOTH R1 and R2 on **all three objectives simultaneously** (`O1_ml`, `O1_adapt`, `O2`). Designs on extreme edges of the Pareto front (e.g., ultra-low energy with slightly higher adaptive discomfort) miss one objective, leaving `7/10` Jodhpur, `7/10` Mumbai, `6/10` New Delhi, `8/10` Bengaluru, `8/10` Shimla = `36/50` (`72%`).
16. **Q16. Why were `59` Pareto $O_2$ predictions clipped to zero and why did verification MRE hit `269%` in Mumbai and `120%` in Bengaluru?**  
    *A:* Surrogate linear extrapolation predicted small negative energy (`min -9.36` in Mumbai) where true EnergyPlus $O_2$ was near zero (`0.69 kWh/m²`); dividing modest `MAE` (`4.35–6.81 kWh/m²`) by tiny denominators (`< 1 kWh/m²`) produces huge percentage MREs (`final_results.md:141-147`). `D-033` bars clipped predictions from verified badges.
17. **Q17. Why do `28 / 30` cities carry `Low` confidence (`D-017`)?**  
    *A:* `Medium` requires BOTH dual-judge Spearman $r_s \ge 0.8$ AND Adaptive 90% validity $\ge 80\%$. Mumbai (`0.945`, `100%`) and Bengaluru (`0.943`, `100%`) pass. Shimla fails Adaptive validity (`73.97%` + zero DB II votes `D-011`); New Delhi (`0.195`) and Jodhpur (`0.109`) fail Spearman agreement; the `25` batch cities have no local DB II comfort validation (`D-029`).
18. **Q18. Why do the two judges disagree so strongly in Jodhpur (`r_s = 0.109`) and New Delhi (`r_s = 0.195`)?**  
    *A:* They agree on winter cold discomfort (`r ≈ 0.97`), **but ML predicts 3.55×–4.08× more warm discomfort** (`22.62%` vs `5.54%` in Jodhpur) when ambient dry air or seasonal extremes diverge from Adaptive 90%'s humidity-agnostic linear band. We explicitly state the exact mechanism remains unverified empirically (`final_results.md:88`).

### Limitations, Honesty, Implementation & Future Work ("Hard" Questions)
19. **Q19. Why are `100%` of cities under `80%` joint DB II training envelope (`27.91%` Mumbai)? Doesn't that mean your ML model extrapolates everywhere?**  
    *A:* Yes — specifically on **relative humidity** (`RH` 99th percentile in DB II = `82.60%`, while monsoon India reaches `85–95%`). Indoor `ta` and `tr` fall `97.8%–100%` in-envelope, so we flag every city under `80%` joint applicability (`D-015`) instead of hiding extrapolation.
20. **Q20. Why didn't you include real Indian construction costs or embodied carbon (`O3`)?**  
    *A:* CPWD DSR item codes are mapped (`D-020`), **but rates in `dsr_rates.json` remain unpopulated (`"TO BE FILLED"`)**; per `D-025`, we never invent rupee quotes and block startup unless `--allow-unfilled-costs` is passed. ICE V5.0 Educational license strictly prohibits software/research carbon calculations (`README.md:131`).
21. **Q21. Why did `27 / 135` v2 packages (mostly `apartment`) fail to beat R2?**  
    *A:* In `templates/apartment.idf`, adiabatic party boundaries trap internal heat gains, reducing passive heat dissipation compared with detached shelters/houses (`final_results_v2.md:65-66`).
22. **Q22. Why are `R1` and `R2` uninsulated (`0 mm`) when comparing improvements?**  
    *A:* `R1` and `R2` reflect common uninsulated lightweight/masonry shelters (`A-006/A-007`), **not** Indian building codes. That is why Table 1/Table 4 (`30` cities) added **`R3` (ENS 2024 / ECBC 2017 compliant)**, showing more conservative `1.0%–23.2 pp` O1 gains and `3.9%–47.5%` energy cuts.
23. **Q23. Why do `2` backend pytest tests fail right now?**  
    *A:* `test_ground_temperature.py` checks raw `IND_RJ_Jodhpur.423390_TMYx.epw` under `backend/data/raw/`, which is gitignored/unbundled in distribution (`48` passed, `2` failed, `1` skipped).
24. **Q24. Why does `rules.py` ("ThermoHome AI") exist if the pipeline doesn't use it?**  
    *A:* It is a leftover rule-based prototype from the removed Streamlit interface (`TRACKER.md:266`). It has unused parameters (`season`, `comfort_need`), a `"Cold-Dry"` substring bug, and unsourced string U-values, so it is **excluded** from the API and web client.
25. **Q25. Why does Next.js Design Studio (`/evaluate`) use IDW over 100 Pareto points instead of XGBoost?**  
    *A:* Because Next.js runs standalone/offline in the browser without Python (`25` `.joblib` models are not shipped in `frontend/`). Wait — we explicitly show `"Estimated"` vs `"EnergyPlus verified"` badges and provide nearest-verified Pareto comparison to guard against IDW error.
26. **Q26. How do you ensure reproducibility if the `1,500`-run EnergyPlus pipeline takes >1 hour?**  
    *A:* Fixed seed `42` (`1042` augmentation), deterministic `splits.json`, `manifest.json` (`161` SHA-256 checksums checked at FastAPI startup), committed `data/processed/*.csv/*.json` & `frontend/src/data/*.json`, and `--smoke` mode (`140.3 s`) for end-to-end verification.
27. **Q27. Can a builder use these numbers directly for ECBC/GRIHA certification or structural design?**  
    *A:* **No** (`final_results_v2.md:141-145`). It excludes structural loads (`IS 1893`/`IS 875`), plumbing/MEP, contractor quotes, and site field validation.
28. **Q28. Why did Bengaluru converge to `N = 1` Pareto point in Table 1/Table 3 (`30`-city pipeline)?**  
    *A:* Benign year-round temperate weather allowed one dominant low-energy/low-discomfort design (`cand_001`) to dominate all others, making Spearman future-rank testing impossible (`"not testable (N<5)"`).
29. **Q29. Does future-climate morphing capture heatwaves or stronger Indian monsoons?**  
    *A:* **No.** `morph_epw.py` shifts monthly dry-bulb temperatures uniformly (`+1.5 °C`/`+3.0 °C`) with constant RH (Belcher et al., 2005), omitting diurnal extremes, storm dynamics, and Urban Heat Island effects (`R-013`).
30. **Q30. What is the single most impactful passive measure your SHAP results reveal?**  
    *A:* Across all 25 surrogates (`shap_summary.json`), **Window-to-Wall Ratio (`WWR`, `31.3%`)**, **wall insulation (`19.2%`)**, **roof insulation (`14.1%`)**, and **ventilation (`12.0%`)** drive comfort and energy most strongly, though dominant levers flip by zone (cooling roof/WWR in Jodhpur vs solar absorptance/airtightness in Shimla).
31. **Q31. Why did Comfort Fit penalize a ceiling fan identically to AC in `api.ts`?**  
    *A:* Flagged in Phase 0 (`audit_fix_plan.md:204`): `"fan"` now passes `0` HVAC energy in `evaluateQuestionnaire`, though `/evaluate` and simulations do not yet model elevated convective air speed (`vel > 0.15 m/s`).
32. **Q32. If given 3 more months, what is your top research priority?**  
    *A:* Physical sensor deployment + TSV field surveys in Shimla (zero votes) and Jodhpur (dual-judge divergence), plus completing the `435`-station Indian batch under D-031/D-035 physics fixes and verified CPWD DSR cost rates.

---

## 12. SLIDE-BY-SLIDE PRESENTATION OUTLINE (14 Slides)

| # | Slide Title | Key Bullets | Show (Figure / Table / Live Page) | Speaker Notes (2–3 Sentences) |
|---|---|---|---|---|
| **1** | **ClimateCompass: Passive Home Design Across India** | Tagline: *"Navigate your design choices, city by city"*; Motivation; End-to-end scope | Home Hero (`/`) screenshot | *"India faces wide climatic extremes, from desert heat in Jodhpur to freezing winters in Shimla. ClimateCompass couples comfort science, building simulation, and multi-objective optimization into a free, honest web decision tool."* |
| **2** | **Problem Statement & Research Question** | Gap between prescriptive codes & occupant comfort; Exact RQ (`PROJECT_SPEC.md §1`); S1–S4 criteria | 4-box Criteria Scorecard (`/`) | *"Our research tests whether global thermal-comfort data coupled to EnergyPlus and NSGA-II can beat traditional comfort baselines and reference homes—while refusing to hide negative findings."* |
| **3** | **Literature Survey & Research Gaps** | Fanger PMV, ASHRAE 55 Adaptive, Indian IMAC (Manu et al., 2016), DB II, Belcher Morphing | Compact Literature Survey Table (Sec 4) | *"Existing comfort models struggle across diverse Indian buildings, and simulation papers rarely verify Pareto surrogates or disclose applicability gaps. We evaluate all baselines on identical building-held-out rows."* |
| **4** | **Novelty & Contributions** | Dual-judge coupling (`D-013`); Radiant temp preservation (`D-005`); `D-017` confidence tiers; Null-gated costs (`D-025`); 30-city expansion | System Architecture block diagram | *"Instead of trusting one uncalibrated ML model, we retain both ML and Adaptive 90%, verify 50 candidate designs directly in EnergyPlus, and gate 28 of 30 cities as Low confidence."* |
| **5** | **Data Sources & Cleaning Audit** | DB II (`109,033` -> `58,512`); India `tr` loss (`18,714` -> `2,170`); `0` Shimla TSV votes (`D-011`); TMYx weather & ICE restrictions | Cleaning funnel + `koppen_group_map` summary | *"We rejected imputing missing radiant temperature because wall and roof upgrades directly change radiant heat. That honest choice dropped 16,469 Indian rows and exposed Shimla's zero-vote gap."* |
| **6** | **End-to-End Pipeline & Dual Comfort Judges** | GroupKFold + LOGO splits (`splits.json`); `Ablation_A3` vs Baselines; `9,988/10,000` EnergyPlus runs (Free-running + Ideal-loads) | Mermaid Pipeline Diagram (Sec 5) | *"Every design runs twice in EnergyPlus—once free-running to score human comfort, and once with ideal HVAC loads to measure annual energy in kilowatt-hours per square meter."* |
| **7** | **Result 1 (Negative Result): Comfort Leaderboard (`S1 FAIL`)** | Adaptive 90% (`0.4939`) vs ML Champion (`0.4785`, `-0.0154`); GroupKFold (`0.4733`) vs LOGO; Calibration invariance (`D-018`) | `/models` Leaderboard screenshot | *"On unseen climates, physical Adaptive 90% beat our best ML model by 0.0154 macro-F1—a clear S1 failure. Reporting this honestly drove our dual-judge architecture."* |
| **8** | **Result 2: Surrogates (`S2 PARTIAL`) & Applicability (`D-017`)** | `23/25` surrogates $\ge 0.95$ ($O_2$ mean `0.987`); Why Mumbai (`0.9406`) & Shimla (`0.9225`) miss; Monsoon RH (`27.9%–77.3%` in-envelope); Spearman `0.109–0.945` | `/models` Surrogate Matrix + `r_s` table (`README §3`) | *"Twenty-three of 25 XGBoost surrogates passed R² ≥ 0.95, enabling fast optimization. Because monsoon humidity falls outside DB II and judges diverge in Delhi and Jodhpur, only Mumbai and Bengaluru earn Medium confidence."* |
| **9** | **Result 3: EnergyPlus Verification (`S3 PASS: 36/50`)** | 500 Pareto -> 50 verified in EnergyPlus; `36/50` beat R1 & R2 on all 3 objectives; Jodhpur `-39.1 pp` & `-240.5 kWh/m²`; Verification error (`59` clipped $O_2$) | `/pareto` scatter plot (`Jodhpur` + R1/R2) | *"Direct EnergyPlus re-simulation confirmed 36 of 50 Pareto designs outperform both lightweight and brick reference homes simultaneously across all 5 zones, though near-zero Mumbai energy inflated relative error percentages."* |
| **10** | **Result 4: SHAP Explainability & Worked Example** | DB II drivers (`ta`, `t_outdoor`, `tr`); 25-surrogate shares (`WWR 31.3%`, `Wall 19.2%`, `Roof 14.1%`); `P_Jodhpur_052` walkthrough | `/explain` charts screenshot | *"SHAP confirms air, outdoor running mean, and radiant temperature dominate human comfort, while glazing ratio and wall/roof insulation control home performance across climates."* |
| **11** | **30-City Expansion & Future Climate Robustness** | 30 Indian cities vs ENS/ECBC `R3` (`Table 1`); `+1.5 °C / +3.0 °C` warming (`Table 2/3`); Bengaluru `N=1`, Apartment `27/135` fail | `/cities` 30-city India Map screenshot | *"Extending to 30 Indian cities against code baseline R3 shows 1 to 23 percentage points better comfort and up to 47% lower HVAC energy—while revealing trapped heat in multi-family apartments."* |
| **12** | **Web Platform Live Architecture & Demo Preview** | Decoupled `Next.js 16` + read-only `FastAPI` (`161` SHA-256 manifest); Survey, 3D Studio, Materials, ReportLab PDF | `/evaluate` 3D Studio + `/recommender` screenshot | *"Users never run slow simulations at runtime. Everything serves cryptographically verified results offline with 74 passing frontend tests and zero Axe accessibility violations."* |
| **13** | **Brutal Limitations & Engineering Honesty** | Single-zone assumptions; Unfilled DSR costs (`D-025`); Removed `rules.py` flaws; Missing Hindi UI/Noto wiring; Uniform morphing; 2 missing-EPW pytest fails | Honest Limitations checklist (`/about` #1 section) | *"Every limitation—from missing Shimla survey votes to unfilled CPWD cost rates and two failing local raw-EPW tests—is surfaced upfront to prevent overclaiming."* |
| **14** | **Future Scope & Conclusion** | Short: Noto Hindi PDF + DSR CSV rates; Medium: live XGB/SHAP API + airflow fan cooling; Long: physical sensors + CMIP6; Takeaways | Roadmap summary table | *"ClimateCompass demonstrates that combining passive building simulation with strict negative-result disclosure yields trustworthy climate guidance—and clear priorities for future field validation."* |

---

## 13. ONE-PAGE ABSTRACT & KEYWORDS

### Abstract
Passive building envelope design can substantially cut thermal discomfort and air-conditioning energy demand across India’s diverse climates, yet empirical thermal-comfort models trained on global field surveys are rarely audited for out-of-distribution failure or coupled end-to-end with verified building physics optimization. **ClimateCompass** *(formerly ClimateAdapt-Comfort)* presents an auditable, offline decision-support pipeline integrating **ASHRAE Global Thermal Comfort Database II** (`109,033` raw rows; `58,512` complete cases), **EnergyPlus 26.2.0** parametric simulations, **XGBoost** surrogates, **NSGA-II** multi-objective optimization, and **SHAP (`TreeExplainer`)** attribution across five Indian reference climates (Jodhpur, Mumbai, New Delhi, Bengaluru, Shimla), extended to `30` cities, three additional building typologies, and $+1.5^\circ\text{C}/+3.0^\circ\text{C}$ warming scenarios. Under strict building-disjoint (`GroupKFold`) and climate-disjoint (`Leave-One-Köppen-Group-Out`) evaluation on identical test rows, the calibrated ML Champion (`Ablation_A3_OutdoorTemp`, Holdout A/B Macro-F1 `0.4785`) fails Criterion S1 against the physical ASHRAE 55 Adaptive 90% model (`0.4939`, margin `-0.0154`), motivating a dual comfort-judge design (`O1_ml` + `O1_adapt`). Across `9,988 / 10,000` EnergyPlus runs (`4,988` paired designs; `7,483` augmented pairs), `23 / 25` Optuna-tuned XGBoost surrogates achieve held-out $R^2 \ge 0.95$ (mean $O_2$ $R^2 = 0.987$; `S2 PARTIAL`). Subsequent NSGA-II search (`500` candidates) and direct EnergyPlus re-simulation (`50` designs) confirm **Criterion S3 (`PASS`)**: `36 / 50` (`72.0%`) verified shelters beat both lightweight (`R1`) and brick (`R2`) references on all objectives simultaneously, lowering ML discomfort by `9.42`–`39.08` percentage points and annual HVAC energy by `30.33`–`240.47 kWh/m²/yr`. Applicability checks expose severe monsoon humidity out-of-envelope conditions (`27.91%`–`77.26%` joint coverage), Shimla’s lack of DB II sensation votes (`D-011`), and `3.55x`–`4.08x` warm-discomfort judge divergence in New Delhi (`r_s = 0.195`) and Jodhpur (`r_s = 0.109`), assigning **Low** confidence to `28 / 30` cities (`D-017`). Deployed via a read-only `FastAPI` service (`161` SHA-256 checksummed exports) and a `Next.js 16` web client (`74/74` tests, `0` Axe accessibility errors) with strictly null-gated construction costs (`D-025`), ClimateCompass illustrates how rigorous evidence gating strengthens passive-design decision tools.

**Keywords:** Passive Building Design; Thermal Comfort; ASHRAE Database II; EnergyPlus; Multi-Objective Optimization (NSGA-II); XGBoost Surrogates; SHAP Explainability; Indian Climate Zones; Decision-Support System.

---

## 14. VERIFICATION APPENDIX

| Quoted Value / Metric | Exact Meaning | Verified Source File / Evidence ID |
|---|---|---|
| `109,033` / `809` / `58,512` / `2,170` | Raw DB II rows / buildings / clean complete cases / clean India rows | `backend/reports/evidence/phase2_cleaning_log.txt` |
| `0.4785` vs `0.4939` (`-0.0154`) | ML Champion `A3` vs Adaptive 90% Holdout A/B Macro-F1 (`S1 FAIL`) | `backend/data/processed/model_results.json`, `baseline_results.json`, `frontend/src/data/models_leaderboard.json`, `[E-012]` |
| `0.4820` / `0.4775` / `0.4681` | IMAC MM 90% / IMAC NV 90% / Fanger PMV Holdout A/B Macro-F1 | `backend/reports/final_results.md:43-45`, `[E-011]` |
| `9,988 / 10,000` (`99.88%`) | Phase 3 EnergyPlus batch runs completed in `3,999.4 s` | `backend/reports/phase3_sim.md:26`, `README.md:118` |
| `43.71M` (`43,712,400`) vs `43.69M` | Free-running hourly samples (`4,990` FR designs) vs paired (`4,988`) | `frontend/src/data/applicability.json` vs `README.md:119` |
| `23 / 25` (`0.9406`, `0.9225`, `0.987`) | Passing surrogates ($R^2 \ge 0.95$), Mumbai `O1_ml`, Shimla `warm_ml`, mean $O_2$ | `backend/data/processed/surrogate_metrics_comparison.csv`, `frontend/src/data/surrogate_metrics.json`, `[E-019]` |
| `36 / 50` (`7, 7, 6, 8, 8` / `10`) | Verified Pareto shelters beating R1 & R2 on all 3 objectives (`S3 PASS`) | `backend/data/processed/s3_evaluation_results.csv`, `frontend/src/data/s3_evaluation.json`, `[E-020]` |
| `28 Low` / `2 Medium` (`0.945`, `0.943`, `0.868`, `0.195`, `0.109`) | 30-city D-017 confidence tiers & Phase 4b Spearman $r_s$ | `frontend/src/data/cities.json`, `README.md:44-50`, `backend/reports/audit_fix_plan.md:171-175` |
| `ta 0.301`, `t_outdoor 0.214`, `tr 0.201` | Top 3 DB II Champion SHAP overall importance | `backend/data/processed/shap_champion_db2.csv`, `frontend/src/data/shap_summary.json` |
| `WWR 31.3%`, `Wall 19.2%`, `Roof 14.1%` | Normalized mean `abs(SHAP)` across 25 surrogates | `frontend/src/data/shap_summary.json` via `frontend/src/lib/stats.ts` |
| `P_Jodhpur_052` (`40.74%`, `35.92%`, `33.49`) | Verified Jodhpur Knee Point vs R2 (`76.43%`, `49.89%`, `281.88`) | `frontend/src/data/pareto_Jodhpur.json`, `reference_results.json` |
| `108 / 135` (`27` apartment fail) | Phase 11 E2E packages beating R2 (`0/135` non-null cost) | `backend/tests/test_e2e_product.py`, `final_results_v2.md:65-66` |
| `161` manifest files; `4.1M` max file | SHA-256 checksummed exports verified by `ArtifactStore` | `backend/data/export/manifest.json`, `backend/reports/evidence/git_repo_init.txt` |
| `74/74` frontend tests; `0` Axe errors | Unit tests (`npm test`), Next.js `16.5.0` build (`12/12`), WCAG 2.1 AA | `backend/reports/evidence/frontend_rename_qa.txt`, `frontend_rename_a11y.txt` |
| `48 passed, 2 failed, 1 skipped` | Backend `pytest` run in `backend/` (`test_ground_temperature` missing raw EPW) | Direct session run (`pytest tests/ -W ignore -q -rs`) |

**Unverified / Reconciled Items Flagged Honestly:**
1. **`DATA_AND_MODELS.md:13` claims `6,700` India field survey observations**, which could not be matched to `phase2_cleaning_log.txt` (`18,714` raw / `18,639` TSV / `2,170` complete-case) or `city_comfort_norms.json` (`13,887` rows across 4 non-Shimla India cohorts + `460` Shimla = `14,347`). Mark `6,700` as unreconciled and do not cite it in slides.
2. **Minor decimals differ between `final_results.md:45-52` and `DATA_AND_MODELS.md:41-51`** (e.g., `XGBoost_CC` GKF `0.4665` vs `0.4649`, Holdout `0.4685` vs `0.4517`) because `DATA_AND_MODELS.md` matches `model_results.json` / `models_leaderboard.json` after re-run (`D-012` / `E-015`). Always cite **`models_leaderboard.json` (`DATA_AND_MODELS.md`)** on slides.
3. **v2 FastAPI live PDF generation (`POST /api/v1/export/pdf`)** was not re-executed during the final branding session (`backend/tests/test_api_v1.py` verifies `%PDF-` in English via `TestClient`).

---

## APPENDIX A. 5-MINUTE LIVE DEMO SCRIPT

1. **0:00–0:45 — Home (`http://localhost:3000/`):** Point to hero CTA, honest note (`28 Low / 2 Medium`), KPI cards (`30` cities, `10,000` simulations [`9,988` completed], `36 / 50` verified winners), and collapsible criteria scorecard (`S1 FAIL` -> `S3 PASS`).
2. **0:45–1:30 — Climate Explorer (`/cities`):** Click **Jodhpur** on the Survey of India map (`Low confidence`, `r_s = 0.109`, `68% -> 50%`, `-15%` energy vs R3) and click **Shimla** to show `"Data not available"` (no local survey votes, `D-011`).
3. **1:30–2:40 — Comfort Survey (`/recommender`):** Answer a rapid 15-question flow for **Jodhpur** (`Too hot`, `12 h/day`, `None (Free-running)`, `Balanced`) -> show matched Knee Point **`P_Jodhpur_052`** (`40.74%` vs `76.43%` R2 ML discomfort, `0 kWh/m²/yr`, 12-month weather-file outdoor chart, and `"Cost data not included yet"`). Click **"View in 3D Model"**.
4. **2:40–3:50 — Design Studio (`/evaluate`):** Rotate the Three.js 3D house (`OrbitControls`), adjust `Roof solar absorptance` (cool-roof white finish) and `Roof insulation`, show `60 ms` live objective updates and `"Compare with nearest Pareto design"`.
5. **3:50–4:30 — Trade-offs & Drivers (`/pareto`, `/explain`):** Toggle **`EnergyPlus verified only (10)`** on `/pareto` to contrast star markers (`verified`) vs circles (`estimated`) against R1/R2; show `WWR 31.3%`, `Wall 19.2%`, `Roof 14.1%` on `/explain`.
6. **4:30–5:00 — Scientific Integrity (`/models`, `/about`):** Show the S1 `-0.0154` disclosure banner and `2` failing surrogates on `/models`, plus Limitations #1 on `/about`.
7. **Backend-Down Fallback:** If FastAPI (`127.0.0.1:8000`) stops, Next.js serves every page from bundled `frontend/src/data/*.json` automatically, and **"Download PDF"** falls back to `window.print()` cleanly.

---

## APPENDIX B. PLAIN-LANGUAGE GLOSSARY

| Term | Plain One-Line Meaning |
|---|---|
| **Adaptive 90%** | Comfort rule where preferred indoor temperature shifts gently with past 7-day outdoor weather (`ASHRAE 55`). |
| **ASHRAE DB II** | Global open field-survey dataset (`109,033` rows) recording indoor conditions and human thermal sensation votes. |
| **CPWD DSR** | Official Indian Central Public Works Department Delhi Schedule of Rates (currently unpopulated/`null` here). |
| **Dual Judges (`O1_ml`, `O1_adapt`)** | Scoring every design with BOTH the ML comfort classifier and physical Adaptive 90% because neither wins everywhere. |
| **EnergyPlus** | Free DOE/NREL physics simulator computing hour-by-hour indoor heat flow and HVAC energy (`v26.2.0`). |
| **EPW (TMYx)** | Typical Meteorological Year hourly weather file (`8,760` hours/yr) representing local sun, air temperature, wind, and humidity. |
| **GroupKFold / LOGO** | Cross-validation keeping whole buildings or whole Köppen climate groups unseen during testing to stop data leakage. |
| **Macro-F1** | Classification accuracy average giving equal weight to `Cool`, `Neutral`, and `Warm` votes (`0` to `1`). |
| **Mean Radiant Temp (`Tr`)** | Area-weighted temperature of surrounding walls, roof, and floor radiating heat onto a person. |
| **NSGA-II** | Multi-objective evolutionary algorithm balancing comfort (`O1`) against energy (`O2`) on a Pareto trade-off frontier. |
| **PMV** | Fanger's steady-state indoor physics model (`ISO 7730`) predicting average thermal vote from 6 variables. |
| **R1 / R2 / R3** | Reference baselines: `R1` lightweight uninsulated, `R2` brick uninsulated, `R3` ENS 2024 / ECBC 2017 code-compliant. |
| **SHAP (`TreeExplainer`)** | Mathematical method attributing how much each feature pushed a model prediction up or down. |
| **Spearman $r_s$ / $\rho$** | Rank correlation (`-1` to `+1`) checking whether two judges or future climates rank designs in the same order. |
| **Surrogate Model** | Fast `XGBoost` regressor approximating slow EnergyPlus outputs (`R² >= 0.95` target). |

---

## APPENDIX C. REPRODUCIBILITY CHECKLIST (`seed = 42`)

1. **Prerequisites:** Python `>=3.11` (pinned target `3.13.7` in `backend/requirements.txt`), Node.js `>=18.18`, plus EnergyPlus `26.2.0` + raw datasets (`backend/data/raw/` ASHRAE DB II, EPW files, ICE xlsx — listed in `README.md §5`) only if re-running raw simulations.
2. **One-Command App Launch (macOS / Linux & Windows):**
   ```zsh
   ./scripts/run_product.sh --allow-unfilled-costs
   ```
   *(Windows: `.\scripts\run_product.ps1 -AllowUnfilledCosts`)*
3. **Frontend Verification (`frontend/`):**
   ```zsh
   npm --prefix frontend test
   npm --prefix frontend run lint
   npm --prefix frontend run build
   ```
   *(Observed: `74/74` passed, `0` lint errors, `12/12` static routes built cleanly.)*
4. **Backend Verification (`backend/`):**
   ```zsh
   pytest tests/ -v
   ```
   *(Observed: `48` passed, `2` failed in `test_ground_temperature.py` due to unbundled raw Jodhpur EPW, `1` skipped in `test_splits.py` due to unbundled raw DB II parquets.)*
5. **Full Research Pipeline (`backend/` — requires raw data & EnergyPlus 26.2.0):**
   `python src/run_all.py --smoke` (`140.3 s` smoke check) or stage-by-stage `clean` -> `splits` -> `baselines` -> `train` -> `simulate` -> `couple` -> `surrogates` -> `optimize` -> `verify` -> `explain`.

