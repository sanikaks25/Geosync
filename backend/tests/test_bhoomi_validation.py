import io
import pytest
from fastapi.testclient import TestClient

from app.services.bhoomi.extractor import parse_rtc_deterministically, parse_extent_to_sqm
from app.services.bhoomi.comparator import compare_bhoomi_record, normalize_survey_number
from app.schemas.bhoomi import RtcDocumentData

def get_auth_token(client: TestClient, email: str, password: str) -> str:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, f"Login failed: {res.text}"
    return res.json()["access_token"]

def test_extent_to_sqm_conversion():
    # 1. Acres-Guntas-Annas format (2 Acres, 10 Guntas)
    # 2 Acres = 80 Guntas + 10 = 90 Guntas * 101.1715 = 9105.44 sqm
    acres, guntas, sqm = parse_extent_to_sqm("2-10-0")
    assert acres == 2.0
    assert guntas == 10.0
    assert round(sqm, 1) == 9105.4

    # 2. Text words format
    ac2, gn2, sqm2 = parse_extent_to_sqm("0 Acres 8 Guntas")
    assert ac2 == 0.0
    assert gn2 == 8.0
    assert round(sqm2, 1) == 809.4

    # 3. Normalized survey number
    assert normalize_survey_number("Sy. 45/1") == "45/1"
    assert normalize_survey_number("Plot 005") == "5"

def test_deterministic_parser_bilingual():
    # Sample Karnataka RTC text excerpt
    sample_rtc = """
    GOVERNMENT OF KARNATAKA - REVENUE DEPARTMENT
    FORM NO. 16 (RECORD OF RIGHTS, TENANCY AND CROPS - RTC)
    District (ಜಿಲ್ಲೆ): Bengaluru Urban
    Taluk (ತಾಲೂಕು): Bengaluru North
    Hobli (ಹೋಬಳಿ): Kasaba
    Village (ಗ್ರಾಮ): Ward-04
    Survey No (ಸರ್ವೆ ನಂ): 45/1
    Hissa No (ಹಿಸ್ಸಾ ನಂ): 1
    Total Extent (ಒಟ್ಟು ವಿಸ್ತೀರ್ಣ): 2-10-0
    Land Classification (ಜಮೀನಿನ ವಿವರ): Dry (Kushki)
    Year / Period (ಅವಧಿ): 2025-2026
    Khata No: 1042
    """
    data = parse_rtc_deterministically(sample_rtc)
    assert data.district == "Bengaluru Urban"
    assert data.taluk == "Bengaluru North"
    assert data.hobli == "Kasaba"
    assert data.village == "Ward-04"
    assert data.survey_number == "45"
    assert data.hissa_number == "1"
    assert data.extent_acres == 2.0
    assert data.extent_guntas == 10.0
    assert data.extent_sqm is not None
    assert "Dry" in (data.land_classification or "")
    assert data.record_date == "2025-2026"
    assert data.khata_number == "1042"
    assert data.fields_status["district"] == "verified"

def test_bhoomi_status_and_fixtures(client: TestClient):
    token = get_auth_token(client, "admin@geosync.local", "GeoSyncAdmin2026!")
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Status endpoint
    res_status = client.get("/api/v1/bhoomi/status", headers=headers)
    assert res_status.status_code == 200
    status_data = res_status.json()
    assert "official_api_available" in status_data
    assert "ai_provider_configured" in status_data
    assert ".pdf" in status_data["supported_formats"]

    # 2. Demo fixtures endpoint
    res_fix = client.get("/api/v1/bhoomi/demo-fixtures", headers=headers)
    assert res_fix.status_code == 200
    fixtures = res_fix.json()
    assert len(fixtures) >= 3
    assert fixtures[0]["id"] == "fixture-match-01"

