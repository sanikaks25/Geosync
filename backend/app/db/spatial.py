import json
from typing import Any, Dict, Optional, Tuple, Union
from sqlalchemy import Column, Float, String, Text, TypeDecorator
from shapely import wkt, from_geojson, to_geojson, to_wkt
from shapely.geometry.base import BaseGeometry
from shapely.geometry import shape, mapping, MultiPolygon, Polygon
import pyproj
from pyproj import Transformer

class GeometryType(TypeDecorator):
    """
    Portable geometry column for SQLAlchemy.
    Stores WKT or GeoJSON text in SQLite/PostgreSQL, seamlessly providing
    Shapely geometry objects and GeoJSON serialization.
    """
    impl = Text
    cache_ok = True

    def process_bind_param(self, value: Any, dialect) -> Optional[str]:
        if value is None:
            return None
        if isinstance(value, BaseGeometry):
            return to_wkt(value)
        if isinstance(value, dict):
            # GeoJSON dict
            try:
                geom = shape(value)
                return to_wkt(geom)
            except Exception:
                return json.dumps(value)
        if isinstance(value, str):
            return value
        return str(value)

    def process_result_value(self, value: Any, dialect) -> Optional[BaseGeometry]:
        if value is None:
            return None
        if isinstance(value, BaseGeometry):
            return value
        val_str = str(value).strip()
        if val_str.startswith("{"):
            try:
                return shape(json.loads(val_str))
            except Exception:
                pass
        try:
            return wkt.loads(val_str)
        except Exception:
            return None

def geom_to_geojson_dict(geom: Optional[Union[BaseGeometry, str, dict]]) -> Optional[Dict[str, Any]]:
    if geom is None:
        return None
    if isinstance(geom, dict):
        return geom
    if isinstance(geom, str):
        val_str = geom.strip()
        if val_str.startswith("{"):
            try:
                return json.loads(val_str)
            except Exception:
                pass
        try:
            geom = wkt.loads(val_str)
        except Exception:
            return None
    if isinstance(geom, BaseGeometry):
        return mapping(geom)
    return None

def parse_geometry_input(geom_input: Any) -> Optional[BaseGeometry]:
    if geom_input is None:
        return None
    if isinstance(geom_input, BaseGeometry):
        return geom_input
    if isinstance(geom_input, dict):
        try:
            return shape(geom_input)
        except Exception:
            return None
    if isinstance(geom_input, str):
        s = geom_input.strip()
        if s.startswith("{"):
            try:
                return shape(json.loads(s))
            except Exception:
                pass
        try:
            return wkt.loads(s)
        except Exception:
            return None
    return None

def compute_bbox(geom: BaseGeometry) -> Tuple[float, float, float, float]:
    """Returns (min_x, min_y, max_x, max_y) / (min_lon, min_lat, max_lon, max_lat)"""
    return geom.bounds

def compute_geodesic_area_sqm(geom: BaseGeometry, srid: str = "EPSG:4326") -> float:
    """
    Computes accurate area in square meters using Equal Area projection (EPSG:6933 or local UTM)
    or pyproj Geod.
    """
    try:
        if geom.is_empty:
            return 0.0
        geod = pyproj.Geod(ellps="WGS84")
        area, _ = geod.geometry_area_perimeter(geom)
        return abs(area)
    except Exception:
        # Fallback to projected transformer
        try:
            transformer = Transformer.from_crs("EPSG:4326", "EPSG:3857", always_xy=True)
            from shapely.ops import transform
            proj_geom = transform(transformer.transform, geom)
            return abs(proj_geom.area)
        except Exception:
            return abs(geom.area)

def transform_geometry(geom: BaseGeometry, source_crs: str, target_crs: str) -> BaseGeometry:
    if source_crs.upper() == target_crs.upper():
        return geom
    transformer = Transformer.from_crs(source_crs, target_crs, always_xy=True)
    from shapely.ops import transform
    return transform(transformer.transform, geom)
