"""
src/costs/finance.py

Simplified building financial, BOM pricing, lifecycle cost (25-yr, 5% tariff escalation),
and operational carbon (0.82 kg CO2/kWh) calculation utilities.

Strict Honesty Rules:
- Every output includes `estimate_label = "simplified estimate"`.
- Never invents INR prices or tariffs when caller omits rates (`D-025` compatible).
- Steady-state degree-day formula (`U * area * degree_days * 24 / 1000`, with cooling / COP 3)
  is clearly marked as a simplified estimate distinct from EnergyPlus dynamic simulation.
"""

from typing import Any, Dict, List, Optional

from src.costs.bom import build_bom

ESTIMATE_LABEL = "simplified estimate"
DEFAULT_COOLING_COP = 3.0
CARBON_FACTOR_KG_CO2_PER_KWH = 0.82
DEFAULT_TARIFF_ESCALATION = 0.05
DEFAULT_LIFECYCLE_YEARS = 25


def calculate_simplified_annual_kwh(
    u_value: float,
    area_m2: float,
    heating_degree_days: float = 0.0,
    cooling_degree_days: float = 0.0,
    cooling_cop: float = DEFAULT_COOLING_COP,
) -> Dict[str, Any]:
    """
    Annual kWh = U * area * degree_days * 24 / 1000, with cooling divided by COP 3.
    """
    if u_value < 0 or area_m2 < 0 or heating_degree_days < 0 or cooling_degree_days < 0:
        raise ValueError("u_value, area_m2, heating_degree_days, and cooling_degree_days must be non-negative.")
    if cooling_cop <= 0:
        raise ValueError("cooling_cop must be > 0.")

    heating_kwh = (u_value * area_m2 * heating_degree_days * 24.0) / 1000.0
    cooling_thermal_kwh = (u_value * area_m2 * cooling_degree_days * 24.0) / 1000.0
    cooling_kwh = cooling_thermal_kwh / cooling_cop
    total_kwh = heating_kwh + cooling_kwh

    return {
        "estimate_label": ESTIMATE_LABEL,
        "u_value_w_m2k": round(float(u_value), 4),
        "area_m2": round(float(area_m2), 4),
        "heating_degree_days": round(float(heating_degree_days), 2),
        "cooling_degree_days": round(float(cooling_degree_days), 2),
        "cooling_cop": float(cooling_cop),
        "heating_kwh": round(heating_kwh, 4),
        "cooling_thermal_kwh": round(cooling_thermal_kwh, 4),
        "cooling_kwh": round(cooling_kwh, 4),
        "total_annual_kwh": round(total_kwh, 4),
    }


