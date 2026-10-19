from typing import Any, Dict, List, Optional
from shapely.geometry import Point, shape, Polygon, MultiPolygon
from shapely import wkt

CANONICAL_FIELDS = {
    "parcel_code": ["parcel_id", "pin", "cadastral_id", "plot_no", "survey_no", "khasra_no", "parcel_code", "id"],
    "display_label": ["label", "name", "title", "owner", "property_name", "display_name", "parcel_code"],
    "administrative_area_id": ["ward", "ward_no", "zone", "district", "sector", "subdistrict", "village"],
    "land_use": ["landuse", "use_type", "zone_type", "category", "type", "zoning"],
    "reported_area": ["area", "shape_area", "sq_m", "sq_meters", "area_sqm", "size"],
    "address_text": ["address", "site_address", "street", "location", "full_address"],
    "external_property_id": ["property_id", "tax_id", "assessment_no", "reg_no", "upic"],
}

def infer_canonical_mapping(source_fields: List[str]) -> Dict[str, str]:
    """
    Returns mapping of source_field -> canonical_field based on pattern matches.
    """
    mapping = {}
    normalized_sources = {f.lower().replace("-", "_").replace(" ", "_"): f for f in source_fields}
    
    for canonical, aliases in CANONICAL_FIELDS.items():
        matched_source = None
        for alias in aliases:
            if alias in normalized_sources:
                matched_source = normalized_sources[alias]
                break
            # Substring match if clean match not found
            for norm_key, orig_key in normalized_sources.items():
                if alias in norm_key and orig_key not in mapping:
                    matched_source = orig_key
                    break
            if matched_source:
                break
        
        if matched_source and matched_source not in mapping:
            mapping[matched_source] = canonical
            
    return mapping

def extract_record_from_row(
    row: Dict[str, Any],
    mapping: Dict[str, str],
    geom_input: Any = None
) -> Dict[str, Any]:
    record: Dict[str, Any] = {
        "parcel_code": None,
        "display_label": "Unnamed Parcel",
        "administrative_area_id": "Ward-Default",
        "land_use": "Unspecified",
        "reported_area": None,
        "address_text": None,
        "external_property_id": None,
        "attributes": dict(row),
        "geometry": None,
    }
    
    # Apply user-defined or inferred mapping
    for src_col, canon_col in mapping.items():
        if src_col in row and row[src_col] is not None:
            val = row[src_col]
            if canon_col == "reported_area":
                try:
                    record["reported_area"] = float(val)
                except (ValueError, TypeError):
                    record["reported_area"] = None
            else:
                record[canon_col] = str(val).strip()

    # Geometry extraction
    if geom_input is not None:
        if hasattr(geom_input, "__geo_interface__"):
            record["geometry"] = geom_input
        elif isinstance(geom_input, dict):
            try:
                record["geometry"] = shape(geom_input)
            except Exception:
                pass
        elif isinstance(geom_input, str):
            try:
                record["geometry"] = wkt.loads(geom_input)
            except Exception:
                pass

    # CSV lon/lat fallback if geometry still None
    if record["geometry"] is None:
        lon_col = next((c for c in row if any(k in c.lower() for k in ["lon", "lng", "x_coord"])), None)
        lat_col = next((c for c in row if any(k in c.lower() for k in ["lat", "y_coord"])), None)
        if lon_col and lat_col and row[lon_col] is not None and row[lat_col] is not None:
            try:
                lon = float(row[lon_col])
                lat = float(row[lat_col])
                record["geometry"] = Point(lon, lat)
            except Exception:
                pass

    if not record["display_label"] or record["display_label"] == "Unnamed Parcel":
        if record["parcel_code"]:
            record["display_label"] = f"Parcel {record['parcel_code']}"

    return record
