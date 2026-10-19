import json
import pytest
from fastapi.testclient import TestClient

def get_auth_token(client: TestClient, email: str, password: str) -> str:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, f"Login failed: {res.text}"
    return res.json()["access_token"]

def test_health_endpoints(client: TestClient):
    res_live = client.get("/api/v1/health/live")
    assert res_live.status_code == 200
    assert res_live.json()["status"] == "alive"

    res_ready = client.get("/api/v1/health/ready")
    assert res_ready.status_code == 200
    assert res_ready.json()["status"] == "ready"

def test_auth_login_and_me(client: TestClient):
    # 1. Invalid login
    res_fail = client.post("/api/v1/auth/login", json={"email": "admin@geosync.local", "password": "WrongPassword!"})
    assert res_fail.status_code == 401

    # 2. Valid admin login
    token = get_auth_token(client, "admin@geosync.local", "GeoSyncAdmin2026!")
    assert token

    # 3. Get /auth/me
    headers = {"Authorization": f"Bearer {token}"}
    res_me = client.get("/api/v1/auth/me", headers=headers)
    assert res_me.status_code == 200
    me_data = res_me.json()
    assert me_data["email"] == "admin@geosync.local"
    assert "Administrator" in me_data["roles"]
    assert "dataset:upload" in me_data["permissions"]

def test_rbac_server_enforcement(client: TestClient):
    # FR-AUTH-02 & Demo Scenario 54: Read-Only Viewer denied write access
    viewer_token = get_auth_token(client, "viewer@geosync.local", "GeoSyncViewer2026!")
    headers = {"Authorization": f"Bearer {viewer_token}"}

    # Viewer can view parcels
    res_view = client.get("/api/v1/records/parcels", headers=headers)
    assert res_view.status_code == 200

    # Viewer cannot create a dataset (requires dataset:upload)
    res_denied = client.post("/api/v1/datasets", json={
        "name": "Unauthorized Dataset",
        "source_name": "Test",
        "data_type": "cadastral_parcels"
    }, headers=headers)
    assert res_denied.status_code == 403
    assert "Permission denied" in res_denied.json()["error"]["message"]

    # Viewer cannot access admin users (requires user:manage)
    res_admin_denied = client.get("/api/v1/admin/users", headers=headers)
    assert res_admin_denied.status_code == 403

