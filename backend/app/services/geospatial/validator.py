from typing import Any, Dict, List, Optional, Tuple
from shapely.geometry.base import BaseGeometry
from shapely.validation import explain_validity
from shapely.geometry import Polygon, MultiPolygon
from app.db.spatial import compute_geodesic_area_sqm

class GeometryValidationResult:
    def __init__(
        self,
        is_valid: bool,
        error_type: Optional[str] = None,
        message: Optional[str] = None,
        repaired_geom: Optional[BaseGeometry] = None,
    ):
        self.is_valid = is_valid
        self.error_type = error_type
        self.message = message
        self.repaired_geom = repaired_geom

def validate_geometry(geom: Optional[BaseGeometry]) -> GeometryValidationResult:
    if geom is None:
        return GeometryValidationResult(False, "missing_geometry", "Geometry is null or missing")
    if geom.is_empty:
        return GeometryValidationResult(False, "empty_geometry", "Geometry contains zero vertices / is empty")
    
    if not geom.is_valid:
        reason = explain_validity(geom)
        # Attempt safe buffer(0) fix if possible
        try:
            fixed = geom.buffer(0)
            if fixed.is_valid and not fixed.is_empty:
                return GeometryValidationResult(False, "invalid_geometry", reason, repaired_geom=fixed)
        except Exception:
            pass
        return GeometryValidationResult(False, "invalid_geometry", reason)
    
    return GeometryValidationResult(True)

def check_area_discrepancy(
    geom: BaseGeometry,
    reported_area: Optional[float],
    unit: str = "sq_meters",
    tolerance_ratio: float = 0.15
) -> Optional[Dict[str, Any]]:
    """
    Flags when reported area differs from computed geodesic area by more than tolerance_ratio (15%).
    """
    if reported_area is None or reported_area <= 0:
        return None
    
    computed_sqm = compute_geodesic_area_sqm(geom)
    # Normalize units
    factor = 1.0
    if unit.lower() in ["sq_ft", "sqft", "square_feet"]:
        factor = 0.092903
    elif unit.lower() in ["acres", "acre"]:
        factor = 4046.86
    elif unit.lower() in ["hectares", "hectare", "ha"]:
        factor = 10000.0
    
    reported_sqm = reported_area * factor
    if reported_sqm <= 0:
        return None
    
    diff_ratio = abs(computed_sqm - reported_sqm) / max(reported_sqm, 1.0)
    if diff_ratio > tolerance_ratio:
        return {
            "reported_area": reported_area,
            "reported_unit": unit,
            "reported_sqm": round(reported_sqm, 2),
            "computed_sqm": round(computed_sqm, 2),
            "discrepancy_percent": round(diff_ratio * 100, 1),
            "threshold_percent": round(tolerance_ratio * 100, 1),
        }
    return None

def check_spatial_overlap(
    geom1: BaseGeometry,
    geom2: BaseGeometry,
    overlap_threshold_sqm: float = 1.0
) -> Optional[Dict[str, Any]]:
    """
    Detects non-trivial spatial overlap between two parcel geometries.
    Returns overlap area in sqm and overlap ratio.
    """
    if not geom1.intersects(geom2):
        return None
    
    try:
        intersection = geom1.intersection(geom2)
        if intersection.is_empty or intersection.area <= 0:
            return None
        
        overlap_sqm = compute_geodesic_area_sqm(intersection)
        if overlap_sqm < overlap_threshold_sqm:
            return None
        
        area1 = max(compute_geodesic_area_sqm(geom1), 0.01)
        area2 = max(compute_geodesic_area_sqm(geom2), 0.01)
        union_sqm = max(compute_geodesic_area_sqm(geom1.union(geom2)), 0.01)
        
        iou = overlap_sqm / union_sqm
        return {
            "overlap_sqm": round(overlap_sqm, 2),
            "iou": round(iou, 4),
            "ratio_of_first": round(overlap_sqm / area1, 4),
            "ratio_of_second": round(overlap_sqm / area2, 4),
        }
    except Exception:
        return None
