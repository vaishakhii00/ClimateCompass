"""
src/optimize/compare.py

Baseline vs optimized design comparison returning energy (O2), comfort
(O1_ml, O1_adapt), deltas, and null-gated cost status (D-025).
"""

import os
from typing import Any, Dict, Optional

import pandas as pd

from src.costs.bom import build_bom
from src.costs.estimate import estimate_cost_range, load_dsr_rates

DESIGN_FIELDS = [
    "roof_insulation_thickness",
    "wall_insulation_thickness",
    "wall_mass_class",
    "roof_solar_absorptance",
    "wwr",
    "orientation",
    "shading_depth",
    "ventilation_ach",
]


def _extract_design(row: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "roof_insulation_thickness": float(row["roof_insulation_thickness"]),
        "wall_insulation_thickness": float(row["wall_insulation_thickness"]),
        "wall_mass_class": str(row["wall_mass_class"]),
        "roof_solar_absorptance": float(row["roof_solar_absorptance"]),
        "wwr": float(row["wwr"]),
        "orientation": float(row["orientation"]),
        "shading_depth": float(row["shading_depth"]),
        "ventilation_ach": float(row["ventilation_ach"]),
    }


def _pick_metric(row: Dict[str, Any], actual_key: str, pred_key: str, fallback_key: Optional[str] = None) -> tuple[float, bool]:
    actual_val = row.get(actual_key)
    if actual_val is not None and not pd.isna(actual_val):
        return float(actual_val), True
    pred_val = row.get(pred_key)
    if pred_val is not None and not pd.isna(pred_val):
        return float(pred_val), False
    if fallback_key is not None and row.get(fallback_key) is not None and not pd.isna(row[fallback_key]):
        return float(row[fallback_key]), True
    raise KeyError(f"Missing metric keys: {actual_key}, {pred_key}")


def _evaluate_comfort_guard(
    base_o2: float,
    base_o1_ml: float,
    base_o1_adapt: float,
    opt_o2: float,
    opt_o1_ml: float,
    opt_o1_adapt: float,
) -> Dict[str, Any]:
    improves_ml = opt_o1_ml < base_o1_ml
    improves_adapt = opt_o1_adapt < base_o1_adapt
    improves_energy = opt_o2 < base_o2
    flags = []
    if not improves_ml:
        flags.append(f"ML discomfort ({opt_o1_ml:.2f}%) is not lower than baseline ({base_o1_ml:.2f}%).")
    if not improves_adapt:
        flags.append(f"Adaptive discomfort ({opt_o1_adapt:.2f}%) is not lower than baseline ({base_o1_adapt:.2f}%).")
    if not improves_energy:
        flags.append(f"Energy ({opt_o2:.2f} kWh/m2/yr) is not lower than baseline ({base_o2:.2f} kWh/m2/yr).")
    return {
        "passed": bool(improves_ml and improves_adapt),
        "improves_ml_comfort": bool(improves_ml),
        "improves_adapt_comfort": bool(improves_adapt),
        "improves_energy": bool(improves_energy),
        "flags": flags,
    }


