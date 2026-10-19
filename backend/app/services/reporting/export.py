import json
import csv
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session
from shapely.geometry import mapping
from shapely import to_geojson

from app.models import Parcel, Export
from app.db.spatial import geom_to_geojson_dict
from app.core.config import settings

def generate_export_file(
    db: Session,
    export_id: str
) -> Export:
    export = db.query(Export).filter_by(id=export_id).first()
    if not export:
        raise ValueError(f"Export job {export_id} not found")

    export.status = "processing"
    db.commit()

    # Query parcels with applied filters
    query = db.query(Parcel).filter(Parcel.archived_at.is_(None))
    filters = export.filters or {}

    if filters.get("land_use"):
        query = query.filter(Parcel.land_use == filters["land_use"])
    if filters.get("status"):
        query = query.filter(Parcel.status == filters["status"])
    if filters.get("administrative_area_id"):
        query = query.filter(Parcel.administrative_area_id == filters["administrative_area_id"])

    parcels: List[Parcel] = query.limit(2000).all()

    export_dir = settings.STORAGE_DIR / "exports"
    export_dir.mkdir(parents=True, exist_ok=True)
    timestamp_str = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")

    if export.format == "geojson":
        filename = f"geosync_parcels_{timestamp_str}.geojson"
        out_path = export_dir / filename
        features = []
        for p in parcels:
            geom_dict = geom_to_geojson_dict(p.geom)
            features.append({
                "type": "Feature",
                "id": p.id,
                "geometry": geom_dict,
                "properties": {
                    "parcel_code": p.parcel_code,
                    "display_label": p.display_label,
                    "administrative_area_id": p.administrative_area_id,
                    "land_use": p.land_use,
                    "reported_area": p.reported_area,
                    "computed_area": p.computed_area,
                    "area_unit": p.area_unit,
                    "status": p.status,
                    "updated_at": p.updated_at.isoformat() if p.updated_at else None,
                }
            })
        geojson_data = {
            "type": "FeatureCollection",
            "crs": {
                "type": "name",
                "properties": {"name": "urn:ogc:def:crs:OGC:1.3:CRS84"}
            },
            "features": features,
            "metadata": {
                "generator": "GeoSync Platform v1.0",
                "exported_at": datetime.now(timezone.utc).isoformat(),
                "feature_count": len(features)
            }
        }
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(geojson_data, f, indent=2)

    elif export.format == "csv":
        filename = f"geosync_parcels_{timestamp_str}.csv"
        out_path = export_dir / filename
        with open(out_path, "w", newline="", encoding="utf-8") as f:
            writer = csv.writer(f)
            writer.writerow([
                "id", "parcel_code", "display_label", "administrative_area_id",
                "land_use", "reported_area", "computed_area", "area_unit", "status", "centroid_lon", "centroid_lat"
            ])
            for p in parcels:
                c_lon, c_lat = None, None
                if p.geom:
                    try:
                        c = p.geom.centroid
                        c_lon, c_lat = round(c.x, 6), round(c.y, 6)
                    except Exception:
                        pass
                writer.writerow([
                    p.id, p.parcel_code, p.display_label, p.administrative_area_id,
                    p.land_use, p.reported_area, p.computed_area, p.area_unit, p.status, c_lon, c_lat
                ])
    else:
        raise ValueError(f"Unsupported export format: {export.format}")

    export.status = "completed"
    export.storage_key = str(out_path)
    export.completed_at = datetime.now(timezone.utc)
    db.commit()
    return export
