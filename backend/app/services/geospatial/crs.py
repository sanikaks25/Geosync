from typing import Any, Dict, Optional, Tuple
import pyproj
from pyproj import CRS, Transformer
from shapely.geometry.base import BaseGeometry
from shapely.ops import transform

COMMON_CRS_DEFINITIONS = {
    "EPSG:4326": "WGS 84 (Geographic Lat/Lon) - Global Standard",
    "EPSG:3857": "WGS 84 / Pseudo-Mercator - Web Mapping (Meters)",
    "EPSG:32643": "WGS 84 / UTM zone 43N (Metric)",
    "EPSG:32644": "WGS 84 / UTM zone 44N (Metric)",
    "EPSG:26918": "NAD83 / UTM zone 18N (North America Metric)",
    "EPSG:27700": "OSGB36 / British National Grid (Metric)",
}

def detect_crs_from_bounds(min_x: float, min_y: float, max_x: float, max_y: float) -> Tuple[Optional[str], bool]:
    """
    Checks whether coordinates fall within valid geographic lat/long bounds (-180 to 180, -90 to 90).
    Returns (detected_crs, requires_confirmation).
    """
    is_geographic = (
        -180.0 <= min_x <= 180.0 and
        -180.0 <= max_x <= 180.0 and
        -90.0 <= min_y <= 90.0 and
        -90.0 <= max_y <= 90.0
    )
    if is_geographic:
        # Geographic bounds, but could still be different datum; confirm if requested
        return "EPSG:4326", False
    
    # Large coordinate values: definitely a projected coordinate system
    return None, True

def validate_crs(crs_code: str) -> bool:
    try:
        CRS.from_user_input(crs_code)
        return True
    except Exception:
        return False

def reproject_geometry(geom: BaseGeometry, source_crs: str, target_crs: str) -> BaseGeometry:
    if not source_crs or not target_crs:
        return geom
    if source_crs.strip().upper() == target_crs.strip().upper():
        return geom
    
    src = CRS.from_user_input(source_crs)
    tgt = CRS.from_user_input(target_crs)
    transformer = Transformer.from_crs(src, tgt, always_xy=True)
    return transform(transformer.transform, geom)