def calculate_construction_cost(items: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Computes total construction cost from caller-supplied items:
    each item requires quantity (>= 0), unit, and unit_price (>= 0).
    """
    if not items:
        raise ValueError("At least one BOM/cost item is required.")

    line_items = []
    total_cost = 0.0
    for item in items:
        qty = float(item["quantity"])
        unit_price = item.get("unit_price")
        if qty < 0:
            raise ValueError(f"Negative quantity for item {item.get('item_id', item.get('name', 'unknown'))}.")
        if unit_price is None:
            return {
                "status": "UNAVAILABLE",
                "estimate_label": ESTIMATE_LABEL,
                "message": "Unit price missing; construction cost cannot be computed without fabricated rates.",
                "total_construction_cost": None,
                "items": [],
            }
        price = float(unit_price)
        if price < 0:
            raise ValueError(f"Negative unit_price for item {item.get('item_id', item.get('name', 'unknown'))}.")
        item_total = round(qty * price, 2)
        total_cost += item_total
        line_items.append({
            "item_id": item.get("item_id") or item.get("name"),
            "description": item.get("description") or item.get("name") or item.get("item_id"),
            "quantity": round(qty, 4),
            "unit": str(item["unit"]),
            "unit_price": round(price, 2),
            "total": item_total,
        })

    return {
        "status": "AVAILABLE",
        "estimate_label": ESTIMATE_LABEL,
        "total_construction_cost": round(total_cost, 2),
        "items": line_items,
    }


def generate_priced_bom(
    building_type: str,
    design_variables: Dict[str, Any],
    unit_prices: Optional[Dict[str, Optional[float]]] = None,
    floor_area_m2: Optional[float] = None,
    city: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Generates a BOM using src.costs.bom.build_bom and computes item totals using caller-supplied
    unit prices (`item_id -> unit_price`). Never fabricates prices if unit_prices are missing.
    """
    raw_bom = build_bom(
        building_type=building_type,
        design_variables=design_variables,
        floor_area_m2=floor_area_m2,
        city=city,
    )
    prices = unit_prices or {}
    missing = []
    bom_rows = []
    subtotal = 0.0

    for row in raw_bom:
        i_id = row["item_id"]
        qty = float(row["quantity"])
        raw_price = prices.get(i_id)
        if raw_price is None:
            missing.append(i_id)
            bom_rows.append({
                "item_id": i_id,
                "description": row["description"],
                "quantity": round(qty, 4),
                "unit": row["unit"],
                "unit_price": None,
                "total": None,
            })
        else:
            price = float(raw_price)
            if price < 0:
                raise ValueError(f"Negative unit price for BOM item {i_id!r}.")
            line_total = round(qty * price, 2)
            subtotal += line_total
            bom_rows.append({
                "item_id": i_id,
                "description": row["description"],
                "quantity": round(qty, 4),
                "unit": row["unit"],
                "unit_price": round(price, 2),
                "total": line_total,
            })

    if missing:
        return {
            "status": "UNAVAILABLE",
            "estimate_label": ESTIMATE_LABEL,
            "building_type": building_type,
            "missing_price_items": missing,
            "total_bom_cost": None,
            "items": bom_rows,
        }

    return {
        "status": "AVAILABLE",
        "estimate_label": ESTIMATE_LABEL,
        "building_type": building_type,
        "missing_price_items": [],
        "total_bom_cost": round(subtotal, 2),
        "items": bom_rows,
    }


def calculate_annual_energy_cost(
    heating_kwh: float,
    cooling_kwh: float,
    tariff_per_kwh: Optional[float],
) -> Dict[str, Any]:
    """Computes annual electricity/fuel cost from heating and cooling kWh x tariff."""
    if heating_kwh < 0 or cooling_kwh < 0:
        raise ValueError("heating_kwh and cooling_kwh must be non-negative.")
    if tariff_per_kwh is None:
        return {
            "status": "UNAVAILABLE",
            "estimate_label": ESTIMATE_LABEL,
            "heating_kwh": round(float(heating_kwh), 4),
            "cooling_kwh": round(float(cooling_kwh), 4),
            "total_kwh": round(float(heating_kwh + cooling_kwh), 4),
            "tariff_per_kwh": None,
            "heating_cost": None,
            "cooling_cost": None,
            "annual_energy_cost": None,
        }
    if tariff_per_kwh < 0:
        raise ValueError("tariff_per_kwh must be non-negative.")

    tariff = float(tariff_per_kwh)
    heating_cost = heating_kwh * tariff
    cooling_cost = cooling_kwh * tariff
    total_cost = heating_cost + cooling_cost
    return {
        "status": "AVAILABLE",
        "estimate_label": ESTIMATE_LABEL,
        "heating_kwh": round(float(heating_kwh), 4),
        "cooling_kwh": round(float(cooling_kwh), 4),
        "total_kwh": round(float(heating_kwh + cooling_kwh), 4),
        "tariff_per_kwh": round(tariff, 4),
        "heating_cost": round(heating_cost, 2),
        "cooling_cost": round(cooling_cost, 2),
        "annual_energy_cost": round(total_cost, 2),
    }


def calculate_energy_savings(
    baseline_kwh: float,
    proposed_kwh: float,
    tariff_per_kwh: Optional[float] = None,
) -> Dict[str, Any]:
    """Computes annual kWh and percentage savings vs baseline, plus annual bill savings if tariff supplied."""
    if baseline_kwh < 0 or proposed_kwh < 0:
        raise ValueError("baseline_kwh and proposed_kwh must be non-negative.")

    kwh_saved = baseline_kwh - proposed_kwh
    pct_saved = (kwh_saved / baseline_kwh * 100.0) if baseline_kwh > 0 else 0.0
    cost_saved = round(kwh_saved * float(tariff_per_kwh), 2) if tariff_per_kwh is not None else None
    if tariff_per_kwh is not None and tariff_per_kwh < 0:
        raise ValueError("tariff_per_kwh must be non-negative.")

    return {
        "estimate_label": ESTIMATE_LABEL,
        "baseline_kwh": round(float(baseline_kwh), 4),
        "proposed_kwh": round(float(proposed_kwh), 4),
        "energy_saved_kwh": round(kwh_saved, 4),
        "energy_savings_pct": round(pct_saved, 2),
        "tariff_per_kwh": round(float(tariff_per_kwh), 4) if tariff_per_kwh is not None else None,
        "annual_cost_savings": cost_saved,
    }


def calculate_roi_and_payback(
    incremental_cost: float,
    annual_cost_savings: float,
) -> Dict[str, Any]:
    """
    Computes simple payback period (years) and annual simple ROI (%).
    If annual_cost_savings <= 0 and incremental_cost > 0, payback is None (no payback).
    """
    if annual_cost_savings > 0:
        payback = 0.0 if incremental_cost <= 0 else incremental_cost / annual_cost_savings
    else:
        payback = 0.0 if incremental_cost <= 0 else None

    roi_pct = (annual_cost_savings / incremental_cost * 100.0) if incremental_cost > 0 else None

    return {
        "estimate_label": ESTIMATE_LABEL,
        "incremental_cost": round(float(incremental_cost), 2),
        "annual_cost_savings": round(float(annual_cost_savings), 2),
        "simple_payback_years": round(payback, 2) if payback is not None else None,
        "annual_roi_pct": round(roi_pct, 2) if roi_pct is not None else None,
    }


def calculate_lifecycle_cost_25yr(
    initial_construction_cost: float,
    annual_energy_cost_year1: float,
    years: int = DEFAULT_LIFECYCLE_YEARS,
    annual_tariff_escalation: float = DEFAULT_TARIFF_ESCALATION,
) -> Dict[str, Any]:
    """
    Computes 25-year lifecycle cost = initial_construction_cost + sum_{t=0}^{years-1} E1 * (1 + r)^t
    with default r = 5% annual tariff increase.
    """
    if initial_construction_cost < 0 or annual_energy_cost_year1 < 0:
        raise ValueError("initial_construction_cost and annual_energy_cost_year1 must be non-negative.")
    if years <= 0:
        raise ValueError("years must be > 0.")
    if annual_tariff_escalation < 0:
        raise ValueError("annual_tariff_escalation must be >= 0.")

    yearly_energy_costs = []
    cumulative_energy = 0.0
    for yr in range(1, years + 1):
        cost_yr = annual_energy_cost_year1 * ((1.0 + annual_tariff_escalation) ** (yr - 1))
        cumulative_energy += cost_yr
        yearly_energy_costs.append({"year": yr, "energy_cost": round(cost_yr, 2)})

    total_lcc = initial_construction_cost + cumulative_energy
    return {
        "estimate_label": ESTIMATE_LABEL,
        "years": years,
        "annual_tariff_escalation_pct": round(annual_tariff_escalation * 100.0, 2),
        "initial_construction_cost": round(float(initial_construction_cost), 2),
        "year_1_energy_cost": round(float(annual_energy_cost_year1), 2),
        "year_final_energy_cost": yearly_energy_costs[-1]["energy_cost"],
        "cumulative_energy_cost": round(cumulative_energy, 2),
        "total_lifecycle_cost": round(total_lcc, 2),
        "yearly_breakdown": yearly_energy_costs,
    }


def calculate_carbon_emissions_and_savings(
    annual_kwh: float,
    baseline_kwh: Optional[float] = None,
    emission_factor_kg_per_kwh: float = CARBON_FACTOR_KG_CO2_PER_KWH,
    years: int = DEFAULT_LIFECYCLE_YEARS,
) -> Dict[str, Any]:
    """
    Computes operational CO2 emissions using 0.82 kg CO2/kWh and optional baseline savings.
    """
    if annual_kwh < 0 or emission_factor_kg_per_kwh < 0 or years <= 0:
        raise ValueError("annual_kwh, emission_factor_kg_per_kwh must be >= 0 and years > 0.")
    if baseline_kwh is not None and baseline_kwh < 0:
        raise ValueError("baseline_kwh must be >= 0.")

    annual_co2 = annual_kwh * emission_factor_kg_per_kwh
    lifecycle_co2 = annual_co2 * years

    baseline_co2 = None
    annual_co2_saved = None
    lifecycle_co2_saved = None
    if baseline_kwh is not None:
        baseline_co2 = baseline_kwh * emission_factor_kg_per_kwh
        annual_co2_saved = (baseline_kwh - annual_kwh) * emission_factor_kg_per_kwh
        lifecycle_co2_saved = annual_co2_saved * years

    return {
        "estimate_label": ESTIMATE_LABEL,
        "emission_factor_kg_co2_per_kwh": emission_factor_kg_per_kwh,
        "years": years,
        "annual_kwh": round(float(annual_kwh), 4),
        "annual_emissions_kg_co2": round(annual_co2, 4),
        "lifecycle_emissions_kg_co2": round(lifecycle_co2, 4),
        "baseline_emissions_kg_co2": round(baseline_co2, 4) if baseline_co2 is not None else None,
        "annual_carbon_saved_kg_co2": round(annual_co2_saved, 4) if annual_co2_saved is not None else None,
        "lifecycle_carbon_saved_kg_co2": round(lifecycle_co2_saved, 4) if lifecycle_co2_saved is not None else None,
    }
