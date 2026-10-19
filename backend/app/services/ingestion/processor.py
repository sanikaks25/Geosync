import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional
import pandas as pd
import geopandas as gpd
from shapely.geometry import shape, Point, Polygon, MultiPolygon
from shapely import to_wkt
from sqlalchemy.orm import Session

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
    Layer,
    RecordVersion,
)
from app.db.spatial import compute_bbox, compute_geodesic_area_sqm, geom_to_geojson_dict
from app.services.geospatial.crs import reproject_geometry
from app.services.geospatial.validator import validate_geometry, check_area_discrepancy
from app.services.ingestion.mapping import infer_canonical_mapping, extract_record_from_row

def process_dataset_job(db: Session, job_id: str) -> ProcessingJob:
    job = db.query(ProcessingJob).filter_by(id=job_id).first()
    if not job:
        raise ValueError(f"Job {job_id} not found")

    dataset = db.query(Dataset).filter_by(id=job.dataset_id).first()
    version = db.query(DatasetVersion).filter_by(id=job.dataset_version_id).first()
    if not dataset or not version:
        job.status = "failed"
        job.error_summary = "Dataset or version record not found"
        db.commit()
        return job

    job.status = "running"
    job.started_at = datetime.now(timezone.utc)
    job.progress = 10
    db.commit()

    file_path = Path(dataset.storage_key) if dataset.storage_key else None
    if not file_path or not file_path.exists():
        job.status = "failed"
        job.error_summary = f"Dataset storage file missing at {file_path}"
        dataset.status = "failed"
        db.commit()
        return job

    # 1. Fetch or generate field mapping
    field_map_rec = (
        db.query(FieldMapping)
        .filter_by(dataset_version_id=version.id)
        .order_by(FieldMapping.created_at.desc())
        .first()
    )
    field_mapping = field_map_rec.mapping_json if field_map_rec else {}

    # 2. Parse file into rows and geometries
    raw_records: List[Dict[str, Any]] = []
    ext = file_path.suffix.lower()

    try:
        if ext in [".geojson", ".json"]:
            with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                data = json.load(f)
            features = data.get("features", [])
            for feat in features:
                props = feat.get("properties") or {}
                geom_raw = feat.get("geometry")
                geom = shape(geom_raw) if geom_raw else None
                raw_records.append({"props": props, "geom": geom})
        elif ext == ".csv":
            df = pd.read_csv(file_path)
            for _, row in df.iterrows():
                row_dict = row.to_dict()
                raw_records.append({"props": row_dict, "geom": None})
        elif ext in [".zip", ".gpkg"]:
            gdf = gpd.read_file(f"zip://{file_path.resolve()}" if ext == ".zip" else file_path)
            for _, row in gdf.iterrows():
                row_dict = row.drop("geometry").to_dict()
                raw_records.append({"props": row_dict, "geom": row.geometry})
    except Exception as e:
        job.status = "failed"
        job.error_summary = f"Failed to parse spatial dataset file: {str(e)}"
        dataset.status = "failed"
        db.commit()
        return job

    # If field mapping was empty, infer it now
    if not field_mapping and raw_records:
        field_mapping = infer_canonical_mapping(list(raw_records[0]["props"].keys()))
        fm = FieldMapping(
            dataset_version_id=version.id,
            mapping_json=field_mapping,
            created_by=job.created_by,
        )
        db.add(fm)
        db.commit()

    total_count = len(raw_records)
    valid_count = 0
    warning_count = 0
    invalid_count = 0
    quality_issues_created = 0

    seen_parcel_codes = set()
    source_crs = dataset.source_crs or "EPSG:4326"
    target_crs = dataset.target_crs or "EPSG:4326"

    job.progress = 30
    db.commit()

    for idx, item in enumerate(raw_records):
        props = item["props"]
        raw_geom = item["geom"]
        
        # Extract normalized record
        rec = extract_record_from_row(props, field_mapping, raw_geom)
        geom = rec.get("geometry")

        # Create SourceFeature
        source_feature = SourceFeature(
            dataset_version_id=version.id,
            source_feature_key=rec.get("parcel_code") or f"feat-{idx+1}",
            attributes=props,
            geom=geom,
            validation_status="valid",
        )
        db.add(source_feature)
        db.flush()

        # Geometry validation
        geom_val = validate_geometry(geom)
        if not geom_val.is_valid:
            invalid_count += 1
            source_feature.validation_status = geom_val.error_type or "invalid"
            
            # Create Quality Issue
            issue = QualityIssue(
                dataset_id=dataset.id,
                source_feature_id=source_feature.id,
                issue_type=geom_val.error_type or "invalid_geometry",
                severity="error",
                title=f"Invalid Geometry on {source_feature.source_feature_key}",
                details={"reason": geom_val.message, "feature_index": idx},
                status="open",
            )
            db.add(issue)
            quality_issues_created += 1
            continue

        # Coordinate Reprojection if source_crs != target_crs
        if geom and source_crs != target_crs:
            try:
                geom = reproject_geometry(geom, source_crs, target_crs)
            except Exception as e:
                invalid_count += 1
                source_feature.validation_status = "reprojection_failed"
                issue = QualityIssue(
                    dataset_id=dataset.id,
                    source_feature_id=source_feature.id,
                    issue_type="crs_mismatch",
                    severity="error",
                    title=f"Reprojection Failed: {source_feature.source_feature_key}",
                    details={"error": str(e), "source_crs": source_crs, "target_crs": target_crs},
                    status="open",
                )
                db.add(issue)
                quality_issues_created += 1
                continue

        # Check duplicate parcel code within dataset
        code = rec.get("parcel_code")
        if code:
            if code in seen_parcel_codes:
                warning_count += 1
                issue = QualityIssue(
                    dataset_id=dataset.id,
                    source_feature_id=source_feature.id,
                    issue_type="duplicate_identifier",
                    severity="warning",
                    title=f"Duplicate Parcel Code in Dataset: {code}",
                    details={"parcel_code": code, "row_index": idx},
                    status="open",
                )
                db.add(issue)
                quality_issues_created += 1
            else:
                seen_parcel_codes.add(code)

        # Check Area Discrepancy (reported area vs computed area)
        computed_sqm = None
        if geom:
            computed_sqm = round(compute_geodesic_area_sqm(geom), 2)
            area_check = check_area_discrepancy(geom, rec.get("reported_area"), rec.get("area_unit", "sq_meters"))
            if area_check:
                warning_count += 1
                issue = QualityIssue(
                    dataset_id=dataset.id,
                    source_feature_id=source_feature.id,
                    issue_type="area_discrepancy",
                    severity="warning",
                    title=f"Area Discrepancy on {rec['display_label']}",
                    details=area_check,
                    status="open",
                )
                db.add(issue)
                quality_issues_created += 1

        # Calculate bounding box
        min_lon, min_lat, max_lon, max_lat = None, None, None, None
        if geom:
            b = compute_bbox(geom)
            min_lon, min_lat, max_lon, max_lat = b[0], b[1], b[2], b[3]

        # Publish Canonical Parcel
        parcel = Parcel(
            parcel_code=code or f"P-{dataset.name[:3].upper()}-{idx+1:04d}",
            administrative_area_id=rec.get("administrative_area_id") or "Ward-04",
            display_label=rec.get("display_label") or f"Parcel {code or idx+1}",
            land_use=rec.get("land_use") or "Residential",
            reported_area=rec.get("reported_area") or computed_sqm,
            area_unit=rec.get("area_unit") or "sq_meters",
            computed_area=computed_sqm,
            status="approved",
            geom=geom,
            min_lon=min_lon,
            min_lat=min_lat,
            max_lon=max_lon,
            max_lat=max_lat,
            created_by=job.created_by,
        )
        db.add(parcel)
        db.flush()

        # Create baseline RecordVersion (v1)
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
            change_summary=f"Initial canonical parcel publication from {dataset.name}",
            changed_by=job.created_by,
        )
        db.add(v1)
        db.flush()
        parcel.current_version_id = v1.id

        # Link SourceFeature to Canonical Parcel
        link = SourceRecordLink(
            source_feature_id=source_feature.id,
            canonical_type="parcel",
            canonical_id=parcel.id,
            link_type="exact" if code else "derived",
            match_score=1.0,
            evidence={"dataset": dataset.name, "source_key": source_feature.source_feature_key},
            decision_status="approved",
            decided_by=job.created_by,
            decided_at=datetime.now(timezone.utc),
        )
        db.add(link)

        # If address or external property id present, create PropertyRecord
        if rec.get("address_text") or rec.get("external_property_id"):
            prop_rec = PropertyRecord(
                parcel_id=parcel.id,
                external_property_id=rec.get("external_property_id") or f"PROP-{parcel.parcel_code}",
                address_text=rec.get("address_text") or f"{parcel.display_label}, Ward 04",
                record_type="municipal_register",
                attributes=props,
                status="approved",
                source_authority=dataset.source_name,
            )
            db.add(prop_rec)

        valid_count += 1
        if idx % 50 == 0:
            job.progress = min(90, 30 + int((idx / max(total_count, 1)) * 60))
            db.commit()

    # Ensure a map Layer exists for this dataset
    existing_layer = db.query(Layer).filter_by(dataset_id=dataset.id).first()
    if not existing_layer and valid_count > 0:
        layer = Layer(
            name=f"{dataset.name} Layer",
            description=f"Vector features from {dataset.name} ({dataset.data_type})",
            dataset_id=dataset.id,
            layer_type="vector",
            style={"color": "#3B82F6", "fillColor": "#60A5FA", "fillOpacity": 0.4, "weight": 2},
            is_enabled=True,
            visibility_scope="public",
            created_by=job.created_by,
        )
        db.add(layer)

    # Finalize job metrics
    counts = {
        "total": total_count,
        "valid": valid_count,
        "warnings": warning_count,
        "invalid": invalid_count,
        "quality_issues": quality_issues_created,
    }
    job.progress = 100
    job.counts_json = counts
    job.completed_at = datetime.now(timezone.utc)
    job.status = "succeeded_with_warnings" if (warning_count > 0 or invalid_count > 0) else "succeeded"

    dataset.feature_count = valid_count
    dataset.status = "review_required" if (warning_count > 0 or invalid_count > 0) else "ready"
    
    db.commit()
    return job
