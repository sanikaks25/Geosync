import io
import json
import pytest
from fastapi.testclient import TestClient

def test_vertical_slice_end_to_end(client: TestClient):
    """
    Vertical slice gate test required by Blueprint Section 19.1:
    login -> upload synthetic GeoJSON -> inspect and validate -> store normalized features
    -> query map features -> search the same records -> show a computed quality report.
    """
    # 1. Login as Administrator
    res_login = client.post("/api/v1/auth/login", json={
        "email": "admin@geosync.local",
        "password": "GeoSyncAdmin2026!"
    })
    assert res_login.status_code == 200
    token = res_login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 2. Create Dataset Metadata
    res_ds = client.post("/api/v1/datasets", json={
        "name": "Ward 04 Cadastral Survey Alpha",
        "source_name": "Survey Authority Alpha",
        "data_type": "cadastral_parcels",
        "source_crs": "EPSG:4326",
        "target_crs": "EPSG:4326"
    }, headers=headers)
    assert res_ds.status_code == 201
    dataset_id = res_ds.json()["id"]

    # 3. Upload Synthetic GeoJSON
    synthetic_geojson = {
        "type": "FeatureCollection",
        "features": [
            {
                "type": "Feature",
                "properties": {
                    "parcel_id": "ALPHA-001",
                    "label": "Alpha Commercial Tower Plot",
                    "use_type": "Commercial",
                    "area_sqm": 1250.0,
                    "address": "400 Alpha Way, Ward 04"
                },
                "geometry": {
                    "type": "Polygon",
                    "coordinates": [[
                        [72.8751, 19.0741],
                        [72.8759, 19.0741],
                        [72.8759, 19.0748],
                        [72.8751, 19.0748],
                        [72.8751, 19.0741]
                    ]]
                }
            }
        ]
    }
    file_bytes = json.dumps(synthetic_geojson).encode("utf-8")
    files = {"file": ("alpha_parcels.geojson", io.BytesIO(file_bytes), "application/geo+json")}

    res_upload = client.post(f"/api/v1/datasets/{dataset_id}/uploads", files=files, headers=headers)
    assert res_upload.status_code == 200
    upload_data = res_upload.json()
    assert upload_data["dataset_id"] == dataset_id
    assert upload_data["status"] == "needs_mapping"

    # 4. Save Field Mapping
    res_map = client.post(f"/api/v1/datasets/{dataset_id}/field-mapping", json={
        "mapping_json": {
            "parcel_id": "parcel_code",
            "label": "display_label",
            "use_type": "land_use",
            "area_sqm": "reported_area",
            "address": "address_text"
        }
    }, headers=headers)
    assert res_map.status_code == 200

    # 5. Process & Publish to PostGIS / Canonical Tables
    res_proc = client.post(f"/api/v1/datasets/{dataset_id}/process", headers=headers)
    assert res_proc.status_code == 202
    proc_data = res_proc.json()
    assert proc_data["status"] in ["succeeded", "succeeded_with_warnings"]
    assert proc_data["counts"]["valid"] >= 1

    # 6. Show on Map (Query features in spatial extent)
    res_map_feat = client.get(
        "/api/v1/map/features?min_lon=72.875&min_lat=19.074&max_lon=72.876&max_lat=19.075",
        headers=headers
    )
    assert res_map_feat.status_code == 200
    features = res_map_feat.json()["features"]
    assert len(features) > 0
    alpha_feat = next((f for f in features if f["properties"].get("parcel_code") == "ALPHA-001"), None)
    assert alpha_feat is not None
    assert alpha_feat["properties"]["display_label"] == "Alpha Commercial Tower Plot"

    # 7. Search the Same Record in Records API
    res_search = client.get("/api/v1/records/parcels?search=ALPHA-001", headers=headers)
    assert res_search.status_code == 200
    items = res_search.json()["items"]
    assert len(items) == 1
    assert items[0]["parcel_code"] == "ALPHA-001"
    assert items[0]["land_use"] == "Commercial"

    # 8. Show Computed Quality Report
    res_rep = client.get("/api/v1/reports/quality", headers=headers)
    assert res_rep.status_code == 200
    rep = res_rep.json()
    assert rep["summary"]["total_parcels"] >= 1
    assert rep["summary"]["geometry_validity_percent"] > 0