def compare_designs(
    city: str,
    baseline_name: str,
    baseline_design: Dict[str, Any],
    baseline_metrics: Dict[str, float],
    optimized_id: str,
    optimized_design: Dict[str, Any],
    optimized_metrics: Dict[str, float],
    is_verified: bool = False,
    selection_role: Optional[str] = None,
    dsr_rates: Optional[Dict[str, Dict[str, Any]]] = None,
    building_type: str = "shelter_v1",
    enforce_comfort_guard: bool = True,
) -> Dict[str, Any]:
    """Compare a baseline design against an optimized design across energy, comfort, and cost."""
    rates = dsr_rates if dsr_rates is not None else load_dsr_rates()

    base_o2 = float(baseline_metrics["O2"])
    opt_o2 = float(optimized_metrics["O2"])
    base_o1_ml = float(baseline_metrics["O1_ml"])
    opt_o1_ml = float(optimized_metrics["O1_ml"])
    base_o1_adapt = float(baseline_metrics["O1_adapt"])
    opt_o1_adapt = float(optimized_metrics["O1_adapt"])

    comfort_guard = _evaluate_comfort_guard(
        base_o2=base_o2,
        base_o1_ml=base_o1_ml,
        base_o1_adapt=base_o1_adapt,
        opt_o2=opt_o2,
        opt_o1_ml=opt_o1_ml,
        opt_o1_adapt=opt_o1_adapt,
    )
    if enforce_comfort_guard and not comfort_guard["passed"]:
        raise ValueError(
            f"Design {optimized_id!r} in {city!r} rejected by comfort guard: "
            + " ".join(comfort_guard["flags"])
        )

    base_bom = build_bom(building_type=building_type, design_variables=baseline_design, city=city)
    opt_bom = build_bom(building_type=building_type, design_variables=optimized_design, city=city)
    base_cost = estimate_cost_range(base_bom, city=city, dsr_rates=rates)
    opt_cost = estimate_cost_range(opt_bom, city=city, dsr_rates=rates)

    energy_savings = base_o2 - opt_o2
    energy_savings_pct = (energy_savings / base_o2 * 100.0) if base_o2 != 0 else 0.0

    cost_delta_mid = None
    if (
        base_cost.get("status") == "AVAILABLE"
        and opt_cost.get("status") == "AVAILABLE"
        and base_cost.get("cost_inr_mid") is not None
        and opt_cost.get("cost_inr_mid") is not None
    ):
        cost_delta_mid = round(float(opt_cost["cost_inr_mid"]) - float(base_cost["cost_inr_mid"]), 2)

    return {
        "city": city,
        "building_type": building_type,
        "comfort_guard": comfort_guard,
        "baseline": {
            "name": baseline_name,
            "design": baseline_design,
            "energy_kwh_m2_yr": base_o2,
            "comfort_discomfort_pct_ml": base_o1_ml,
            "comfort_discomfort_pct_adapt": base_o1_adapt,
            "cost": base_cost,
        },
        "optimized": {
            "pareto_id": optimized_id,
            "selection_role": selection_role,
            "is_verified": bool(is_verified),
            "design": optimized_design,
            "energy_kwh_m2_yr": opt_o2,
            "comfort_discomfort_pct_ml": opt_o1_ml,
            "comfort_discomfort_pct_adapt": opt_o1_adapt,
            "cost": opt_cost,
        },
        "deltas": {
            "energy_savings_kwh_m2_yr": energy_savings,
            "energy_savings_pct": energy_savings_pct,
            "comfort_improvement_pct_pts_ml": base_o1_ml - opt_o1_ml,
            "comfort_improvement_pct_pts_adapt": base_o1_adapt - opt_o1_adapt,
            "cost_delta_inr_mid": cost_delta_mid,
        },
    }


def _select_best_comfort_and_energy_row(
    pareto_df: pd.DataFrame,
    base_o2: float,
    base_o1_ml: float,
    base_o1_adapt: float,
) -> Dict[str, Any]:
    """
    Pick the best candidate that strictly lowers discomfort under BOTH ML and adaptive
    measures AND lowers energy, ranking qualifying designs by average relative reduction
    across all three objectives (rather than lowest energy alone).
    """
    use_verified = (
        "actual_O2" in pareto_df.columns
        and "actual_O1_ml" in pareto_df.columns
        and "actual_O1_adapt" in pareto_df.columns
        and pareto_df["actual_O2"].notna().any()
    )
    pool = pareto_df[pareto_df["actual_O2"].notna()].copy() if use_verified else pareto_df.copy()
    o2_col = "actual_O2" if use_verified else "pred_O2"
    ml_col = "actual_O1_ml" if use_verified else "pred_O1_ml"
    ad_col = "actual_O1_adapt" if use_verified else "pred_O1_adapt"

    qualifying = pool[
        (pool[ml_col] < base_o1_ml)
        & (pool[ad_col] < base_o1_adapt)
        & (pool[o2_col] < base_o2)
    ].copy()

    if qualifying.empty:
        # No design beat all three; return best overall for explicit rejection/flagging downstream
        return pool.sort_values(o2_col, ascending=True).iloc[0].to_dict()

    rel_energy = (base_o2 - qualifying[o2_col]) / base_o2 if base_o2 > 0 else 0.0
    rel_ml = (base_o1_ml - qualifying[ml_col]) / base_o1_ml if base_o1_ml > 0 else 0.0
    rel_ad = (base_o1_adapt - qualifying[ad_col]) / base_o1_adapt if base_o1_adapt > 0 else 0.0
    qualifying["_joint_gain"] = (rel_energy + rel_ml + rel_ad) / 3.0
    return qualifying.sort_values(["_joint_gain", o2_col], ascending=[False, True]).iloc[0].to_dict()


