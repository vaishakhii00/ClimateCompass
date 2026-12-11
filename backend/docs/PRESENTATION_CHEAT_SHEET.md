# ClimateCompass — 1-Page Presentation Cheat Sheet

**Product:** **ClimateCompass** *(formerly ClimateAdapt-Comfort)*  
**Tagline:** *"Navigate your design choices, city by city"*

---

## 30-Second Pitch
> **ClimateCompass** is a free, offline decision-support tool that helps Indian homeowners and architects design cooler, more comfortable, lower-energy homes before construction. We trained thermal-comfort models on `109,033` global field survey records (ASHRAE DB II), ran `9,988` EnergyPlus simulations across Indian climates, used XGBoost + NSGA-II optimization to find winning passive designs, and re-verified `50` designs directly in EnergyPlus (`36/50` beat reference homes on comfort and energy). Crucially, we report failures honestly: our ML comfort model did not beat simple physical Adaptive rules on unseen climates (`0.4785` vs `0.4939`), `28/30` cities carry a `Low` confidence flag, and construction costs stay `"not included yet"` until verified rates are loaded.

## 2-Minute Pitch
1. **The Problem:** Homes across India face intense summer heat and winter cold, yet generic thumb rules ignore local climate trade-offs between comfort hours and HVAC energy.
2. **Our Pipeline:** We cleaned ASHRAE DB II (`58,512` complete cases, preserving radiant temperature `tr` instead of faking `tr = ta`), tested ML models against PMV, Adaptive 80%/90%, and Indian IMAC under strict building-disjoint (`GroupKFold`) and climate-disjoint (`LOGO`) splits.
3. **Key Scientific Honesty Finding (`S1 FAIL`):** Physical **Adaptive 90%** (`0.4939`) beat our best ML model (`0.4785`, margin `-0.0154`) on unseen climates, so we kept **both** as dual comfort judges.
4. **Simulation & Optimization (`S2 PARTIAL`, `S3 PASS`):** We ran `9,988` EnergyPlus 26.2.0 simulations (free-running comfort + ideal-loads energy), fitted `25` XGBoost surrogates (`23/25` reached $R^2 \ge 0.95$; mean $O_2$ $R^2 = 0.987$), ran NSGA-II (`500` Pareto designs), and directly re-simulated `50` in EnergyPlus — **`36/50` (`72%`)** beat both lightweight and brick reference shelters simultaneously across Jodhpur, Mumbai, New Delhi, Bengaluru, and Shimla, later expanding to `30` cities vs code baseline `R3`.
5. **Product & Ethics (`S4`):** Delivered as a `FastAPI` + `Next.js 16` app (`161` SHA-256 manifest files, `74/74` UI tests, `0` Axe errors) with SHAP drivers, 3D live preview, `D-017` confidence tags, and strictly null-gated costs (`D-025`).

## 5-Minute Structured Walkthrough
- **0:00–0:45 (Problem & Question):** Single-zone passive shelter & typologies across 5 core zones + 30 cities; exact research question (`PROJECT_SPEC.md`).
- **0:45–1:45 (Data & `S1 FAIL`):** `109,033 -> 58,512` DB II cleaning; India `tr` attrition (`18,714 -> 2,170`); why Adaptive 90% (`0.4939`) beat ML Champion (`0.4785`) and why keeping dual judges prevents hidden error.
- **1:45–3:00 (Simulation, Surrogates & Verification):** `9,988/10,000` EnergyPlus runs -> `23/25` passing surrogates -> `36/50` verified Pareto winners (Jodhpur `P_Jodhpur_052`: `40.74%` vs `76.43%` ML discomfort, `33.49` vs `281.88 kWh/m²/yr` energy vs R2) + SHAP (`WWR 31.3%`, `Wall 19.2%`, `Roof 14.1%`).
- **3:00–4:15 (Live App Demo):** Home `/` (`30` cities, `10,000` tests, `36/50`) -> Climate Explorer (`/cities`) -> Survey (`/recommender`, Jodhpur worked example) -> 3D Design Studio (`/evaluate`) -> Pareto (`/pareto`) & Model Lab (`/models`).
- **4:15–5:00 (Honesty, Limits & Future Scope):** `28/30` Low confidence (`0` Shimla DB II votes `D-011`, `3.55x–4.08x` warm divergence in Delhi/Jodhpur), unpopulated CPWD DSR rates (`D-025`), no field measurements yet -> Future: field IoT validation + Hindi PDF Noto wiring + live DSR rates.

---

## Top 5 Numbers to Memorize
| Metric | Value | Source |
|---|---|---|
| Clean Survey / Simulated Runs | `58,512` complete DB II rows / `9,988 / 10,000` EnergyPlus runs | `phase2_cleaning_log.txt`, `phase3_sim.md` |
| S1 Comfort Benchmark (`FAIL`) | Adaptive 90% **`0.4939`** vs ML Champion **`0.4785`** (`-0.0154`) | `models_leaderboard.json`, `[E-012]` |
| S2 Surrogate Accuracy (`PARTIAL`) | **`23 / 25`** models $R^2 \ge 0.95$; mean $O_2$ $R^2 = \mathbf{0.987}$ | `surrogate_metrics.json`, `[E-019]` |
| S3 Direct Verification (`PASS`) | **`36 / 50` (`72%`)** beat R1 & R2 on all 3 objectives across all 5 cities | `s3_evaluation.json`, `[E-020]` |
| Confidence Tiers (`D-017`) | **`28` Low / `2` Medium** (`Mumbai r_s=0.945`, `Bengaluru r_s=0.943`) | `cities.json`, `README.md` |

## 5-Minute Live Demo Fallback Plan
- **Primary Live Path (Both Servers Running):** `/` (KPIs & map) -> `/cities` (click Jodhpur + Shimla `Data not available`) -> `/recommender` (quick 15Q -> `P_Jodhpur_052` + `"Cost data not included yet"`) -> `/evaluate` (3D roof color + wall insulation sliders) -> `/pareto` (`EnergyPlus verified only`) -> `/models` (S1 `0.0154` disclosure).
- **If FastAPI (`127.0.0.1:8000`) is Down:** Next.js `frontend/` falls back automatically to bundled `frontend/src/data/*.json` for every page; for PDF export, `window.print()` acts as browser print fallback (disclose FastAPI offline).
