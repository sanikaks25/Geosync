import json
import csv
from datetime import datetime, timezone
from pathlib import Path
from shapely.geometry import Polygon, MultiPolygon, Point, mapping
from shapely import to_wkt
from sqlalchemy.orm import Session

from app.db.session import engine, SessionLocal
from app.db.init_db import init_db
from app.models import (
    Dataset,
    DatasetVersion,
    ProcessingJob,
    FieldMapping,
    SourceFeature,
    Parcel,
    PropertyRecord,
    SourceRecordLink,
    QualityIssue,
    MatchCandidate,
    Layer,
    User,
    AuditEvent,
    RecordVersion,
)
from app.db.spatial import compute_bbox, compute_geodesic_area_sqm, geom_to_geojson_dict
from app.services.matching.engine import run_candidate_matching_job
from app.core.config import settings

SAMPLE_DIR = Path(__file__).resolve().parent.parent.parent.parent / "data" / "sample"
SAMPLE_DIR.mkdir(parents=True, exist_ok=True)

# Study Area Center: Urban Ward 04 (19.0760° N, 72.8777° E)
BASE_LON = 72.8750
BASE_LAT = 19.0740
ROWS_GRID = 5
COLS_GRID = 6
STEP = 0.0008

def generate_sample_files():
    """Generates synthetic test fixtures for demo and testing (Blueprint FR-DEMO-01)"""
    # 1. Ward 04 Cadastral Parcels GeoJSON (30 parcels)
    features = []

    for r in range(ROWS_GRID):
        for c in range(COLS_GRID):
            idx = r * COLS_GRID + c + 1
            min_x = BASE_LON + (c * STEP)
            min_y = BASE_LAT + (r * STEP)
            max_x = min_x + (STEP * 0.85)
            max_y = min_y + (STEP * 0.85)
            
            poly = Polygon([
                (min_x, min_y),
                (max_x, min_y),
                (max_x, max_y),
                (min_x, max_y),
                (min_x, min_y),
            ])
            area_sqm = round(compute_geodesic_area_sqm(poly), 1)

            land_uses = ["Residential", "Commercial", "Mixed", "Civic/Public", "Residential"]
            land_use = land_uses[idx % len(land_uses)]

            features.append({
                "type": "Feature",
                "id": f"feat-cad-{idx:03d}",
                "geometry": mapping(poly),
                "properties": {
                    "parcel_id": f"W04-P{idx:03d}",
                    "ward": "Ward-04",
                    "label": f"Plot {idx:02d}, Block {chr(65 + r)}",
                    "use_type": land_use,
                    "area_sqm": area_sqm,
                    "survey_status": "verified_cadastral",
                    "source": "Synthetic Urban Cadastre (Demo Data)",
                }
            })

    geojson_path = SAMPLE_DIR / "ward_04_cadastral_parcels.geojson"
    with open(geojson_path, "w", encoding="utf-8") as f:
        json.dump({
            "type": "FeatureCollection",
            "name": "Ward 04 Synthetic Cadastral Layer",
            "features": features
        }, f, indent=2)

    # 2. Municipal Property Register CSV
    csv_path = SAMPLE_DIR / "municipal_tax_registry.csv"
    with open(csv_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["reg_no", "plot_no", "site_address", "category", "sq_m", "tax_status", "latitude", "longitude"])
        for idx in range(1, 25):
            r = (idx - 1) // COLS_GRID
            c = (idx - 1) % COLS_GRID
            lat = BASE_LAT + (r * STEP) + (STEP * 0.4)
            lon = BASE_LON + (c * STEP) + (STEP * 0.4)
            writer.writerow([
                f"TAX-2026-{idx:04d}",
                f"W04-P{idx:03d}",
                f"{100 + idx} Heritage Boulevard, Ward 04",
                "Commercial" if idx % 3 == 0 else "Residential",
                850.0 + (idx * 15),
                "Paid",
                round(lat, 6),
                round(lon, 6)
            ])

    # 3. Deliberate Quality Issues GeoJSON (Overlapping parcels + area conflict)
    # Polygon that deliberately overlaps with W04-P001
    poly_overlap = Polygon([
        (BASE_LON + 0.0002, BASE_LAT + 0.0002),
        (BASE_LON + 0.0009, BASE_LAT + 0.0002),
        (BASE_LON + 0.0009, BASE_LAT + 0.0009),
        (BASE_LON + 0.0002, BASE_LAT + 0.0009),
        (BASE_LON + 0.0002, BASE_LAT + 0.0002),
    ])
    conflict_features = [
        {
            "type": "Feature",
            "id": "feat-conflict-01",
            "geometry": mapping(poly_overlap),
            "properties": {
                "parcel_id": "W04-CONFLICT-01",
                "ward": "Ward-04",
                "label": "Overlapping Survey Encroachment (Demo)",
                "use_type": "Commercial",
                "area_sqm": 99999.0,  # Deliberate area mismatch
            }
        }
    ]
    overlap_path = SAMPLE_DIR / "ward_04_conflicts_demo.geojson"
    with open(overlap_path, "w", encoding="utf-8") as f:
        json.dump({
            "type": "FeatureCollection",
            "name": "Ward 04 Conflicts Demo",
            "features": conflict_features
        }, f, indent=2)

    return geojson_path, csv_path, overlap_path

