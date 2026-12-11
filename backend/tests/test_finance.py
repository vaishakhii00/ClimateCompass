"""
tests/test_finance.py

Hand-checked unit tests and FastAPI JSON tests for src/costs/finance.py
and /api/v1/finance/* endpoints.
"""

import pytest
from fastapi.testclient import TestClient

from api.main import app
from api.security import rate_limiter
from src.costs.finance import (
    ESTIMATE_LABEL,
    calculate_annual_energy_cost,
    calculate_carbon_emissions_and_savings,
    calculate_construction_cost,
    calculate_energy_savings,
    calculate_lifecycle_cost_25yr,
    calculate_roi_and_payback,
    calculate_simplified_annual_kwh,
    generate_priced_bom,
)


def test_hand_checked_simplified_annual_kwh_with_cop3():
    # U=0.5 W/m2K, area=20 m2, HDD=100, CDD=300, COP=3
    # heating = 0.5 * 20 * 100 * 24 / 1000 = 24.0 kWh
    # cooling_thermal = 0.5 * 20 * 300 * 24 / 1000 = 72.0 kWh; cooling_elec = 72.0 / 3 = 24.0 kWh
    res = calculate_simplified_annual_kwh(u_value=0.5, area_m2=20.0, heating_degree_days=100.0, cooling_degree_days=300.0)
    assert res["estimate_label"] == ESTIMATE_LABEL
    assert res["heating_kwh"] == pytest.approx(24.0)
    assert res["cooling_thermal_kwh"] == pytest.approx(72.0)
    assert res["cooling_kwh"] == pytest.approx(24.0)
    assert res["total_annual_kwh"] == pytest.approx(48.0)


def test_hand_checked_construction_cost_and_null_gating():
    res = calculate_construction_cost(
        [
            {"item_id": "wall", "quantity": 50.0, "unit": "m2", "unit_price": 1200.0},
            {"item_id": "roof", "quantity": 20.0, "unit": "m2", "unit_price": 1500.0},
        ]
    )
    assert res["status"] == "AVAILABLE"
    assert res["estimate_label"] == ESTIMATE_LABEL
    assert res["total_construction_cost"] == pytest.approx(90000.0)
    assert res["items"][0]["total"] == pytest.approx(60000.0)

    unpriced = calculate_construction_cost([{"item_id": "wall", "quantity": 50.0, "unit": "m2", "unit_price": None}])
    assert unpriced["status"] == "UNAVAILABLE"
    assert unpriced["total_construction_cost"] is None


def test_hand_checked_energy_cost_savings_roi_and_25yr_lifecycle():
    # Annual energy cost: (24 + 24) * 8.0 = 384.0
    ecost = calculate_annual_energy_cost(heating_kwh=24.0, cooling_kwh=24.0, tariff_per_kwh=8.0)
    assert ecost["status"] == "AVAILABLE"
    assert ecost["annual_energy_cost"] == pytest.approx(384.0)

    # Energy savings vs 100 kWh baseline: saved = 52 kWh (52%), bill saved = 52 * 8 = 416.0
    sav = calculate_energy_savings(baseline_kwh=100.0, proposed_kwh=48.0, tariff_per_kwh=8.0)
    assert sav["energy_saved_kwh"] == pytest.approx(52.0)
    assert sav["energy_savings_pct"] == pytest.approx(52.0)
    assert sav["annual_cost_savings"] == pytest.approx(416.0)

    # ROI and payback: extra cost 2080 / annual saving 416 = 5.0 years, ROI = 20.0%
    roi = calculate_roi_and_payback(incremental_cost=2080.0, annual_cost_savings=416.0)
    assert roi["simple_payback_years"] == pytest.approx(5.0)
    assert roi["annual_roi_pct"] == pytest.approx(20.0)

    # 25-year LCC with 5% annual escalation:
    # cumulative energy = 100 * ((1.05^25 - 1) / 0.05) = 4772.70988... -> 4772.71
    # total = 1000 + 4772.71 = 5772.71
    lcc = calculate_lifecycle_cost_25yr(initial_construction_cost=1000.0, annual_energy_cost_year1=100.0)
    assert lcc["years"] == 25
    assert lcc["annual_tariff_escalation_pct"] == 5.0
    assert lcc["cumulative_energy_cost"] == pytest.approx(4772.71, abs=0.02)
    assert lcc["total_lifecycle_cost"] == pytest.approx(5772.71, abs=0.02)


def test_hand_checked_carbon_and_priced_bom():
    # 1000 kWh vs 1500 kWh baseline at 0.82 kg CO2/kWh
    carbon = calculate_carbon_emissions_and_savings(annual_kwh=1000.0, baseline_kwh=1500.0)
    assert carbon["annual_emissions_kg_co2"] == pytest.approx(820.0)
    assert carbon["baseline_emissions_kg_co2"] == pytest.approx(1230.0)
    assert carbon["annual_carbon_saved_kg_co2"] == pytest.approx(410.0)
    assert carbon["lifecycle_carbon_saved_kg_co2"] == pytest.approx(10250.0)

    # BOM generator with canonical shelter_v1 design
    design = {
        "wall_mass_class": "medium",
        "roof_insulation_thickness": 0.05,
        "wall_insulation_thickness": 0.025,
        "wwr": 0.15,
        "shading_depth": 0.5,
        "roof_solar_absorptance": 0.4,
    }
    no_prices = generate_priced_bom("shelter_v1", design, unit_prices=None, city="Jodhpur")
    assert no_prices["status"] == "UNAVAILABLE"
    assert len(no_prices["items"]) >= 5

    prices = {row["item_id"]: 100.0 for row in no_prices["items"]}
    priced = generate_priced_bom("shelter_v1", design, unit_prices=prices, city="Jodhpur")
    assert priced["status"] == "AVAILABLE"
    expected_total = round(sum(row["quantity"] * 100.0 for row in priced["items"]), 2)
    assert priced["total_bom_cost"] == pytest.approx(expected_total, abs=0.1)


def test_finance_api_endpoints_return_json(tmp_path, monkeypatch):
    monkeypatch.setenv("CLIMATECOMPASS_DB_PATH", str(tmp_path / "fin.db"))
    monkeypatch.setenv("CLIMATECOMPASS_RATE_LIMIT", "1000")
    rate_limiter.reset()

    with TestClient(app) as client:
        r1 = client.post(
            "/api/v1/finance/annual-energy",
            json={
                "u_value": 0.5,
                "area_m2": 20.0,
                "heating_degree_days": 100.0,
                "cooling_degree_days": 300.0,
                "tariff_per_kwh": 8.0,
            },
        )
        assert r1.status_code == 200
        d1 = r1.json()
        assert d1["estimate_label"] == ESTIMATE_LABEL
        assert d1["energy"]["total_annual_kwh"] == pytest.approx(48.0)
        assert d1["cost"]["annual_energy_cost"] == pytest.approx(384.0)

        r2 = client.post(
            "/api/v1/finance/lifecycle-25yr",
            json={"initial_construction_cost": 1000.0, "annual_energy_cost_year1": 100.0},
        )
        assert r2.status_code == 200
        assert r2.json()["total_lifecycle_cost"] == pytest.approx(5772.71, abs=0.02)

        r3 = client.post("/api/v1/finance/carbon", json={"annual_kwh": 1000.0, "baseline_kwh": 1500.0})
        assert r3.status_code == 200
        assert r3.json()["annual_carbon_saved_kg_co2"] == pytest.approx(410.0)
