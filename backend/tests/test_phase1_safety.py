"""
tests/test_phase1_safety.py

Unit tests for Phase 1 backend verification and safety tasks 1-7:
1. EnergyPlus installation availability check.
2. Calculation consistency fixes (batch alpha=0.8 + running mean + valid bounds,
   cpwd_cost 20m2 D-030 geometry, rules.py Cold-Dry & numeric R=1/U).
3. ML comfort champion model sample prediction & GKF/holdout score integrity.
4. Surrogate 20-sample validation from pareto_verification_results.csv.
5. NSGA-II optimization returning non-dominated Pareto front (seed=42).
6. Baseline vs optimized comparison function (energy, comfort, D-025 null-gated cost).
7. Simulation wrapper error handling (missing files, bad inputs, timeout, missing binary).
"""

import json
import os
import subprocess
from unittest.mock import patch

import joblib
import numpy as np
import pandas as pd
import pytest
from pymoo.algorithms.moo.nsga2 import NSGA2
from pymoo.core.problem import ElementwiseProblem
from pymoo.optimize import minimize as pymoo_minimize
from sklearn.metrics import mean_absolute_error

import rules
from src.data.cpwd_cost import DEFAULT_DIMENSIONS
from src.optimize.compare import compare_baseline_vs_optimized
from src.optimize.coupling import (
    compute_running_mean_outdoor_temperature_db2,
    compute_valid_adaptive_hours_from_epw,
)
from src.sim.batch import compute_adaptive_metrics
from src.sim.runner import (
    check_energyplus_available,
    run_batch_simulations,
    run_single_simulation,
)


def test_task1_energyplus_availability_check_returns_structured_status():
    res_missing = check_energyplus_available(eplus_exe="/nonexistent/path/energyplus")
    assert res_missing["available"] is False
    assert res_missing["executable"] is None
    assert "not found" in res_missing["error"].lower()
    assert "/Applications/EnergyPlus-*" in res_missing["error"]

    with (
        patch("src.sim.runner.shutil.which", return_value=None),
        patch("src.sim.runner.glob.glob", return_value=["/Applications/EnergyPlus-26-2-0/energyplus"]),
        patch("src.sim.runner.os.path.isfile", side_effect=lambda p: p == "/Applications/EnergyPlus-26-2-0/energyplus"),
        patch("src.sim.runner.os.access", return_value=True),
    ):
        res_mac = check_energyplus_available()
        assert res_mac["available"] is True
        assert res_mac["executable"] == "/Applications/EnergyPlus-26-2-0/energyplus"

    res_host = check_energyplus_available()
    assert isinstance(res_host["available"], bool)
    assert "error" in res_host


def test_task2_calculation_consistency_fixes():
    # 1) batch.compute_adaptive_metrics should use alpha=0.8 cyclic Trm and [10.0, 33.5] bounds
    t_out = np.full(8760, 25.0)
    t_in = np.full(8760, 26.0)
    res_valid = compute_adaptive_metrics(pd.DataFrame({"t_out": t_out, "ta": t_in, "tr": t_in}))
    assert res_valid["adapt90_discomfort_pct"] == 0.0

    # Above ASHRAE 55 33.5C upper limit -> no valid adaptive hours -> NaN
    t_out_hot = np.full(8760, 36.0)
    t_in_hot = np.full(8760, 36.0)
    res_invalid = compute_adaptive_metrics(pd.DataFrame({"t_out": t_out_hot, "ta": t_in_hot, "tr": t_in_hot}))
    assert np.isnan(res_invalid["adapt90_discomfort_pct"])

    # 2) cpwd_cost DEFAULT_DIMENSIONS matches D-030 (5x4x3 m)
    assert DEFAULT_DIMENSIONS["floor_area_m2"] == 20.0
    assert DEFAULT_DIMENSIONS["roof_area_m2"] == 20.0
    assert DEFAULT_DIMENSIONS["wall_facade_area_m2"] == 54.0

    # 3) rules.py Cold-Dry classification and R = 1/U numeric fields
    cold_dry = rules.recommend("Cold-Dry", "Winter", 31.1, "Heating")
    assert cold_dry["category"] == "Cold"
    wall_mat = cold_dry["North"]["wall"]
    assert wall_mat["u_value_w_m2k"] == pytest.approx(0.24)
    assert wall_mat["r_value_m2k_w"] == pytest.approx(round(1.0 / 0.24, 2))


