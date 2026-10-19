"""
GeoSync End-to-End Geospatial Pipeline & User Workflow Verification
Tests all 10 workflow steps specified in the audit instructions.
"""
import json
import urllib.request
import urllib.parse
from pathlib import Path
import sys

BASE_URL = "http://127.0.0.1:8000/api/v1"
DATA_DIR = Path(__file__).resolve().parent.parent.parent / "data" / "sample"

def login(email, password):
    data = json.dumps({"email": email, "password": password}).encode("utf-8")
    req = urllib.request.Request(f"{BASE_URL}/auth/login", data=data, headers={"Content-Type": "application/json"})
    res = urllib.request.urlopen(req)
    return json.loads(res.read().decode("utf-8"))["access_token"]

def make_request(endpoint, method="GET", body=None, token=None, content_type="application/json"):
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if content_type:
        headers["Content-Type"] = content_type

    data = None
    if body is not None:
        if isinstance(body, (dict, list)):
            data = json.dumps(body).encode("utf-8")
        elif isinstance(body, bytes):
            data = body
        else:
            data = str(body).encode("utf-8")

    req = urllib.request.Request(f"{BASE_URL}{endpoint}", data=data, headers=headers, method=method)
    res = urllib.request.urlopen(req)
    resp_body = res.read()
    if res.headers.get("Content-Type", "").startswith("application/json"):
        return json.loads(resp_body.decode("utf-8")), res.status
    return resp_body, res.status

def upload_multipart_file(endpoint, file_path, token):
    boundary = "----GeoSyncBoundary7MA4YWxkTrZu0gW"
    with open(file_path, "rb") as f:
        file_bytes = f.read()

    filename = Path(file_path).name
    content_type = "application/geo+json" if filename.endswith(".geojson") else "text/csv"

    parts = [
        f"--{boundary}\r\n".encode("utf-8"),
        f'Content-Disposition: form-data; name="file"; filename="{filename}"\r\n'.encode("utf-8"),
        f"Content-Type: {content_type}\r\n\r\n".encode("utf-8"),
        file_bytes,
        b"\r\n",
        f"--{boundary}--\r\n".encode("utf-8"),
    ]
    body = b"".join(parts)

    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": f"multipart/form-data; boundary={boundary}",
    }
    req = urllib.request.Request(f"{BASE_URL}{endpoint}", data=body, headers=headers, method="POST")
    res = urllib.request.urlopen(req)
    return json.loads(res.read().decode("utf-8")), res.status