def test_bhoomi_comparison_rules_and_lifecycle(client: TestClient):
    token = get_auth_token(client, "officer@geosync.local", "GeoSyncOfficer2026!")
    headers = {"Authorization": f"Bearer {token}"}

    # Retrieve an existing parcel
    parcels_res = client.get("/api/v1/records/parcels?page_size=1", headers=headers)
    assert parcels_res.status_code == 200
    parcels = parcels_res.json()["items"]
    assert len(parcels) > 0
    test_parcel = parcels[0]
    parcel_id = test_parcel["id"]
    parcel_code = test_parcel["parcel_code"] or "W04-P001"

    # Scenario 1: Perfect Match
    rtc_match = RtcDocumentData(
        district="Bengaluru Urban",
        taluk="Bengaluru North",
        hobli="Kasaba",
        village="Ward-04",
        survey_number=parcel_code,
        hissa_number="1",
        extent_raw="0-08-0",
        extent_acres=0.2,
        extent_guntas=8.0,
        extent_sqm=test_parcel.get("reported_area") or 809.4,
        land_classification=test_parcel.get("land_use") or "Residential",
        record_date="2025-2026",
    )

    req_match = {
        "parcel_id": parcel_id,
        "rtc_data": rtc_match.model_dump(),
        "source_filename": "demo_matching_rtc.pdf",
        "source_type": "demo_fixture",
        "notes": "Automated matching test run"
    }

    res_comp1 = client.post("/api/v1/bhoomi/compare", json=req_match, headers=headers)
    assert res_comp1.status_code == 200, f"Compare failed: {res_comp1.text}"
    val_data = res_comp1.json()
    assert val_data["overall_status"] == "MATCHED — DOCUMENT-BASED COMPARISON"
    assert val_data["is_official_source"] is False
    assert len(val_data["field_comparisons"]) > 0
    assert val_data["spatial_validation"]["is_valid_geometry"] is True
    val_id = val_data["id"]

    # Scenario 2: Deliberate Mismatch (Conflicting survey number and area)
    rtc_mismatch = RtcDocumentData(
        district="Bengaluru Urban",
        taluk="Bengaluru North",
        village="Ward-04",
        survey_number="NON_EXISTENT_SURVEY_999",
        extent_sqm=999999.0,
        land_classification="Industrial",
    )
    req_mismatch = {
        "parcel_id": parcel_id,
        "rtc_data": rtc_mismatch.model_dump(),
        "source_filename": "deliberate_mismatch.pdf",
        "source_type": "demo_fixture",
    }
    res_comp2 = client.post("/api/v1/bhoomi/compare", json=req_mismatch, headers=headers)
    assert res_comp2.status_code == 200
    val_data2 = res_comp2.json()
    assert val_data2["overall_status"] == "MISMATCH FOUND"

    # Scenario 3: Validation history and inspection
    hist_res = client.get("/api/v1/bhoomi/validations", headers=headers)
    assert hist_res.status_code == 200
    assert hist_res.json()["total"] >= 2

    # Fetch specific validation report
    detail_res = client.get(f"/api/v1/bhoomi/validations/{val_id}", headers=headers)
    assert detail_res.status_code == 200
    assert detail_res.json()["id"] == val_id

    # Export report CSV
    export_res = client.get(f"/api/v1/bhoomi/validations/{val_id}/export", headers=headers)
    assert export_res.status_code == 200
    assert "GeoSync - Bhoomi Land Record Validation Report" in export_res.text
    assert "text/csv" in export_res.headers["content-type"]

def test_bhoomi_file_upload_validation(client: TestClient):
    token = get_auth_token(client, "officer@geosync.local", "GeoSyncOfficer2026!")
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Reject invalid file extension (.exe)
    invalid_file = io.BytesIO(b"binary content")
    res_bad_ext = client.post(
        "/api/v1/bhoomi/upload-rtc",
        files={"file": ("malicious.exe", invalid_file, "application/octet-stream")},
        headers=headers
    )
    assert res_bad_ext.status_code == 400
    assert "Invalid file extension" in res_bad_ext.json()["error"]["message"]

    # 2. Reject empty file
    empty_file = io.BytesIO(b"")
    res_empty = client.post(
        "/api/v1/bhoomi/upload-rtc",
        files={"file": ("empty.pdf", empty_file, "application/pdf")},
        headers=headers
    )
    assert res_empty.status_code == 400
    assert "empty" in res_empty.json()["error"]["message"]

    # 3. Reject invalid PDF content (doesn't start with %PDF)
    fake_pdf = io.BytesIO(b"This is not a real PDF file header")
    res_fake = client.post(
        "/api/v1/bhoomi/upload-rtc",
        files={"file": ("fake.pdf", fake_pdf, "application/pdf")},
        headers=headers
    )
    assert res_fake.status_code == 400
    assert "valid PDF" in res_fake.json()["error"]["message"]

def test_bhoomi_rbac_enforcement(client: TestClient):
    viewer_token = get_auth_token(client, "viewer@geosync.local", "GeoSyncViewer2026!")
    headers = {"Authorization": f"Bearer {viewer_token}"}

    # Viewer can view status and validation history
    res_view_status = client.get("/api/v1/bhoomi/status", headers=headers)
    assert res_view_status.status_code == 200

    res_view_history = client.get("/api/v1/bhoomi/validations", headers=headers)
    assert res_view_history.status_code == 200

    # Viewer CANNOT upload RTC document (requires edit/change permissions)
    fake_pdf = io.BytesIO(b"%PDF-1.4 test")
    res_upload_denied = client.post(
        "/api/v1/bhoomi/upload-rtc",
        files={"file": ("test.pdf", fake_pdf, "application/pdf")},
        headers=headers
    )
    assert res_upload_denied.status_code == 403
    assert "Permission denied" in res_upload_denied.json()["error"]["message"]

    # Viewer CANNOT trigger validation comparison
    res_compare_denied = client.post(
        "/api/v1/bhoomi/compare",
        json={"parcel_id": "dummy", "rtc_data": {}},
        headers=headers
    )
    assert res_compare_denied.status_code == 403
    assert "Permission denied" in res_compare_denied.json()["error"]["message"]
