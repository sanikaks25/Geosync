from typing import Any, Dict, List, Optional
from shapely.geometry.base import BaseGeometry
from sqlalchemy.orm import Session

from app.models.spatial import Parcel
from app.db.spatial import compute_bbox, compute_geodesic_area_sqm
from app.services.geospatial.validator import validate_geometry, check_spatial_overlap
from app.schemas.bhoomi import SpatialValidationSummary

def run_bhoomi_spatial_validation(
    parcel: Parcel,
    rtc_area_sqm: Optional[float],
    db: Session,
    tolerance_percent: float = 5.0
) -> SpatialValidationSummary:
    """
    Executes GeoSync spatial validation checks on the selected parcel:
    - Geometry validity & emptiness check.
    - Coordinate range & CRS plausibility.
    - Area comparison between computed polygon geometry and RTC record.
    - Overlap detection with adjacent approved parcels.
    - Includes legal boundary disclaimer.
    """
    geom: Optional[BaseGeometry] = parcel.geom

    if geom is None:
        return SpatialValidationSummary(
            is_valid_geometry=False,
            geometry_type="None",
            crs="EPSG:4326",
            bbox=None,
            computed_area_sqm=None,
            reported_area_sqm=parcel.reported_area,
            rtc_area_sqm=rtc_area_sqm,
            area_discrepancy_percent=None,
            area_tolerance_percent=tolerance_percent,
            overlaps_detected=0,
            boundary_disclaimer=(
                "CADASTRE NOTICE: Parcel lacks spatial geometry in GeoSync. "
                "Only tabular comparison was conducted; spatial boundary validation cannot be performed."
            )
        )

    # 1. Topology validity
    val_res = validate_geometry(geom)
    is_valid = val_res.is_valid
    geom_type = geom.geom_type

    # 2. Bounding Box & Coordinates
    bbox = compute_bbox(geom)
    # Check plausible range for WGS84
    min_lon, min_lat, max_lon, max_lat = bbox[0], bbox[1], bbox[2], bbox[3]
    coords_plausible = (-180.0 <= min_lon <= 180.0) and (-90.0 <= min_lat <= 90.0)

    # 3. Geodesic area
    computed_sqm = round(compute_geodesic_area_sqm(geom), 2)
    reported_sqm = parcel.reported_area

    # 4. Compare with RTC extent if present
    area_discrepancy = None
    if rtc_area_sqm and rtc_area_sqm > 0 and computed_sqm > 0:
        diff_sqm = abs(computed_sqm - rtc_area_sqm)
        area_discrepancy = round((diff_sqm / rtc_area_sqm) * 100.0, 2)

    # 5. Overlap detection with other approved parcels
    overlaps_count = 0
    candidate_parcels = (
        db.query(Parcel)
        .filter(
            Parcel.id != parcel.id,
            Parcel.status == "approved",
            Parcel.archived_at.is_(None),
            Parcel.min_lon <= max_lon,
            Parcel.max_lon >= min_lon,
            Parcel.min_lat <= max_lat,
            Parcel.max_lat >= min_lat,
        )
        .limit(20)
        .all()
    )

    for other_p in candidate_parcels:
        if other_p.geom:
            overlap = check_spatial_overlap(geom, other_p.geom, overlap_threshold_sqm=1.0)
            if overlap:
                overlaps_count += 1

    return SpatialValidationSummary(
        is_valid_geometry=is_valid and coords_plausible,
        geometry_type=geom_type,
        crs="EPSG:4326",
        bbox=[min_lon, min_lat, max_lon, max_lat],
        computed_area_sqm=computed_sqm,
        reported_area_sqm=reported_sqm,
        rtc_area_sqm=rtc_area_sqm,
        area_discrepancy_percent=area_discrepancy,
        area_tolerance_percent=tolerance_percent,
        overlaps_detected=overlaps_count,
        boundary_disclaimer=(
            "CADASTRE NOTICE: This geometry check verifies spatial polygon topology, geodesic area, and CRS validity in GeoSync. "
            "An RTC text document alone does not prove the legal correctness of mapped boundaries; "
            "an authoritative cadastral ground survey or official revenue map (Tippani / Akarband) is required for boundary certification."
        )
    )