def run_pipeline_audit():
    print("=" * 70)
    print("GEOSYNC FINAL AUDIT: REAL GEOSPATIAL PIPELINE VERIFICATION")
    print("=" * 70)

    # Step 1: Login tokens for each role
    print("\n[Step 1] Authenticating roles...")
    admin_token = login("admin@geosync.local", "GeoSyncAdmin2026!")
    officer_token = login("officer@geosync.local", "GeoSyncOfficer2026!")
    analyst_token = login("analyst@geosync.local", "GeoSyncAnalyst2026!")
    surveyor_token = login("surveyor@geosync.local", "GeoSyncSurveyor2026!")
    viewer_token = login("viewer@geosync.local", "GeoSyncViewer2026!")
    print("  -> Administrator, Officer, Analyst, Surveyor, Viewer authenticated successfully.")

    # Step 2: Upload ward_04_cadastral_parcels.geojson
    print("\n[Step 2] Uploading & Processing 'ward_04_cadastral_parcels.geojson'...")
    geojson_file = DATA_DIR / "ward_04_cadastral_parcels.geojson"
    ds_payload = {
        "name": "Audit Cadastral Ingestion",
        "description": "Uploaded during end-to-end audit verification",
        "source_name": "Municipal Cadastral Authority",
        "data_type": "cadastral_parcels",
        "source_crs": "EPSG:4326",
        "target_crs": "EPSG:4326",
        "licence_note": "Audit demonstration fixture",
    }
    ds_resp, _ = make_request("/datasets", method="POST", body=ds_payload, token=analyst_token)
    cadastre_ds_id = ds_resp["id"]
    print(f"  -> Created dataset container (ID: {cadastre_ds_id})")

    upload_resp, status = upload_multipart_file(f"/datasets/{cadastre_ds_id}/uploads", geojson_file, analyst_token)
    print(f"  -> File uploaded & inspected (detected features: {upload_resp.get('total_features')}, CRS: {upload_resp.get('detected_crs')})")

    # Field mapping
    mapping = {
        "parcel_id": "parcel_id",
        "survey_number": "survey_number",
        "reported_area": "reported_area",
        "land_use": "land_use",
        "address": "address",
    }
    make_request(f"/datasets/{cadastre_ds_id}/field-mapping", method="POST", body={"mapping_json": mapping}, token=analyst_token)
    print("  -> Schema field mapping applied.")

    proc_resp, _ = make_request(f"/datasets/{cadastre_ds_id}/process", method="POST", token=analyst_token)
    print(f"  -> Ingestion processing complete! Job status: {proc_resp.get('status')}")

    # Step 3: Upload municipal_tax_registry.csv
    print("\n[Step 3] Uploading & Processing 'municipal_tax_registry.csv'...")
    csv_file = DATA_DIR / "municipal_tax_registry.csv"
    tax_payload = {
        "name": "Audit Tax Registry",
        "description": "Municipal property tax assessments for linkage audit",
        "source_name": "Municipal Revenue Department",
        "data_type": "property_records",
        "source_crs": "EPSG:4326",
        "target_crs": "EPSG:4326",
        "licence_note": "Audit demonstration fixture",
    }
    tax_ds, _ = make_request("/datasets", method="POST", body=tax_payload, token=analyst_token)
    tax_ds_id = tax_ds["id"]

    upload_tax, _ = upload_multipart_file(f"/datasets/{tax_ds_id}/uploads", csv_file, analyst_token)
    print(f"  -> CSV uploaded (columns: {upload_tax.get('column_names')})")

    tax_mapping = {
        "tax_record_id": "property_id",
        "parcel_ref": "parcel_ref",
        "owner_name": "owner_name",
        "assessed_value": "assessed_value",
        "property_address": "address",
    }
    make_request(f"/datasets/{tax_ds_id}/field-mapping", method="POST", body={"mapping_json": tax_mapping}, token=analyst_token)
    proc_tax, _ = make_request(f"/datasets/{tax_ds_id}/process", method="POST", token=analyst_token)
    print(f"  -> Tax registry processing complete! Job status: {proc_tax.get('status')}")

    # Step 4: Upload ward_04_conflicts_demo.geojson
    print("\n[Step 4] Uploading & Ingesting 'ward_04_conflicts_demo.geojson' (Conflict Fixture)...")
    conflict_file = DATA_DIR / "ward_04_conflicts_demo.geojson"
    conf_payload = {
        "name": "Audit Conflict Demo Dataset",
        "description": "Dataset containing boundary overlap and area mismatch for quality detection audit",
        "source_name": "Field Survey Office",
        "data_type": "cadastral_parcels",
        "source_crs": "EPSG:4326",
        "target_crs": "EPSG:4326",
        "licence_note": "Audit conflict test fixture",
    }
    conf_ds, _ = make_request("/datasets", method="POST", body=conf_payload, token=analyst_token)
    conf_ds_id = conf_ds["id"]

    upload_conf, _ = upload_multipart_file(f"/datasets/{conf_ds_id}/uploads", conflict_file, analyst_token)
    print(f"  -> Conflict dataset uploaded (features: {upload_conf.get('total_features')})")

    make_request(f"/datasets/{conf_ds_id}/field-mapping", method="POST", body={"mapping_json": mapping}, token=analyst_token)
    proc_conf, _ = make_request(f"/datasets/{conf_ds_id}/process", method="POST", token=analyst_token)
    print(f"  -> Conflict dataset processed. Ingestion job status: {proc_conf.get('status')}")

    # Step 5: Verify Persistence & Record Retrieval
    print("\n[Step 5] Verifying Data Persistence in Database...")
    parcels_resp, _ = make_request("/records/parcels?page=1&page_size=10", token=viewer_token)
    total_parcels = parcels_resp["total"]
    print(f"  -> Total persisted parcels queryable via API: {total_parcels}")
    assert total_parcels > 0, "Expected parcels to be stored and retrievable!"
    first_parcel = parcels_resp["items"][0]
    parcel_id = first_parcel["id"]
    print(f"  -> Sample Parcel: Code={first_parcel.get('parcel_code')}, Label={first_parcel.get('display_label')}, LandUse={first_parcel.get('land_use')}, ComputedArea={first_parcel.get('computed_area')} sqm")

    # Step 6: Map Extent Bounding-Box Query & Filtering
    print("\n[Step 6] Testing Map Extent Queries & Layer Inspection...")
    bbox_query = "?min_lon=72.87&min_lat=19.07&max_lon=72.89&max_lat=19.09&limit=100"
    map_features, _ = make_request(f"/map/features{bbox_query}", token=viewer_token)
    print(f"  -> Extent spatial filter returned {len(map_features.get('features', []))} GeoJSON features")
    assert len(map_features.get("features", [])) > 0, "Expected features within Ward 04 bounding box!"
    
    # Filter by land use
    res_features, _ = make_request(f"/map/features{bbox_query}&land_use=Commercial", token=viewer_token)
    print(f"  -> Land-use filter 'Commercial' returned {len(res_features.get('features', []))} features")

    # Step 7: Intelligent Matching Engine & Explainable Evidence
    print("\n[Step 7] Running Intelligent Matching Scan & Inspecting Evidence...")
    match_job_resp, _ = make_request("/matching/jobs", method="POST", token=analyst_token)
    print(f"  -> Scan executed: candidates generated = {match_job_resp.get('candidates_created')}")

    candidates_resp, _ = make_request("/matching/candidates?status_filter=pending", token=officer_token)
    print(f"  -> Total pending match candidates: {len(candidates_resp)}")
    assert len(candidates_resp) > 0, "Expected match candidates between parcels and tax records!"
    
    top_cand = candidates_resp[0]
    cand_id = top_cand["id"]
    evidence = top_cand.get("evidence") or {}
    print(f"  -> Top Candidate: Overall Confidence={top_cand.get('confidence_score')} ({top_cand.get('score_band')})")
    print(f"     Evidence Breakdown: Identifier Score={evidence.get('identifier_similarity')}, Address Score={evidence.get('address_similarity')}, Spatial IoU={evidence.get('spatial_iou')}")

    # Step 8: Human-in-the-loop Review of Uncertain Matches
    print("\n[Step 8] Testing Human Review Decision (Accept/Reject)...")
    decision_payload = {
        "decision": "accepted",
        "decision_note": "Verified by Land-Record Officer during end-to-end audit.",
    }
    dec_resp, _ = make_request(f"/matching/candidates/{cand_id}/decision", method="POST", body=decision_payload, token=officer_token)
    print(f"  -> Match candidate {cand_id[:8]} status updated to: '{dec_resp.get('status')}'")
    assert dec_resp.get("status") == "accepted"

    # Step 9: Data Quality Issue Tracking & Resolution
    print("\n[Step 9] Verifying Automated Quality Issue Detection & Resolution...")
    issues_resp, _ = make_request("/quality/issues", token=officer_token)
    print(f"  -> Total automated quality issues detected: {len(issues_resp)}")
    assert len(issues_resp) > 0, "Expected quality issues detected from conflict fixture!"

    issue_types = {i["issue_type"] for i in issues_resp}
    print(f"     Detected Issue Types: {list(issue_types)}")
    
    # Resolve an issue
    issue_to_resolve = issues_resp[0]
    iss_id = issue_to_resolve["id"]
    res_patch = {
        "status": "resolved",
        "resolution_note": "Boundary discrepancy marked resolved after surveyor ground-truth audit.",
    }
    resolved_issue, _ = make_request(f"/quality/issues/{iss_id}", method="PATCH", body=res_patch, token=officer_token)
    print(f"  -> Quality Issue {iss_id[:8]} updated to status: '{resolved_issue.get('status')}'")
    assert resolved_issue.get("status") == "resolved"

    # Step 10: Change Proposal Workflow (Surveyor -> Officer)
    print("\n[Step 10] Testing Change Proposal Submission & Approval Workflow...")
    prop_payload = {
        "canonical_type": "parcel",
        "canonical_id": parcel_id,
        "proposed_patch": {
            "display_label": "Plot 01, Block A (Updated Audit 2026)",
            "land_use": "Mixed",
        },
        "rationale": "Field survey revealed ground-floor commercial with residential upper floors.",
    }
    prop_resp, _ = make_request("/change-proposals", method="POST", body=prop_payload, token=surveyor_token)
    prop_id = prop_resp["id"]
    print(f"  -> Change Proposal submitted by Surveyor (ID: {prop_id}, status: {prop_resp.get('status')})")

    # Approve proposal as Officer
    approval_payload = {
        "decision": "approved",
        "review_note": "Approved by Land-Record Officer following site inspection report.",
    }
    appr_resp, _ = make_request(f"/change-proposals/{prop_id}/decision", method="POST", body=approval_payload, token=officer_token)
    print(f"  -> Proposal reviewed and decided: '{appr_resp.get('status')}'")
    assert appr_resp.get("status") == "approved"

    # Verify parcel updated and version recorded
    updated_p, _ = make_request(f"/records/parcels/{parcel_id}", token=viewer_token)
    print(f"  -> Verified Parcel after proposal: Label='{updated_p.get('display_label')}', LandUse='{updated_p.get('land_use')}'")
    assert updated_p.get("land_use") == "Mixed"

    versions, _ = make_request(f"/records/parcels/{parcel_id}/versions", token=viewer_token)
    print(f"  -> Version history count for parcel: {len(versions)} (latest version {versions[0].get('version_number') if versions else 'none'})")
    assert len(versions) >= 2, "Expected version history tracking!"

    # Step 11: Export Generation and Download Content Validation
    print("\n[Step 11] Generating & Validating GeoJSON & CSV Exports...")
    # GeoJSON
    exp_geo, _ = make_request("/exports", method="POST", body={"format": "geojson"}, token=analyst_token)
    exp_geo_id = exp_geo["id"]
    geo_bytes, _ = make_request(f"/exports/{exp_geo_id}/download", token=analyst_token)
    geo_data = json.loads(geo_bytes.decode("utf-8"))
    print(f"  -> Downloaded GeoJSON FeatureCollection: {len(geo_data.get('features', []))} features verified")
    assert len(geo_data.get("features", [])) >= total_parcels

    # CSV
    exp_csv, _ = make_request("/exports", method="POST", body={"format": "csv"}, token=analyst_token)
    exp_csv_id = exp_csv["id"]
    csv_bytes, _ = make_request(f"/exports/{exp_csv_id}/download", token=analyst_token)
    csv_lines = csv_bytes.decode("utf-8").strip().split("\n")
    print(f"  -> Downloaded CSV table: {len(csv_lines)} lines (Header: {csv_lines[0]})")
    assert len(csv_lines) >= total_parcels + 1

    # Step 12: Audit Trail Verification
    print("\n[Step 12] Inspecting Governance Audit Trail as Administrator...")
    audit_logs, _ = make_request("/admin/audit-events?limit=20", token=admin_token)
    print(f"  -> Retrieved {len(audit_logs)} recent audit events")
    recent_actions = [a["action"] for a in audit_logs[:5]]
    print(f"     Latest actions recorded: {recent_actions}")
    assert any("change:approved" in a for a in recent_actions), "Expected proposal approval audit event!"

    print("\n" + "=" * 70)
    print("ALL 12 REAL GEOSPATIAL PIPELINE AUDIT STEPS PASSED SUCCESSFULLY!")
    print("=" * 70)

if __name__ == "__main__":
    try:
        run_pipeline_audit()
    except Exception as e:
        print(f"\n[FATAL AUDIT FAILURE]: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