def test_dashboard_summary_computed(client: TestClient):
    token = get_auth_token(client, "admin@geosync.local", "GeoSyncAdmin2026!")
    headers = {"Authorization": f"Bearer {token}"}

    res = client.get("/api/v1/dashboard/summary", headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert data["total_parcels"] > 0
    assert data["total_datasets"] > 0
    assert "geometry_validity_percent" in data["quality_metrics"]
    assert len(data["recent_issues"]) > 0

def test_map_spatial_extent_query(client: TestClient):
    token = get_auth_token(client, "officer@geosync.local", "GeoSyncOfficer2026!")
    headers = {"Authorization": f"Bearer {token}"}

    # Query without bounds
    res_all = client.get("/api/v1/map/features", headers=headers)
    assert res_all.status_code == 200
    assert res_all.json()["type"] == "FeatureCollection"
    assert len(res_all.json()["features"]) > 0

    # Query with bounded extent covering study area
    res_bbox = client.get(
        "/api/v1/map/features?min_lon=72.87&min_lat=19.07&max_lon=72.89&max_lat=19.09",
        headers=headers
    )
    assert res_bbox.status_code == 200
    assert len(res_bbox.json()["features"]) > 0

def test_record_search_and_version_history(client: TestClient):
    token = get_auth_token(client, "officer@geosync.local", "GeoSyncOfficer2026!")
    headers = {"Authorization": f"Bearer {token}"}

    # Search by parcel code
    res_search = client.get("/api/v1/records/parcels?search=W04-P001", headers=headers)
    assert res_search.status_code == 200
    items = res_search.json()["items"]
    assert len(items) == 1
    parcel = items[0]
    parcel_id = parcel["id"]

    # Edit parcel display label
    res_update = client.patch(f"/api/v1/records/parcels/{parcel_id}", json={
        "display_label": "Plot 01 - Heritage Zone Approved",
        "land_use": "Commercial"
    }, headers=headers)
    assert res_update.status_code == 200
    assert res_update.json()["display_label"] == "Plot 01 - Heritage Zone Approved"

    # Verify version history
    res_versions = client.get(f"/api/v1/records/parcels/{parcel_id}/versions", headers=headers)
    assert res_versions.status_code == 200
    assert len(res_versions.json()) >= 1

def test_change_proposal_workflow(client: TestClient):
    # Surveyor submits proposal (change:submit)
    surveyor_token = get_auth_token(client, "surveyor@geosync.local", "GeoSyncSurveyor2026!")
    officer_token = get_auth_token(client, "officer@geosync.local", "GeoSyncOfficer2026!")

    # Find a parcel
    res_parcels = client.get("/api/v1/records/parcels", headers={"Authorization": f"Bearer {officer_token}"})
    p_id = res_parcels.json()["items"][0]["id"]

    # Submit proposal
    res_prop = client.post("/api/v1/change-proposals", json={
        "canonical_type": "parcel",
        "canonical_id": p_id,
        "proposed_patch": {"land_use": "Mixed", "display_label": "Surveyor Updated Plot"},
        "rationale": "Field survey revealed ground floor commercial conversion."
    }, headers={"Authorization": f"Bearer {surveyor_token}"})
    assert res_prop.status_code == 201
    prop_id = res_prop.json()["id"]

    # Officer approves proposal (change:review)
    res_dec = client.post(f"/api/v1/change-proposals/{prop_id}/decision", json={
        "decision": "approved",
        "decision_note": "Inspection confirmed mixed use occupancy."
    }, headers={"Authorization": f"Bearer {officer_token}"})
    assert res_dec.status_code == 200
    assert res_dec.json()["status"] == "approved"

    # Verify parcel updated
    res_updated_p = client.get(f"/api/v1/records/parcels/{p_id}", headers={"Authorization": f"Bearer {officer_token}"})
    assert res_updated_p.json()["land_use"] == "Mixed"

def test_intelligent_matching_evidence(client: TestClient):
    analyst_token = get_auth_token(client, "analyst@geosync.local", "GeoSyncAnalyst2026!")
    headers = {"Authorization": f"Bearer {analyst_token}"}

    # Queue matching scan job
    res_job = client.post("/api/v1/matching/jobs", headers=headers)
    assert res_job.status_code == 202

    # List match candidates
    res_cand = client.get("/api/v1/matching/candidates", headers=headers)
    assert res_cand.status_code == 200
    candidates = res_cand.json()
    assert len(candidates) > 0

    first = candidates[0]
    assert "score" in first
    assert "score_band" in first
    assert "evidence" in first
    assert "identifier" in first["evidence"]

    # Verify GIS Analyst is forbidden from approving/deciding matches (Blueprint Section 4)
    res_analyst_dec = client.post(f"/api/v1/matching/candidates/{first['id']}/decision", json={
        "decision": "accepted",
        "decision_note": "Analyst attempting approval"
    }, headers=headers)
    assert res_analyst_dec.status_code == 403

    # Land-Record Officer has matching:review permission
    officer_token = get_auth_token(client, "officer@geosync.local", "GeoSyncOfficer2026!")
    res_dec = client.post(f"/api/v1/matching/candidates/{first['id']}/decision", json={
        "decision": "accepted",
        "decision_note": "Verified parcel code matches tax ledger."
    }, headers={"Authorization": f"Bearer {officer_token}"})
    assert res_dec.status_code == 200
    assert res_dec.json()["status"] == "accepted"

def test_quality_issues_and_reports(client: TestClient):
    officer_token = get_auth_token(client, "officer@geosync.local", "GeoSyncOfficer2026!")
    headers = {"Authorization": f"Bearer {officer_token}"}

    # List quality issues
    res_issues = client.get("/api/v1/quality/issues", headers=headers)
    assert res_issues.status_code == 200
    issues = res_issues.json()
    assert len(issues) > 0

    # Resolve an issue
    issue_id = issues[0]["id"]
    res_res = client.patch(f"/api/v1/quality/issues/{issue_id}", json={
        "status": "resolved",
        "resolution_note": "Boundary adjusted and verified against survey peg."
    }, headers=headers)
    assert res_res.status_code == 200
    assert res_res.json()["status"] == "resolved"

    # Quality Report endpoint
    res_rep = client.get("/api/v1/reports/quality", headers=headers)
    assert res_rep.status_code == 200
    rep_data = res_rep.json()
    assert "summary" in rep_data
    assert "issues_by_severity" in rep_data

def test_export_geojson_and_csv(client: TestClient):
    officer_token = get_auth_token(client, "officer@geosync.local", "GeoSyncOfficer2026!")
    headers = {"Authorization": f"Bearer {officer_token}"}

    # Export to GeoJSON
    res_exp = client.post("/api/v1/exports", json={
        "format": "geojson",
        "filters": {"land_use": "Residential"}
    }, headers=headers)
    assert res_exp.status_code == 201
    exp_id = res_exp.json()["id"]

    # Download GeoJSON
    res_dl = client.get(f"/api/v1/exports/{exp_id}/download", headers=headers)
    assert res_dl.status_code == 200
    assert "FeatureCollection" in res_dl.text

    # Export to CSV
    res_csv = client.post("/api/v1/exports", json={"format": "csv"}, headers=headers)
    assert res_csv.status_code == 201
    csv_id = res_csv.json()["id"]

    res_csv_dl = client.get(f"/api/v1/exports/{csv_id}/download", headers=headers)
    assert res_csv_dl.status_code == 200
    assert "parcel_code" in res_csv_dl.text
