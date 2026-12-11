"""
tests/test_workspace_api.py

End-to-end tests covering:
1. SQLite database schema (users, projects, designs, simulation_jobs)
2. Authentication (/auth/register, /auth/login, /auth/token)
3. Projects CRUD (/projects)
4. Simulation job status tracking (queued, running, done, failed)
5. Save and retrieve designs (/designs)
6. Structured JSON report endpoint (/reports/project/{id})
7. API security: input validation, rate limiting, no hardcoded secrets
"""

import sqlite3

from fastapi.testclient import TestClient

from api.db import init_db
from api.main import app
from api.security import rate_limiter


def test_workspace_end_to_end_and_security(tmp_path, monkeypatch):
    db_file = tmp_path / "workspace_test.db"
    monkeypatch.setenv("CLIMATECOMPASS_DB_PATH", str(db_file))
    monkeypatch.setenv("CLIMATECOMPASS_AUTH_SECRET", "ephemeral-test-signing-key-not-in-source")
    monkeypatch.setenv("CLIMATECOMPASS_RATE_LIMIT", "1000")
    rate_limiter.reset()

    # 1. Database schema verification
    init_db(str(db_file))
    with sqlite3.connect(str(db_file)) as conn:
        tables = {
            row[0]
            for row in conn.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
        }
    assert {"users", "projects", "designs", "simulation_jobs"}.issubset(tables)

    with TestClient(app) as client:
        # 2. Authentication: register, duplicate rejection, login, token check
        r_reg = client.post(
            "/api/v1/auth/register",
            json={"email": "Architect@Example.com", "full_name": "Asha Rao", "password": "strong_password_123"},
        )
        assert r_reg.status_code == 201
        token_a = r_reg.json()["access_token"]
        headers_a = {"Authorization": f"Bearer {token_a}"}

        # Duplicate email rejected
        r_dup = client.post(
            "/api/v1/auth/register",
            json={"email": "architect@example.com", "full_name": "Dup", "password": "strong_password_123"},
        )
        assert r_dup.status_code == 409

        # Wrong password rejected
        r_bad_login = client.post(
            "/api/v1/auth/login",
            json={"email": "architect@example.com", "password": "wrong"},
        )
        assert r_bad_login.status_code == 401

        # Token endpoint returns bearer token & verifies current user
        r_tok = client.post(
            "/api/v1/auth/token",
            json={"email": "architect@example.com", "password": "strong_password_123"},
        )
        assert r_tok.status_code == 200
        assert r_tok.json()["token_type"] == "bearer"

        r_me = client.get("/api/v1/auth/token", headers=headers_a)
        assert r_me.status_code == 200
        assert r_me.json()["user"]["email"] == "architect@example.com"

        # Unauthenticated project access blocked
        assert client.get("/api/v1/projects").status_code == 401

        # 3. Projects CRUD + cross-user isolation
        r_proj = client.post(
            "/api/v1/projects",
            headers=headers_a,
            json={"name": "Jodhpur Passive Shelter", "city": "Jodhpur", "building_type": "shelter_v1"},
        )
        assert r_proj.status_code == 201
        project_id = r_proj.json()["project"]["id"]

        assert len(client.get("/api/v1/projects", headers=headers_a).json()["projects"]) == 1
        assert client.get(f"/api/v1/projects/{project_id}", headers=headers_a).status_code == 200

        # Second user cannot access user A's project
        r_reg_b = client.post(
            "/api/v1/auth/register",
            json={"email": "other@example.com", "full_name": "Other User", "password": "other_password_123"},
        )
        headers_b = {"Authorization": f"Bearer {r_reg_b.json()['access_token']}"}
        assert client.get(f"/api/v1/projects/{project_id}", headers=headers_b).status_code == 403

        # 5. Save and retrieve designs
        r_des = client.post(
            "/api/v1/designs",
            headers=headers_a,
            json={
                "project_id": project_id,
                "name": "Cool Roof Envelope",
                "parameters": {
                    "wall_mass_class": "medium",
                    "roof_insulation_thickness": 0.10,
                    "wall_insulation_thickness": 0.05,
                    "wwr": 0.15,
                    "shading_depth": 0.6,
                    "roof_solar_absorptance": 0.35,
                },
                "metrics": {"note": "simplified estimate"},
                "is_simplified_estimate": True,
            },
        )
        assert r_des.status_code == 201
        design_id = r_des.json()["design"]["id"]
        assert client.get(f"/api/v1/designs/{design_id}", headers=headers_a).json()["design"]["name"] == "Cool Roof Envelope"

        # 4. Simulation job status tracking: queued -> done (precomputed/simplified) AND failed (live EP missing)
        r_queued = client.post(
            "/api/v1/jobs",
            headers=headers_a,
            json={
                "project_id": project_id,
                "design_id": design_id,
                "mode": "precomputed_or_simplified",
                "auto_execute": False,
                "u_value": 0.45,
                "area_m2": 20.0,
                "heating_degree_days": 120.0,
                "cooling_degree_days": 1500.0,
            },
        )
        assert r_queued.status_code == 201
        job_id = r_queued.json()["job"]["id"]
        assert r_queued.json()["job"]["status"] == "queued"

        r_run = client.post(f"/api/v1/jobs/{job_id}/run", headers=headers_a)
        assert r_run.status_code == 200
        assert r_run.json()["job"]["status"] == "done"
        assert r_run.json()["job"]["result"]["estimate_label"] == "simplified estimate"

        r_live_fail = client.post(
            "/api/v1/jobs",
            headers=headers_a,
            json={"project_id": project_id, "mode": "energyplus_live", "auto_execute": True},
        )
        assert r_live_fail.status_code == 201
        assert r_live_fail.json()["job"]["status"] == "failed"
        assert "not found" in r_live_fail.json()["job"]["error_message"].lower()

        # 6. Structured report JSON generation (null-gated default vs caller-supplied tariff)
        r_rep_null = client.get(f"/api/v1/reports/project/{project_id}", headers=headers_a)
        assert r_rep_null.status_code == 200
        rep_null = r_rep_null.json()
        assert rep_null["estimate_label"] == "simplified estimate"
        assert rep_null["designs_count"] == 1
        assert rep_null["financial_summary"]["bom"]["status"] == "UNAVAILABLE"

        r_rep_priced = client.post(
            f"/api/v1/reports/project/{project_id}",
            headers=headers_a,
            json={
                "tariff_per_kwh": 8.0,
                "unit_prices": {
                    item["item_id"]: 150.0 for item in rep_null["financial_summary"]["bom"]["items"]
                },
            },
        )
        assert r_rep_priced.status_code == 200
        rep_priced = r_rep_priced.json()
        assert rep_priced["financial_summary"]["bom"]["status"] == "AVAILABLE"
        assert rep_priced["financial_summary"]["lifecycle_25yr"]["years"] == 25
        assert rep_priced["financial_summary"]["carbon"]["emission_factor_kg_co2_per_kwh"] == 0.82

        # Delete project cascades cleanly
        assert client.delete(f"/api/v1/projects/{project_id}", headers=headers_a).status_code == 200
        assert client.get(f"/api/v1/projects/{project_id}", headers=headers_a).status_code == 404

        # 7. API Security: validation & rate limiting
        r_bad_city = client.post(
            "/api/v1/projects",
            headers=headers_a,
            json={"name": "Invalid", "city": "Atlantis", "building_type": "shelter_v1"},
        )
        assert r_bad_city.status_code == 422

        monkeypatch.setenv("CLIMATECOMPASS_RATE_LIMIT", "2")
        rate_limiter.reset()
        assert client.get("/api/v1/projects", headers=headers_a).status_code == 200
        assert client.get("/api/v1/projects", headers=headers_a).status_code == 200
        assert client.get("/api/v1/projects", headers=headers_a).status_code == 429
