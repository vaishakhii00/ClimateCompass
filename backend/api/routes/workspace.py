"""
api/routes/workspace.py

Authenticated project, design, simulation job tracking (queued/running/done/failed),
and structured JSON report endpoints backed by SQLite (api/db.py) and HMAC bearer auth (api/security.py).
"""

import json
import re
from typing import Any, Dict, List, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field, field_validator

from api.config import ALLOWED_BUILDING_TYPES, ALLOWED_CITIES, CITY_METADATA
from api.db import get_connection, utc_now_iso
from api.loader import get_store
from api.security import (
    create_access_token,
    enforce_rate_limit,
    get_current_user,
    hash_password,
    verify_password,
)
from src.costs.finance import (
    ESTIMATE_LABEL,
    calculate_annual_energy_cost,
    calculate_carbon_emissions_and_savings,
    calculate_lifecycle_cost_25yr,
    calculate_simplified_annual_kwh,
    generate_priced_bom,
)
from src.sim.runner import check_energyplus_available

router = APIRouter(tags=["Workspace, Auth & Jobs"])

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


# -----------------------------------------------------------------------------
# Request Schemas (Strict Input Validation)
# -----------------------------------------------------------------------------
class RegisterRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=160)
    full_name: str = Field(..., min_length=2, max_length=120)
    password: str = Field(..., min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        val = v.strip().lower()
        if not _EMAIL_RE.match(val):
            raise ValueError("Invalid email format.")
        return val


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=160)
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: str) -> str:
        return v.strip().lower()


class ProjectCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    city: str = Field(...)
    building_type: str = Field("shelter_v1")
    description: str = Field("", max_length=500)

    @field_validator("city")
    @classmethod
    def validate_city(cls, v: str) -> str:
        if v not in ALLOWED_CITIES:
            raise ValueError(f"Unsupported city {v!r}; allowed: {ALLOWED_CITIES}")
        return v

    @field_validator("building_type")
    @classmethod
    def validate_building_type(cls, v: str) -> str:
        if v not in ALLOWED_BUILDING_TYPES:
            raise ValueError(f"Unsupported building_type {v!r}; allowed: {ALLOWED_BUILDING_TYPES}")
        return v


class DesignCreateRequest(BaseModel):
    project_id: int = Field(..., ge=1)
    name: str = Field(..., min_length=1, max_length=120)
    parameters: Dict[str, Any] = Field(...)
    metrics: Dict[str, Any] = Field(default_factory=dict)
    is_simplified_estimate: bool = Field(True)


class SimulationJobCreateRequest(BaseModel):
    project_id: int = Field(..., ge=1)
    design_id: Optional[int] = Field(None, ge=1)
    mode: Literal["precomputed_or_simplified", "energyplus_live"] = Field("precomputed_or_simplified")
    auto_execute: bool = Field(True)
    u_value: float = Field(0.5, ge=0.05, le=10.0)
    area_m2: float = Field(20.0, gt=0.0, le=10000.0)
    heating_degree_days: float = Field(150.0, ge=0.0, le=15000.0)
    cooling_degree_days: float = Field(1800.0, ge=0.0, le=15000.0)


class ReportOptionsRequest(BaseModel):
    tariff_per_kwh: Optional[float] = Field(None, ge=0.0, le=1000.0)
    unit_prices: Optional[Dict[str, Optional[float]]] = Field(None)
    u_value: float = Field(0.5, ge=0.05, le=10.0)
    heating_degree_days: float = Field(150.0, ge=0.0, le=15000.0)
    cooling_degree_days: float = Field(1800.0, ge=0.0, le=15000.0)


# -----------------------------------------------------------------------------
# Helpers
# -----------------------------------------------------------------------------
def _get_owned_project(conn, project_id: int, user_id: int) -> Dict[str, Any]:
    row = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail=f"Project {project_id} not found.")
    if int(row["user_id"]) != int(user_id):
        raise HTTPException(status_code=403, detail="Access forbidden for this project.")
    return dict(row)