def compare_baseline_vs_optimized(
    city: str,
    baseline_name: str = "R2_Conventional",
    pareto_id: Optional[str] = None,
    selection_role: Optional[str] = None,
    dsr_rates: Optional[Dict[str, Dict[str, Any]]] = None,
    data_dir: str = "data/processed",
    building_type: str = "shelter_v1",
    enforce_comfort_guard: bool = True,
) -> Dict[str, Any]:
    """Load city reference baseline and Pareto design from processed artifacts and compare them."""
    ref_path = os.path.join(data_dir, "reference_results.csv")
    if not os.path.exists(ref_path):
        raise FileNotFoundError(f"Reference results file not found: {ref_path}")

    ref_df = pd.read_csv(ref_path)
    base_matches = ref_df[(ref_df["city"] == city) & (ref_df["reference_name"] == baseline_name)]
    if base_matches.empty:
        raise ValueError(f"No reference baseline found for city={city!r}, baseline_name={baseline_name!r}")
    base_row = base_matches.iloc[0].to_dict()

    pareto_path = os.path.join(data_dir, f"pareto_{city}.parquet")
    if not os.path.exists(pareto_path):
        raise FileNotFoundError(f"Pareto artifact not found for city={city!r}: {pareto_path}")

    pareto_df = pd.read_parquet(pareto_path)
    if pareto_df.empty:
        raise ValueError(f"Pareto file is empty for city={city!r}")

    if pareto_id is not None:
        opt_matches = pareto_df[pareto_df["pareto_id"] == pareto_id]
        if opt_matches.empty:
            raise ValueError(f"pareto_id={pareto_id!r} not found in {pareto_path}")
        opt_row = opt_matches.iloc[0].to_dict()
    elif selection_role is not None and "selection_role" in pareto_df.columns:
        opt_matches = pareto_df[pareto_df["selection_role"] == selection_role]
        if opt_matches.empty:
            raise ValueError(f"selection_role={selection_role!r} not found in {pareto_path}")
        opt_row = opt_matches.iloc[0].to_dict()
    else:
        opt_row = _select_best_comfort_and_energy_row(
            pareto_df,
            base_o2=float(base_row["O2"]),
            base_o1_ml=float(base_row["O1_ml"]),
            base_o1_adapt=float(base_row["O1_adapt"]),
        )

    o2_val, v_o2 = _pick_metric(opt_row, "actual_O2", "pred_O2", "O2")
    o1_ml_val, v_ml = _pick_metric(opt_row, "actual_O1_ml", "pred_O1_ml", "O1_ml")
    o1_adapt_val, v_ad = _pick_metric(opt_row, "actual_O1_adapt", "pred_O1_adapt", "O1_adapt")

    role_val = opt_row.get("selection_role")
    if pd.isna(role_val):
        role_val = None

    return compare_designs(
        city=city,
        baseline_name=baseline_name,
        baseline_design=_extract_design(base_row),
        baseline_metrics={
            "O2": float(base_row["O2"]),
            "O1_ml": float(base_row["O1_ml"]),
            "O1_adapt": float(base_row["O1_adapt"]),
        },
        optimized_id=str(opt_row["pareto_id"]),
        optimized_design=_extract_design(opt_row),
        optimized_metrics={
            "O2": o2_val,
            "O1_ml": o1_ml_val,
            "O1_adapt": o1_adapt_val,
        },
        is_verified=(v_o2 and v_ml and v_ad),
        selection_role=role_val,
        dsr_rates=dsr_rates,
        building_type=building_type,
        enforce_comfort_guard=enforce_comfort_guard,
    )