def test_task3_ml_champion_model_prediction_and_metrics():
    with open("data/processed/model_results.json", "r", encoding="utf-8") as f:
        model_res = json.load(f)

    champ_name = model_res["best_ml_model"]
    assert champ_name in model_res["all_eval_results"]
    champ_eval = model_res["all_eval_results"][champ_name]
    assert len(champ_eval["gkf"]) == 5
    assert 0.0 < champ_eval["holdouts"]["A"]["macro_f1"] < 1.0
    assert 0.0 < champ_eval["holdouts"]["B"]["macro_f1"] < 1.0

    bundle = joblib.load("models/champion_comfort_model.joblib")
    features = bundle["features"]
    sample = pd.DataFrame(
        [{"ta": 32.0, "tr": 33.5, "rh": 45.0, "vel": 0.15, "clo": 0.5, "met": 1.1, "t_outdoor": 30.0}]
    )[features]
    pred = int(bundle["model"].predict(sample)[0])
    assert pred in bundle["inv_target_map"]
    probs = bundle["calibrated_model"].predict_proba(sample)[0]
    assert probs.shape == (3,)
    assert np.isclose(probs.sum(), 1.0, atol=1e-4)


def test_task4_surrogate_validation_on_20_samples():
    df = pd.read_csv("data/processed/pareto_verification_results.csv")
    sampled = pd.concat([g.sample(n=4, random_state=42) for _, g in df.groupby("city", sort=True)], ignore_index=True)
    assert len(sampled) == 20

    mae_ml = mean_absolute_error(sampled["actual_O1_ml"], sampled["pred_O1_ml"])
    mae_o2 = mean_absolute_error(sampled["actual_O2"], sampled["pred_O2"])
    assert 0.0 <= mae_ml < 10.0
    assert 0.0 <= mae_o2 < 20.0


def test_task5_nsga2_returns_non_dominated_pareto_front():
    class _ToyBiObj(ElementwiseProblem):
        def __init__(self):
            super().__init__(n_var=4, n_obj=2, xl=np.zeros(4), xu=np.ones(4))

        def _evaluate(self, x, out, *args, **kwargs):
            f1 = float(np.sum(x ** 2))
            f2 = float(np.sum((1.0 - x) ** 2))
            out["F"] = [f1, f2]

    res = pymoo_minimize(_ToyBiObj(), NSGA2(pop_size=30), ("n_gen", 15), seed=42, verbose=False)
    assert len(res.F) >= 5
    assert res.X.shape[1] == 4
    # Verify non-dominance in returned Pareto front
    for i, a in enumerate(res.F):
        for j, b in enumerate(res.F):
            if i != j:
                assert not (np.all(b <= a) and np.any(b < a))


def test_task6_compare_baseline_vs_optimized_returns_energy_comfort_cost():
    comp = compare_baseline_vs_optimized("Jodhpur", baseline_name="R2_Conventional")
    assert comp["city"] == "Jodhpur"
    assert comp["comfort_guard"]["passed"] is True
    assert comp["comfort_guard"]["improves_ml_comfort"] is True
    assert comp["comfort_guard"]["improves_adapt_comfort"] is True
    assert comp["comfort_guard"]["improves_energy"] is True
    assert comp["baseline"]["energy_kwh_m2_yr"] > comp["optimized"]["energy_kwh_m2_yr"]
    assert comp["deltas"]["energy_savings_kwh_m2_yr"] > 0.0
    assert comp["deltas"]["comfort_improvement_pct_pts_ml"] > 0.0
    assert comp["deltas"]["comfort_improvement_pct_pts_adapt"] > 0.0
    # D-025 strict null-gating preserved when dsr_rates.json has null rates
    assert comp["baseline"]["cost"]["status"] == "UNAVAILABLE"
    assert comp["optimized"]["cost"]["status"] == "UNAVAILABLE"
    assert comp["deltas"]["cost_delta_inr_mid"] is None

    # Design that worsens adaptive comfort (P_Jodhpur_002) is rejected when enforced, or flagged when not
    with pytest.raises(ValueError, match="rejected by comfort guard"):
        compare_baseline_vs_optimized("Jodhpur", baseline_name="R2_Conventional", pareto_id="P_Jodhpur_002")

    flagged = compare_baseline_vs_optimized(
        "Jodhpur", baseline_name="R2_Conventional", pareto_id="P_Jodhpur_002", enforce_comfort_guard=False
    )
    assert flagged["comfort_guard"]["passed"] is False
    assert flagged["comfort_guard"]["improves_adapt_comfort"] is False
    assert len(flagged["comfort_guard"]["flags"]) >= 1