def _format_design_row(row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "project_id": row["project_id"],
        "user_id": row["user_id"],
        "name": row["name"],
        "parameters": json.loads(row["parameters_json"]),
        "metrics": json.loads(row["metrics_json"]),
        "is_simplified_estimate": bool(row["is_simplified_estimate"]),
        "created_at": row["created_at"],
    }


def _format_job_row(row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "project_id": row["project_id"],
        "design_id": row["design_id"],
        "city": row["city"],
        "mode": row["mode"],
        "status": row["status"],
        "input": json.loads(row["input_json"]),
        "result": json.loads(row["result_json"]) if row["result_json"] else None,
        "error_message": row["error_message"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def _execute_job_row(conn, job_id: int, user_id: int) -> Dict[str, Any]:
    row = conn.execute("SELECT * FROM simulation_jobs WHERE id = ?", (job_id,)).fetchone()
    if row is None:
        raise HTTPException(status_code=404, detail=f"Job {job_id} not found.")
    if int(row["user_id"]) != int(user_id):
        raise HTTPException(status_code=403, detail="Access forbidden for this simulation job.")

    # Transition: queued -> running
    conn.execute(
        "UPDATE simulation_jobs SET status = ?, updated_at = ? WHERE id = ?",
        ("running", utc_now_iso(), job_id),
    )
    conn.commit()

    payload = json.loads(row["input_json"])
    city = row["city"]
    mode = row["mode"]

    if mode == "energyplus_live":
        ep_status = check_energyplus_available()
        if not ep_status["available"]:
            err = ep_status["error"] or "EnergyPlus executable not installed."
            conn.execute(
                "UPDATE simulation_jobs SET status = ?, error_message = ?, updated_at = ? WHERE id = ?",
                ("failed", err, utc_now_iso(), job_id),
            )
            conn.commit()
            updated = conn.execute("SELECT * FROM simulation_jobs WHERE id = ?", (job_id,)).fetchone()
            return _format_job_row(updated)

        # If EnergyPlus ever is installed, mark live batch command unavailable until IDF/EPW supplied
        conn.execute(
            "UPDATE simulation_jobs SET status = ?, error_message = ?, updated_at = ? WHERE id = ?",
            ("failed", "Live EnergyPlus job execution requires IDF and EPW file paths.", utc_now_iso(), job_id),
        )
        conn.commit()
        updated = conn.execute("SELECT * FROM simulation_jobs WHERE id = ?", (job_id,)).fetchone()
        return _format_job_row(updated)

    # precomputed_or_simplified mode: check precomputed reference/Pareto store + simplified degree-day kWh
    store = get_store()
    pareto_rows = store.get_pareto(city, payload.get("building_type", "house")) or []
    precomputed_ref = CITY_METADATA.get(city, {}).get("reference_r2", {})
    simplified = calculate_simplified_annual_kwh(
        u_value=float(payload.get("u_value", 0.5)),
        area_m2=float(payload.get("area_m2", 20.0)),
        heating_degree_days=float(payload.get("heating_degree_days", 150.0)),
        cooling_degree_days=float(payload.get("cooling_degree_days", 1800.0)),
    )
    result_data = {
        "estimate_label": ESTIMATE_LABEL,
        "execution_source": "precomputed_and_simplified_fallback",
        "city": city,
        "precomputed_pareto_count": len(pareto_rows),
        "precomputed_reference_r2": precomputed_ref,
        "simplified_annual_energy": simplified,
    }
    conn.execute(
        "UPDATE simulation_jobs SET status = ?, result_json = ?, error_message = NULL, updated_at = ? WHERE id = ?",
        ("done", json.dumps(result_data), utc_now_iso(), job_id),
    )
    conn.commit()
    updated = conn.execute("SELECT * FROM simulation_jobs WHERE id = ?", (job_id,)).fetchone()
    return _format_job_row(updated)


# -----------------------------------------------------------------------------
# 2. Authentication Endpoints
# -----------------------------------------------------------------------------
@router.post("/auth/register", status_code=status.HTTP_201_CREATED, dependencies=[Depends(enforce_rate_limit)])
def register_user(req: RegisterRequest) -> Dict[str, Any]:
    now = utc_now_iso()
    pw_hash = hash_password(req.password)
    with get_connection() as conn:
        existing = conn.execute("SELECT id FROM users WHERE email = ?", (req.email,)).fetchone()
        if existing is not None:
            raise HTTPException(status_code=409, detail="Email is already registered.")
        cur = conn.execute(
            "INSERT INTO users (email, full_name, password_hash, created_at) VALUES (?, ?, ?, ?)",
            (req.email, req.full_name.strip(), pw_hash, now),
        )
        conn.commit()
        user_id = int(cur.lastrowid)
    token = create_access_token(user_id=user_id, email=req.email)
    return {
        "user": {"id": user_id, "email": req.email, "full_name": req.full_name.strip(), "created_at": now},
        "access_token": token,
        "token_type": "bearer",
    }


@router.post("/auth/login", dependencies=[Depends(enforce_rate_limit)])
def login_user(req: LoginRequest) -> Dict[str, Any]:
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (req.email,)).fetchone()
    if row is None or not verify_password(req.password, row["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    token = create_access_token(user_id=int(row["id"]), email=row["email"])
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {"id": row["id"], "email": row["email"], "full_name": row["full_name"]},
    }


@router.post("/auth/token", dependencies=[Depends(enforce_rate_limit)])
def issue_token(req: LoginRequest) -> Dict[str, Any]:
    return login_user(req)


@router.get("/auth/token", dependencies=[Depends(enforce_rate_limit)])
def inspect_token(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    return {"valid": True, "user": current_user}


# -----------------------------------------------------------------------------
# 3. Project CRUD APIs
# -----------------------------------------------------------------------------
@router.post("/projects", status_code=status.HTTP_201_CREATED, dependencies=[Depends(enforce_rate_limit)])
def create_project(
    req: ProjectCreateRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    now = utc_now_iso()
    with get_connection() as conn:
        cur = conn.execute(
            "INSERT INTO projects (user_id, name, city, building_type, description, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            (current_user["id"], req.name.strip(), req.city, req.building_type, req.description.strip(), now),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM projects WHERE id = ?", (int(cur.lastrowid),)).fetchone()
    return {"project": dict(row)}


@router.get("/projects", dependencies=[Depends(enforce_rate_limit)])
def list_projects(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    with get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM projects WHERE user_id = ? ORDER BY id DESC",
            (current_user["id"],),
        ).fetchall()
    return {"projects": [dict(r) for r in rows]}


@router.get("/projects/{project_id}", dependencies=[Depends(enforce_rate_limit)])
def get_project(
    project_id: int,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    with get_connection() as conn:
        proj = _get_owned_project(conn, project_id, current_user["id"])
    return {"project": proj}


@router.delete("/projects/{project_id}", dependencies=[Depends(enforce_rate_limit)])
def delete_project(
    project_id: int,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    with get_connection() as conn:
        _get_owned_project(conn, project_id, current_user["id"])
        conn.execute("DELETE FROM projects WHERE id = ?", (project_id,))
        conn.commit()
    return {"deleted": True, "project_id": project_id}


# -----------------------------------------------------------------------------
# 4. Simulation Job Endpoints (queued / running / done / failed)
# -----------------------------------------------------------------------------
@router.post("/jobs", status_code=status.HTTP_201_CREATED, dependencies=[Depends(enforce_rate_limit)])
def create_simulation_job(
    req: SimulationJobCreateRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    now = utc_now_iso()
    with get_connection() as conn:
        proj = _get_owned_project(conn, req.project_id, current_user["id"])
        if req.design_id is not None:
            d_row = conn.execute(
                "SELECT id FROM designs WHERE id = ? AND project_id = ? AND user_id = ?",
                (req.design_id, req.project_id, current_user["id"]),
            ).fetchone()
            if d_row is None:
                raise HTTPException(status_code=404, detail=f"Design {req.design_id} not found in project {req.project_id}.")

        input_payload = {
            "building_type": proj["building_type"],
            "u_value": req.u_value,
            "area_m2": req.area_m2,
            "heating_degree_days": req.heating_degree_days,
            "cooling_degree_days": req.cooling_degree_days,
        }
        cur = conn.execute(
            """
            INSERT INTO simulation_jobs
            (user_id, project_id, design_id, city, mode, status, input_json, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, 'queued', ?, ?, ?)
            """,
            (
                current_user["id"],
                req.project_id,
                req.design_id,
                proj["city"],
                req.mode,
                json.dumps(input_payload),
                now,
                now,
            ),
        )
        conn.commit()
        job_id = int(cur.lastrowid)

        if req.auto_execute:
            return {"job": _execute_job_row(conn, job_id, current_user["id"])}

        row = conn.execute("SELECT * FROM simulation_jobs WHERE id = ?", (job_id,)).fetchone()
        return {"job": _format_job_row(row)}


@router.post("/jobs/{job_id}/run", dependencies=[Depends(enforce_rate_limit)])
def run_simulation_job(
    job_id: int,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    with get_connection() as conn:
        return {"job": _execute_job_row(conn, job_id, current_user["id"])}


@router.get("/jobs", dependencies=[Depends(enforce_rate_limit)])
def list_simulation_jobs(
    project_id: Optional[int] = None,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    with get_connection() as conn:
        if project_id is not None:
            _get_owned_project(conn, project_id, current_user["id"])
            rows = conn.execute(
                "SELECT * FROM simulation_jobs WHERE user_id = ? AND project_id = ? ORDER BY id DESC",
                (current_user["id"], project_id),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM simulation_jobs WHERE user_id = ? ORDER BY id DESC",
                (current_user["id"],),
            ).fetchall()
    return {"jobs": [_format_job_row(r) for r in rows]}


@router.get("/jobs/{job_id}", dependencies=[Depends(enforce_rate_limit)])
def get_simulation_job(
    job_id: int,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM simulation_jobs WHERE id = ?", (job_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail=f"Job {job_id} not found.")
        if int(row["user_id"]) != int(current_user["id"]):
            raise HTTPException(status_code=403, detail="Access forbidden for this simulation job.")
        return {"job": _format_job_row(row)}


# -----------------------------------------------------------------------------
# 5. Save and Retrieve Designs
# -----------------------------------------------------------------------------
@router.post("/designs", status_code=status.HTTP_201_CREATED, dependencies=[Depends(enforce_rate_limit)])
def save_design(
    req: DesignCreateRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    now = utc_now_iso()
    with get_connection() as conn:
        _get_owned_project(conn, req.project_id, current_user["id"])
        cur = conn.execute(
            """
            INSERT INTO designs
            (project_id, user_id, name, parameters_json, metrics_json, is_simplified_estimate, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            (
                req.project_id,
                current_user["id"],
                req.name.strip(),
                json.dumps(req.parameters),
                json.dumps(req.metrics),
                1 if req.is_simplified_estimate else 0,
                now,
            ),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM designs WHERE id = ?", (int(cur.lastrowid),)).fetchone()
    return {"design": _format_design_row(row)}


@router.get("/designs", dependencies=[Depends(enforce_rate_limit)])
def list_designs(
    project_id: Optional[int] = None,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    with get_connection() as conn:
        if project_id is not None:
            _get_owned_project(conn, project_id, current_user["id"])
            rows = conn.execute(
                "SELECT * FROM designs WHERE user_id = ? AND project_id = ? ORDER BY id DESC",
                (current_user["id"], project_id),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM designs WHERE user_id = ? ORDER BY id DESC",
                (current_user["id"],),
            ).fetchall()
    return {"designs": [_format_design_row(r) for r in rows]}


@router.get("/designs/{design_id}", dependencies=[Depends(enforce_rate_limit)])
def get_design(
    design_id: int,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM designs WHERE id = ?", (design_id,)).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail=f"Design {design_id} not found.")
        if int(row["user_id"]) != int(current_user["id"]):
            raise HTTPException(status_code=403, detail="Access forbidden for this design.")
        return {"design": _format_design_row(row)}


# -----------------------------------------------------------------------------
# 6. Structured Report Data Endpoint
# -----------------------------------------------------------------------------
def _build_project_report(
    conn,
    project_id: int,
    user_id: int,
    opts: ReportOptionsRequest,
) -> Dict[str, Any]:
    proj = _get_owned_project(conn, project_id, user_id)
    design_rows = conn.execute(
        "SELECT * FROM designs WHERE project_id = ? AND user_id = ? ORDER BY id DESC",
        (project_id, user_id),
    ).fetchall()
    job_rows = conn.execute(
        "SELECT * FROM simulation_jobs WHERE project_id = ? AND user_id = ? ORDER BY id DESC",
        (project_id, user_id),
    ).fetchall()

    designs = [_format_design_row(r) for r in design_rows]
    jobs = [_format_job_row(r) for r in job_rows]

    latest_params = designs[0]["parameters"] if designs else {
        "wall_mass_class": "medium",
        "roof_insulation_thickness": 0.05,
        "wall_insulation_thickness": 0.025,
        "wwr": 0.15,
        "shading_depth": 0.5,
        "roof_solar_absorptance": 0.4,
    }
    bom = generate_priced_bom(
        building_type=proj["building_type"],
        design_variables=latest_params,
        unit_prices=opts.unit_prices,
        city=proj["city"],
    )
    annual_kwh = calculate_simplified_annual_kwh(
        u_value=opts.u_value,
        area_m2=20.0 if proj["building_type"] == "shelter_v1" else 59.0,
        heating_degree_days=opts.heating_degree_days,
        cooling_degree_days=opts.cooling_degree_days,
    )
    energy_cost = calculate_annual_energy_cost(
        heating_kwh=annual_kwh["heating_kwh"],
        cooling_kwh=annual_kwh["cooling_kwh"],
        tariff_per_kwh=opts.tariff_per_kwh,
    )
    lifecycle = None
    if bom["status"] == "AVAILABLE" and energy_cost["status"] == "AVAILABLE":
        lifecycle = calculate_lifecycle_cost_25yr(
            initial_construction_cost=bom["total_bom_cost"],
            annual_energy_cost_year1=energy_cost["annual_energy_cost"],
        )

    carbon = calculate_carbon_emissions_and_savings(annual_kwh=annual_kwh["total_annual_kwh"])

    return {
        "report_version": "1.0",
        "generated_at": utc_now_iso(),
        "estimate_label": ESTIMATE_LABEL,
        "project": proj,
        "designs_count": len(designs),
        "designs": designs,
        "jobs_count": len(jobs),
        "latest_job": jobs[0] if jobs else None,
        "financial_summary": {
            "bom": bom,
            "annual_energy": annual_kwh,
            "annual_energy_cost": energy_cost,
            "lifecycle_25yr": lifecycle,
            "carbon": carbon,
        },
        "notes": [
            "Simplified degree-day and unit-price calculations are labeled 'simplified estimate'.",
            "ML comfort model status: experimental, macro-F1 about 0.47.",
            "Cost fields remain UNAVAILABLE unless explicit unit_prices and tariff_per_kwh are supplied (Decision D-025).",
        ],
    }


@router.get("/reports/project/{project_id}", dependencies=[Depends(enforce_rate_limit)])
def get_project_report(
    project_id: int,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    with get_connection() as conn:
        return _build_project_report(conn, project_id, current_user["id"], ReportOptionsRequest())


@router.post("/reports/project/{project_id}", dependencies=[Depends(enforce_rate_limit)])
def generate_project_report(
    project_id: int,
    req: ReportOptionsRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    with get_connection() as conn:
        return _build_project_report(conn, project_id, current_user["id"], req)
