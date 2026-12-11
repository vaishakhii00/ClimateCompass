"""
tools/verify_phase1_checks.py

Reproducible verification runner (seed=42) for Phase 1 backend tasks 1-7:
1. EnergyPlus availability check (never fakes EnergyPlus runs).
2. Calculation inconsistency checks (batch alpha=0.8 / cyclic Trm / [10, 33.5]C,
   cpwd_cost 20m2 canonical geometry, rules.py Cold-Dry + numeric R=1/U).
3. ML comfort champion model GKF/holdout metrics + sample prediction.
4. Surrogate validation on 20 stratified samples (seed=42) from pareto_verification_results.csv.
5. NSGA-II (pymoo, seed=42) Pareto front optimization verification on 8-variable shelter problem.
6. Baseline vs optimized comparison returning energy, comfort, and null-gated cost (D-025).
7. Simulation wrapper error handling (missing files, bad inputs, timeout, missing binary).
"""

import json
import os
import subprocess
import sys
import tempfile
from unittest.mock import patch

import joblib
import numpy as np
import pandas as pd
from pymoo.algorithms.moo.nsga2 import NSGA2
from pymoo.core.problem import ElementwiseProblem
from pymoo.optimize import minimize as pymoo_minimize
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

BACKEND_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_ROOT not in sys.path:
    sys.path.insert(0, BACKEND_ROOT)

import rules  # noqa: E402
from src.data.cpwd_cost import DEFAULT_DIMENSIONS  # noqa: E402
from src.optimize.compare import compare_baseline_vs_optimized  # noqa: E402
from src.optimize.coupling import compute_running_mean_outdoor_temperature_db2  # noqa: E402
from src.sim.batch import compute_adaptive_metrics  # noqa: E402
from src.sim.runner import check_energyplus_available, run_single_simulation  # noqa: E402


class _ShelterAnalyticalTestProblem(ElementwiseProblem):
    """Fast 8-variable bi-objective analytical test problem matching D-007 bounds."""

    def __init__(self) -> None:
        super().__init__(
            n_var=8,
            n_obj=2,
            xl=np.array([0.0, 0.0, 0.30, 0.05, 0.0, 0.3, 1.0, 0.0]),
            xu=np.array([0.15, 0.15, 0.90, 0.40, 359.0, 1.0, 15.0, 2.999]),
        )

    def _evaluate(self, x, out, *args, **kwargs):
        roof_ins, wall_ins, absorptance, wwr, _ori, shading, ach, _mass = x
        # Trade-off: lower cooling discomfort vs lower envelope energy load
        discomfort = 45.0 * absorptance + 30.0 * wwr - 12.0 * shading - 1.1 * ach + 18.0
        energy = 190.0 - 220.0 * (roof_ins + wall_ins) + 70.0 * wwr + 4.5 * ach + 35.0 * absorptance
        out["F"] = [float(discomfort), float(energy)]