def test_task7_simulation_and_coupling_error_handling(tmp_path):
    # Bad timeout input
    res_bad = run_single_simulation("a.idf", "b.epw", str(tmp_path), timeout_sec=0)
    assert res_bad["status"] == "BAD_INPUT"

    # Missing IDF/EPW files
    res_missing = run_single_simulation(
        str(tmp_path / "missing.idf"),
        str(tmp_path / "missing.epw"),
        str(tmp_path),
    )
    assert res_missing["status"] == "MISSING_FILE"

    # Missing EnergyPlus binary
    idf = tmp_path / "m.idf"
    epw = tmp_path / "w.epw"
    idf.write_text("Version,26.2;", encoding="utf-8")
    epw.write_text("LOCATION,Test;", encoding="utf-8")
    res_no_ep = run_single_simulation(str(idf), str(epw), str(tmp_path), eplus_exe="/nonexistent/energyplus")
    assert res_no_ep["status"] == "ENERGYPLUS_NOT_INSTALLED"

    # Simulated subprocess TimeoutExpired
    with patch("src.sim.runner.subprocess.run", side_effect=subprocess.TimeoutExpired(cmd="ep", timeout=2)):
        res_to = run_single_simulation(str(idf), str(epw), str(tmp_path), timeout_sec=2, eplus_exe="/bin/echo")
    assert res_to["status"] == "TIMEOUT"

    # Batch validation on malformed task entry
    batch_res = run_batch_simulations([{"design_id": "bad_only"}])
    assert batch_res[0]["status"] == "BAD_INPUT"

    # Missing EPW raises FileNotFoundError cleanly in coupling helper
    with pytest.raises(FileNotFoundError):
        compute_valid_adaptive_hours_from_epw(str(tmp_path / "missing.epw"))


def test_task8_api_comfort_model_experimental_note():
    from fastapi.testclient import TestClient
    from api.main import app as v1_app
    from src.api.main import app as v2_app

    note = "experimental, macro-F1 about 0.47"
    with TestClient(v1_app) as c1:
        r_lab = c1.get("/api/v1/model-lab")
        assert r_lab.status_code == 200
        d_lab = r_lab.json()
        assert d_lab["scorecard_s1_s4"]["S1"]["comfort_model_note"] == note
        assert any(note in msg for msg in d_lab["limitations"])

        r_prof = c1.post(
            "/api/v1/profile/evaluate",
            json={
                "building_type": "house",
                "city": "Jodhpur",
                "scenario": "current",
                "answers": {
                    "feel_summer": 2,
                    "sensitivity": "heat_sensitive",
                    "priorities": {"weight_comfort": 60, "weight_energy": 25, "weight_cost": 15},
                },
            },
        )
        assert r_prof.status_code == 200
        d_prof = r_prof.json()
        assert d_prof["typical_local_building"]["dual_judge"]["ml_comfort_model_note"] == note
        assert d_prof["packages"]["balanced"]["dual_judge"]["ml_comfort_model_note"] == note
        assert any(note in msg for msg in d_prof["limitations"])

    c2 = TestClient(v2_app)
    r_v2 = c2.post("/api/evaluate-packages", json={"city": "Jodhpur", "building_type": "house", "priority": "balanced"})
    assert r_v2.status_code == 200
    assert r_v2.json()["comfort_model_note"] == note
