"""
api/routes/finance.py

FastAPI JSON endpoints exposing all simplified financial, BOM pricing,
25-year lifecycle cost, ROI/payback, degree-day kWh, and 0.82 kg CO2/kWh carbon functions.
"""

from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from api.config import ALLOWED_BUILDING_TYPES, ALLOWED_CITIES
from api.security import enforce_rate_limit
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

router = APIRouter(prefix="/finance", tags=["Finance & Simplified Estimates"])


class ConstructionItemIn(BaseModel):
    item_id: Optional[str] = Field(None, min_length=1, max_length=64)
    name: Optional[str] = Field(None, min_length=1, max_length=120)
    description: Optional[str] = Field(None, max_length=240)
    quantity: float = Field(..., ge=0.0, le=1e7)
    unit: str = Field(..., min_length=1, max_length=32)
    unit_price: Optional[float] = Field(None, ge=0.0, le=1e8)


class ConstructionCostRequest(BaseModel):
    items: List[ConstructionItemIn] = Field(..., min_length=1, max_length=200)


class AnnualEnergyRequest(BaseModel):
    u_value: float = Field(..., ge=0.0, le=20.0, description="Envelope U-value (W/m2K)")
    area_m2: float = Field(..., ge=0.0, le=1e6, description="Conditioned or envelope area (m2)")
    heating_degree_days: float = Field(0.0, ge=0.0, le=20000.0)
    cooling_degree_days: float = Field(0.0, ge=0.0, le=20000.0)
    cooling_cop: float = Field(3.0, gt=0.0, le=20.0)
    tariff_per_kwh: Optional[float] = Field(None, ge=0.0, le=1000.0)


class SavingsRequest(BaseModel):
    baseline_kwh: float = Field(..., ge=0.0, le=1e9)
    proposed_kwh: float = Field(..., ge=0.0, le=1e9)
    tariff_per_kwh: Optional[float] = Field(None, ge=0.0, le=1000.0)


class RoiPaybackRequest(BaseModel):
    incremental_cost: float = Field(..., ge=-1e9, le=1e9)
    annual_cost_savings: float = Field(..., ge=-1e9, le=1e9)


class LifecycleRequest(BaseModel):
    initial_construction_cost: float = Field(..., ge=0.0, le=1e10)
    annual_energy_cost_year1: float = Field(..., ge=0.0, le=1e9)
    years: int = Field(25, ge=1, le=100)
    annual_tariff_escalation: float = Field(0.05, ge=0.0, le=1.0)


class CarbonRequest(BaseModel):
    annual_kwh: float = Field(..., ge=0.0, le=1e9)
    baseline_kwh: Optional[float] = Field(None, ge=0.0, le=1e9)
    years: int = Field(25, ge=1, le=100)


class BomRequest(BaseModel):
    building_type: str = Field("shelter_v1")
    city: Optional[str] = Field("Jodhpur")
    floor_area_m2: Optional[float] = Field(None, gt=0.0, le=10000.0)
    design_variables: Dict[str, Any] = Field(...)
    unit_prices: Optional[Dict[str, Optional[float]]] = Field(None)


@router.post("/construction-cost", dependencies=[Depends(enforce_rate_limit)])
def api_construction_cost(req: ConstructionCostRequest) -> Dict[str, Any]:
    return calculate_construction_cost([item.model_dump() for item in req.items])


@router.post("/annual-energy", dependencies=[Depends(enforce_rate_limit)])
def api_annual_energy(req: AnnualEnergyRequest) -> Dict[str, Any]:
    kwh_res = calculate_simplified_annual_kwh(
        u_value=req.u_value,
        area_m2=req.area_m2,
        heating_degree_days=req.heating_degree_days,
        cooling_degree_days=req.cooling_degree_days,
        cooling_cop=req.cooling_cop,
    )
    cost_res = calculate_annual_energy_cost(
        heating_kwh=kwh_res["heating_kwh"],
        cooling_kwh=kwh_res["cooling_kwh"],
        tariff_per_kwh=req.tariff_per_kwh,
    )
    return {
        "estimate_label": ESTIMATE_LABEL,
        "energy": kwh_res,
        "cost": cost_res,
    }


@router.post("/savings", dependencies=[Depends(enforce_rate_limit)])
def api_energy_savings(req: SavingsRequest) -> Dict[str, Any]:
    return calculate_energy_savings(
        baseline_kwh=req.baseline_kwh,
        proposed_kwh=req.proposed_kwh,
        tariff_per_kwh=req.tariff_per_kwh,
    )


@router.post("/roi-payback", dependencies=[Depends(enforce_rate_limit)])
def api_roi_payback(req: RoiPaybackRequest) -> Dict[str, Any]:
    return calculate_roi_and_payback(
        incremental_cost=req.incremental_cost,
        annual_cost_savings=req.annual_cost_savings,
    )


@router.post("/lifecycle-25yr", dependencies=[Depends(enforce_rate_limit)])
def api_lifecycle_25yr(req: LifecycleRequest) -> Dict[str, Any]:
    return calculate_lifecycle_cost_25yr(
        initial_construction_cost=req.initial_construction_cost,
        annual_energy_cost_year1=req.annual_energy_cost_year1,
        years=req.years,
        annual_tariff_escalation=req.annual_tariff_escalation,
    )


@router.post("/carbon", dependencies=[Depends(enforce_rate_limit)])
def api_carbon(req: CarbonRequest) -> Dict[str, Any]:
    return calculate_carbon_emissions_and_savings(
        annual_kwh=req.annual_kwh,
        baseline_kwh=req.baseline_kwh,
        years=req.years,
    )


@router.post("/bom", dependencies=[Depends(enforce_rate_limit)])
def api_priced_bom(req: BomRequest) -> Dict[str, Any]:
    if req.building_type not in ALLOWED_BUILDING_TYPES:
        raise HTTPException(status_code=400, detail=f"Invalid building_type. Allowed: {ALLOWED_BUILDING_TYPES}")
    if req.city is not None and req.city not in ALLOWED_CITIES:
        raise HTTPException(status_code=400, detail=f"Invalid city. Allowed: {ALLOWED_CITIES}")
    return generate_priced_bom(
        building_type=req.building_type,
        design_variables=req.design_variables,
        unit_prices=req.unit_prices,
        floor_area_m2=req.floor_area_m2,
        city=req.city,
    )