def main() -> int:
    os.chdir(BACKEND_ROOT)
    print("=== PHASE 1 BACKEND VERIFICATION (SEED=42) ===")

    # 1. EnergyPlus availability check
    ep_status = check_energyplus_available()
    print("\n[1] ENERGYPLUS_AVAILABILITY")
    print(json.dumps(ep_status, indent=2))

    # 2. Calculation inconsistency fixes
    t_out_8760 = 25.0 + 8.0 * np.sin(2.0 * np.pi * np.arange(8760) / 8760.0)
    t_in_8760 = t_out_8760 + 2.0
    hdf = pd.DataFrame({"t_out": t_out_8760, "ta": t_in_8760, "tr": t_in_8760})
    m_batch = compute_adaptive_metrics(hdf)
    daily_tout = t_out_8760.reshape(365, 24).mean(axis=1)
    trm_coupling = compute_running_mean_outdoor_temperature_db2(daily_tout, alpha=0.8)
    cold_dry_rec = rules.recommend("Cold-Dry", "Winter", 31.1, "Heating")
    sample_mat = cold_dry_rec["North"]["wall"]

    print("\n[2] CALCULATION_CONSISTENCY_FIXES")
    print(f"batch_alpha_default_test_8760_adapt90_discomfort_pct={m_batch['adapt90_discomfort_pct']:.4f}, trm_days={len(trm_coupling)}")
    print(f"cpwd_cost_DEFAULT_DIMENSIONS={DEFAULT_DIMENSIONS}")
    print(
        f"rules_cold_dry_category={cold_dry_rec['category']}, "
        f"u_value_w_m2k={sample_mat['u_value_w_m2k']}, "
        f"r_value_m2k_w={sample_mat['r_value_m2k_w']}"
    )

    # 3. ML comfort prediction & train/test error
    with open("data/processed/model_results.json", "r", encoding="utf-8") as f:
        model_res = json.load(f)
    champ_name = model_res["best_ml_model"]
    champ_eval = model_res["all_eval_results"][champ_name]
    bundle = joblib.load("models/champion_comfort_model.joblib")
    features = bundle["features"]
    sample_df = pd.DataFrame(
        [
            {
                "ta": 32.0,
                "tr": 33.5,
                "rh": 45.0,
                "vel": 0.15,
                "clo": 0.5,
                "met": 1.1,
                "t_outdoor": 30.0,
            }
        ]
    )[features]
    pred_class = int(bundle["model"].predict(sample_df)[0])
    pred_label = bundle["inv_target_map"][pred_class]
    pred_probs = bundle["calibrated_model"].predict_proba(sample_df)[0].tolist()

    print("\n[3] ML_COMFORT_VERIFICATION")
    print(f"champion_model={champ_name} (bundle model_name={bundle['model_name']})")
    print(f"gkf_cv_macro_f1_mean={np.mean(champ_eval['gkf']):.4f}, folds={[round(v, 4) for v in champ_eval['gkf']]}")
    print(
        f"holdout_A_macro_f1={champ_eval['holdouts']['A']['macro_f1']:.4f}, "
        f"holdout_B_macro_f1={champ_eval['holdouts']['B']['macro_f1']:.4f}, "
        f"d012_mean_ab={model_res['best_ml_score']:.4f}, s1_pass={model_res['s1_pass']}"
    )
    print(f"sample_prediction_class={pred_class} ({pred_label}), probs={[round(p, 4) for p in pred_probs]}")

    # 4. Surrogate validation on 20 samples from pareto_verification_results.csv
    ver_df = pd.read_csv("data/processed/pareto_verification_results.csv")
    sample20 = (
        ver_df.groupby("city", group_keys=False)
        .apply(lambda g: g.sample(n=4, random_state=42), include_groups=False)
        .reset_index(drop=True)
    )
    if "city" not in sample20.columns:
        # fallback preserve city if pandas dropped grouping key
        sampled_parts = [g.sample(n=4, random_state=42) for _, g in ver_df.groupby("city", sort=True)]
        sample20 = pd.concat(sampled_parts, ignore_index=True)

    print(f"\n[4] SURROGATE_VALIDATION_20_SAMPLES (n={len(sample20)}, seed=42, source=pareto_verification_results.csv)")
    for metric, pred_col, act_col in [
        ("O1_ml", "pred_O1_ml", "actual_O1_ml"),
        ("O1_adapt", "pred_O1_adapt", "actual_O1_adapt"),
        ("O2", "pred_O2", "actual_O2"),
    ]:
        y_true = sample20[act_col].values
        y_pred = sample20[pred_col].values
        mae = mean_absolute_error(y_true, y_pred)
        rmse = float(np.sqrt(mean_squared_error(y_true, y_pred)))
        r2 = r2_score(y_true, y_pred)
        print(f"{metric}: MAE={mae:.4f}, RMSE={rmse:.4f}, R2={r2:.4f}")

    # 5. NSGA-II Pareto front verification
    res = pymoo_minimize(
        _ShelterAnalyticalTestProblem(),
        NSGA2(pop_size=40),
        ("n_gen", 20),
        seed=42,
        verbose=False,
    )
    print("\n[5] NSGA2_OPTIMIZATION_CHECK (seed=42, n_var=8, n_obj=2)")
    print(f"pareto_front_count={len(res.F)}, first_F={np.round(res.F[0], 4).tolist()}, last_F={np.round(res.F[-1], 4).tolist()}")

    # 6. Baseline vs optimized comparison
    comp = compare_baseline_vs_optimized("Jodhpur", baseline_name="R2_Conventional")
    flagged_low_o2 = compare_baseline_vs_optimized(
        "Jodhpur", baseline_name="R2_Conventional", pareto_id="P_Jodhpur_002", enforce_comfort_guard=False
    )
    print("\n[6] BASELINE_VS_OPTIMIZED_COMPARISON (Jodhpur vs R2_Conventional)")
    print(
        json.dumps(
            {
                "city": comp["city"],
                "baseline_name": comp["baseline"]["name"],
                "baseline_energy_kwh_m2_yr": round(comp["baseline"]["energy_kwh_m2_yr"], 3),
                "baseline_comfort_ml_pct": round(comp["baseline"]["comfort_discomfort_pct_ml"], 3),
                "baseline_comfort_adapt_pct": round(comp["baseline"]["comfort_discomfort_pct_adapt"], 3),
                "baseline_cost_status": comp["baseline"]["cost"]["status"],
                "optimized_id": comp["optimized"]["pareto_id"],
                "optimized_selection_role": comp["optimized"]["selection_role"],
                "optimized_is_verified": comp["optimized"]["is_verified"],
                "optimized_energy_kwh_m2_yr": round(comp["optimized"]["energy_kwh_m2_yr"], 3),
                "optimized_comfort_ml_pct": round(comp["optimized"]["comfort_discomfort_pct_ml"], 3),
                "optimized_comfort_adapt_pct": round(comp["optimized"]["comfort_discomfort_pct_adapt"], 3),
                "optimized_cost_status": comp["optimized"]["cost"]["status"],
                "comfort_guard": comp["comfort_guard"],
                "deltas": {
                    k: (round(v, 3) if isinstance(v, float) else v)
                    for k, v in comp["deltas"].items()
                },
                "lowest_energy_rejected_example": {
                    "pareto_id": flagged_low_o2["optimized"]["pareto_id"],
                    "comfort_guard": flagged_low_o2["comfort_guard"],
                },
            },
            indent=2,
        )
    )

    # 7. Runner error-handling checks
    print("\n[7] SIMULATION_ERROR_HANDLING")
    with tempfile.TemporaryDirectory() as tmpdir:
        r_bad_timeout = run_single_simulation("a.idf", "b.epw", tmpdir, timeout_sec=-5)
        r_missing_file = run_single_simulation(
            os.path.join(tmpdir, "missing.idf"),
            os.path.join(tmpdir, "missing.epw"),
            tmpdir,
        )
        dummy_idf = os.path.join(tmpdir, "ok.idf")
        dummy_epw = os.path.join(tmpdir, "ok.epw")
        with open(dummy_idf, "w", encoding="utf-8") as f:
            f.write("Version,26.2;")
        with open(dummy_epw, "w", encoding="utf-8") as f:
            f.write("LOCATION,Test;")
        r_missing_bin = run_single_simulation(dummy_idf, dummy_epw, tmpdir, eplus_exe="/nonexistent/energyplus")
        with patch("src.sim.runner.subprocess.run", side_effect=subprocess.TimeoutExpired(cmd="ep", timeout=1)):
            r_timeout = run_single_simulation(dummy_idf, dummy_epw, tmpdir, timeout_sec=1, eplus_exe=sys.executable)

        print(f"bad_timeout -> status={r_bad_timeout['status']}, msg={r_bad_timeout['error_msg']}")
        print(f"missing_file -> status={r_missing_file['status']}, msg={r_missing_file['error_msg']}")
        print(f"missing_bin -> status={r_missing_bin['status']}, msg={r_missing_bin['error_msg']}")
        print(f"timeout -> status={r_timeout['status']}, msg={r_timeout['error_msg']}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
