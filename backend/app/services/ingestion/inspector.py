import json
import os
import zipfile
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
import pandas as pd
import geopandas as gpd
from shapely.geometry import shape

from app.services.geospatial.crs import detect_crs_from_bounds

SAFE_MAX_ZIP_RATIO = 100  # Zip bomb prevention
SAFE_MAX_UNCOMPRESSED_BYTES = 100 * 1024 * 1024  # 100 MB

def inspect_file(file_path: Path) -> Dict[str, Any]:
    ext = file_path.suffix.lower()
    
    if ext in [".geojson", ".json"]:
        return inspect_geojson(file_path)
    elif ext == ".csv":
        return inspect_csv(file_path)
    elif ext == ".zip":
        return inspect_shapefile_zip(file_path)
    elif ext == ".gpkg":
        return inspect_geopackage(file_path)
    else:
        raise ValueError(f"Unsupported file format: {ext}")

def inspect_geojson(file_path: Path) -> Dict[str, Any]:
    with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
        data = json.load(f)
    
    features = data.get("features", [])
    count = len(features)
    
    geom_types = set()
    fields = set()
    bounds = [180.0, 90.0, -180.0, -90.0]  # min_x, min_y, max_x, max_y
    has_valid_coords = False
    
    for feat in features[:500]:  # Sample first 500 features
        props = feat.get("properties") or {}
        fields.update(props.keys())
        geom = feat.get("geometry")
        if geom:
            g_type = geom.get("type")
            if g_type:
                geom_types.add(g_type)
            try:
                s_geom = shape(geom)
                if not s_geom.is_empty:
                    b = s_geom.bounds
                    bounds[0] = min(bounds[0], b[0])
                    bounds[1] = min(bounds[1], b[1])
                    bounds[2] = max(bounds[2], b[2])
                    bounds[3] = max(bounds[3], b[3])
                    has_valid_coords = True
            except Exception:
                pass
    
    detected_crs, requires_confirm = None, True
    if has_valid_coords:
        detected_crs, requires_confirm = detect_crs_from_bounds(*bounds)
    
    # Check if GeoJSON has explicit CRS member
    explicit_crs = data.get("crs", {}).get("properties", {}).get("name")
    if explicit_crs:
        detected_crs = explicit_crs
        requires_confirm = False
    elif detected_crs == "EPSG:4326":
        requires_confirm = False
    
    return {
        "format": "geojson",
        "feature_count": count,
        "fields": sorted(list(fields)),
        "geometry_types": sorted(list(geom_types)),
        "detected_crs": detected_crs or "EPSG:4326",
        "requires_crs_confirmation": requires_confirm,
        "bounds": bounds if has_valid_coords else None,
        "sample_preview": [f.get("properties") for f in features[:5]]
    }

def inspect_csv(file_path: Path) -> Dict[str, Any]:
    df = pd.read_csv(file_path, nrows=500)
    total_count = sum(1 for _ in open(file_path, "rb")) - 1  # fast line count
    fields = list(df.columns)
    
    # Check for coordinate or geometry columns
    coord_cols = [c for c in fields if any(k in c.lower() for k in ["lon", "lng", "lat", "x", "y", "wkt", "geom"])]
    
    bounds = None
    detected_crs = None
    requires_confirm = True
    
    lat_col = next((c for c in fields if "lat" in c.lower()), None)
    lon_col = next((c for c in fields if any(k in c.lower() for k in ["lon", "lng"])), None)
    
    if lat_col and lon_col:
        valid_rows = df[[lon_col, lat_col]].dropna()
        if not valid_rows.empty:
            min_x = float(valid_rows[lon_col].min())
            min_y = float(valid_rows[lat_col].min())
            max_x = float(valid_rows[lon_col].max())
            max_y = float(valid_rows[lat_col].max())
            bounds = [min_x, min_y, max_x, max_y]
            detected_crs, requires_confirm = detect_crs_from_bounds(*bounds)
    
    return {
        "format": "csv",
        "feature_count": max(total_count, len(df)),
        "fields": fields,
        "geometry_types": ["Point"] if (lat_col and lon_col) else ["Tabular"],
        "detected_crs": detected_crs or "EPSG:4326",
        "requires_crs_confirmation": requires_confirm,
        "bounds": bounds,
        "sample_preview": df.head(5).to_dict(orient="records")
    }

def inspect_shapefile_zip(file_path: Path) -> Dict[str, Any]:
    # 1. Safe zip inspection (Blueprint Sec 13.1: Reject path traversal and zip bombs)
    with zipfile.ZipFile(file_path, "r") as z:
        total_size = 0
        names = z.namelist()
        for member in z.infolist():
            # Check for path traversal
            if member.filename.startswith("/") or ".." in member.filename:
                raise ValueError("Unsafe archive: archive contains forbidden path traversal entries")
            total_size += member.file_size
            if total_size > SAFE_MAX_UNCOMPRESSED_BYTES:
                raise ValueError("Unsafe archive: decompressed size exceeds safety threshold (100 MB)")
        
        # Check required shapefile components
        shp_found = any(n.lower().endswith(".shp") for n in names)
        dbf_found = any(n.lower().endswith(".dbf") for n in names)
        shx_found = any(n.lower().endswith(".shx") for n in names)
        if not (shp_found and dbf_found and shx_found):
            raise ValueError("Shapefile archive must contain .shp, .shx, and .dbf files")
    
    # 2. Inspect with geopandas / pyogrio
    gdf = gpd.read_file(f"zip://{file_path.resolve()}", rows=500)
    count = len(gdf)
    fields = [c for c in gdf.columns if c != "geometry"]
    geom_types = list(set(gdf.geometry.geom_type.dropna()))
    
    detected_crs = None
    requires_confirm = True
    if gdf.crs:
        try:
            detected_crs = f"EPSG:{gdf.crs.to_epsg()}" if gdf.crs.to_epsg() else str(gdf.crs)
            requires_confirm = False
        except Exception:
            detected_crs = str(gdf.crs)
    
    bounds = None
    if not gdf.empty and gdf.geometry.is_valid.any():
        b = gdf.total_bounds
        bounds = [float(b[0]), float(b[1]), float(b[2]), float(b[3])]
    
    return {
        "format": "shapefile_zip",
        "feature_count": count,
        "fields": fields,
        "geometry_types": geom_types,
        "detected_crs": detected_crs or "EPSG:4326",
        "requires_crs_confirmation": requires_confirm,
        "bounds": bounds,
        "sample_preview": gdf[fields].head(5).to_dict(orient="records")
    }

def inspect_geopackage(file_path: Path) -> Dict[str, Any]:
    gdf = gpd.read_file(file_path, rows=500)
    count = len(gdf)
    fields = [c for c in gdf.columns if c != "geometry"]
    geom_types = list(set(gdf.geometry.geom_type.dropna()))
    detected_crs = None
    requires_confirm = True
    if gdf.crs:
        try:
            detected_crs = f"EPSG:{gdf.crs.to_epsg()}" if gdf.crs.to_epsg() else str(gdf.crs)
            requires_confirm = False
        except Exception:
            detected_crs = str(gdf.crs)
    
    bounds = None
    if not gdf.empty:
        b = gdf.total_bounds
        bounds = [float(b[0]), float(b[1]), float(b[2]), float(b[3])]
    
    return {
        "format": "gpkg",
        "feature_count": count,
        "fields": fields,
        "geometry_types": geom_types,
        "detected_crs": detected_crs or "EPSG:4326",
        "requires_crs_confirmation": requires_confirm,
        "bounds": bounds,
        "sample_preview": gdf[fields].head(5).to_dict(orient="records")
    }