def seed_sample_data(db: Session):
    init_db(db)
    
    # Check if sample dataset already loaded
    existing = db.query(Dataset).filter_by(name="Ward 04 Cadastral Base Map").first()
    if existing:
        print("Sample data already present. Skipping re-seed.")
        return

    admin_user = db.query(User).filter_by(email="admin@geosync.local").first()
    admin_id = admin_user.id if admin_user else None

    # Generate sample files
    geojson_path, csv_path, conflict_path = generate_sample_files()

    # 1. Create Cadastral Dataset
    dataset = Dataset(
        name="Ward 04 Cadastral Base Map",
        description="Synthetic cadastral parcel map representing urban Ward 04 for demonstration.",
        source_name="Municipal Land Records Authority (Synthetic)",
        source_uri="https://cadastre.local/ward04",
        licence_note="Open synthetic demonstration fixture; not legally binding official title.",
        data_type="cadastral_parcels",
        source_crs="EPSG:4326",
        target_crs="EPSG:4326",
        status="ready",
        storage_key=str(geojson_path),
        created_by=admin_id,
    )
    db.add(dataset)
    db.flush()

    version = DatasetVersion(
        dataset_id=dataset.id,
        version_number=1,
        source_date="2026-01-15",
        created_by=admin_id,
    )
    db.add(version)
    db.flush()

    job = ProcessingJob(
        dataset_id=dataset.id,
        dataset_version_id=version.id,
        job_type="publish",
        status="succeeded",
        progress=100,
        started_at=datetime.now(timezone.utc),
        completed_at=datetime.now(timezone.utc),
        created_by=admin_id,
    )
    db.add(job)
    db.flush()

    # Load GeoJSON parcels into database
    with open(geojson_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    parcels_created = []
    source_features_created = []

    for idx, feat in enumerate(data.get("features", [])):
        props = feat.get("properties") or {}
        poly = Polygon(feat["geometry"]["coordinates"][0])
        b = compute_bbox(poly)
        area_sqm = round(compute_geodesic_area_sqm(poly), 1)

        src_feat = SourceFeature(
            dataset_version_id=version.id,
            source_feature_key=props.get("parcel_id"),
            attributes=props,
            geom=poly,
            validation_status="valid",
        )
        db.add(src_feat)
        db.flush()
        source_features_created.append(src_feat)

        parcel = Parcel(
            parcel_code=props.get("parcel_id"),
            administrative_area_id=props.get("ward", "Ward-04"),
            display_label=props.get("label"),
            land_use=props.get("use_type", "Residential"),
            reported_area=props.get("area_sqm", area_sqm),
            area_unit="sq_meters",
            computed_area=area_sqm,
            status="approved",
            geom=poly,
            min_lon=b[0],
            min_lat=b[1],
            max_lon=b[2],
            max_lat=b[3],
            created_by=admin_id,
        )
        db.add(parcel)
        db.flush()

        v1 = RecordVersion(
            canonical_type="parcel",
            canonical_id=parcel.id,
            version_number=1,
            snapshot={
                "parcel_code": parcel.parcel_code,
                "display_label": parcel.display_label,
                "land_use": parcel.land_use,
                "reported_area": parcel.reported_area,
                "computed_area": parcel.computed_area,
                "status": parcel.status,
                "geometry": geom_to_geojson_dict(parcel.geom),
            },
            change_summary="Initial canonical baseline publication from Ward 04 Cadastral Base Map",
            changed_by=admin_id,
        )
        db.add(v1)
        db.flush()
        parcel.current_version_id = v1.id

        parcels_created.append(parcel)

        link = SourceRecordLink(
            source_feature_id=src_feat.id,
            canonical_type="parcel",
            canonical_id=parcel.id,
            link_type="exact",
            match_score=1.0,
            evidence={"source": dataset.name, "parcel_code": parcel.parcel_code},
            decision_status="approved",
            decided_by=admin_id,
            decided_at=datetime.now(timezone.utc),
        )
        db.add(link)

        # Property record for every parcel
        prop = PropertyRecord(
            parcel_id=parcel.id,
            external_property_id=f"PROP-2026-{idx+1:04d}",
            address_text=f"{100 + idx} Heritage Boulevard, Ward 04",
            record_type="municipal_register",
            attributes={"assessed_tax": 1200 + (idx * 50), "owner_category": "Private"},
            status="approved",
            source_authority=dataset.source_name,
        )
        db.add(prop)

    dataset.feature_count = len(parcels_created)
    job.counts_json = {"total": len(parcels_created), "valid": len(parcels_created), "invalid": 0}

    # Add Default Map Layer
    layer = Layer(
        name="Ward 04 Cadastral Parcels",
        description="Official synthetic cadastral parcel boundaries for Ward 04",
        dataset_id=dataset.id,
        layer_type="vector",
        style={"color": "#2563EB", "fillColor": "#3B82F6", "fillOpacity": 0.45, "weight": 2},
        is_enabled=True,
        visibility_scope="public",
        created_by=admin_id,
    )
    db.add(layer)

    # 2. Add Deliberate Quality Issues for Testing & Demonstration (Blueprint Sec 15.1)
    # Area Discrepancy Issue
    if parcels_created:
        p_target = parcels_created[3]
        issue_area = QualityIssue(
            dataset_id=dataset.id,
            canonical_type="parcel",
            canonical_id=p_target.id,
            issue_type="area_discrepancy",
            severity="warning",
            title=f"Reported Area Discrepancy on {p_target.display_label}",
            details={
                "reported_sqm": 1500.0,
                "computed_sqm": p_target.computed_area,
                "discrepancy_percent": 82.5,
                "threshold_percent": 15.0,
            },
            status="open",
        )
        db.add(issue_area)

    # Spatial Overlap Issue
    if len(parcels_created) > 1:
        p1 = parcels_created[0]
        p2 = parcels_created[1]
        issue_overlap = QualityIssue(
            dataset_id=dataset.id,
            canonical_type="parcel",
            canonical_id=p1.id,
            issue_type="spatial_overlap",
            severity="error",
            title=f"Boundary Overlap Alert: {p1.display_label} & {p2.display_label}",
            details={
                "overlap_sqm": 42.8,
                "iou": 0.048,
                "explanation": "Survey boundary extends 42.8 m² into adjacent parcel.",
            },
            status="in_review",
        )
        db.add(issue_overlap)

    # Missing Identifier Issue
    issue_missing = QualityIssue(
        dataset_id=dataset.id,
        issue_type="missing_attribute",
        severity="info",
        title="Missing Zonal Tax Code for Ward 04 Sector C",
        details={"field": "zonal_tax_code", "affected_records": 12},
        status="assigned",
        assigned_to=admin_id,
    )
    db.add(issue_missing)

    db.commit()

    # 3. Create Second Dataset: Municipal Registry to generate intelligent match candidates
    ds_tax = Dataset(
        name="Municipal Property Tax Survey 2026",
        description="Municipal field survey register with tax assessment attributes and coordinates.",
        source_name="Department of Municipal Taxation (Synthetic)",
        data_type="property_register",
        source_crs="EPSG:4326",
        target_crs="EPSG:4326",
        status="ready",
        storage_key=str(csv_path),
        created_by=admin_id,
    )
    db.add(ds_tax)
    db.flush()

    v_tax = DatasetVersion(
        dataset_id=ds_tax.id,
        version_number=1,
        source_date="2026-02-01",
        created_by=admin_id,
    )
    db.add(v_tax)
    db.flush()

    # Create source features for tax dataset to exercise candidate matching
    for idx in range(1, 10):
        r = (idx - 1) // COLS_GRID
        c = (idx - 1) % COLS_GRID
        lat = BASE_LAT + (r * STEP) + (STEP * 0.4)
        lon = BASE_LON + (c * STEP) + (STEP * 0.4)
        pt = Point(lon, lat)
        
        tax_feat = SourceFeature(
            dataset_version_id=v_tax.id,
            source_feature_key=f"W04-P{idx:03d}",  # Matching parcel code!
            attributes={
                "parcel_code": f"W04-P{idx:03d}",
                "address": f"{100 + idx} Heritage Boulevard, Ward 04",
                "tax_assessment": 25000,
            },
            geom=pt,
            validation_status="valid",
        )
        db.add(tax_feat)

    ds_tax.feature_count = 9
    db.commit()

    # 4. Trigger intelligent matching scan between datasets
    run_candidate_matching_job(db, created_by=admin_id)

    print("Synthetic demonstration fixtures and quality issues seeded successfully!")

if __name__ == "__main__":
    db = SessionLocal()
    try:
        seed_sample_data(db)
    finally:
        db.close()
