from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import or_, and_

from app.api.deps import require_permission, get_current_user
from app.db.session import get_db
from app.models import Parcel, Layer, User, PropertyRecord
from app.schemas.spatial import LayerOut, LayerCreate, GeoJSONFeatureCollection, GeoJSONFeature
from app.db.spatial import geom_to_geojson_dict
from app.services.audit import log_audit_event

router = APIRouter(prefix="/map", tags=["Interactive Map"])

@router.get("/layers", response_model=List[LayerOut])
def get_map_layers(
    current_user: User = Depends(require_permission("layer:view")),
    db: Session = Depends(get_db)
):
    layers = db.query(Layer).filter(Layer.is_enabled == True).all()
    return layers

@router.post("/layers", response_model=LayerOut, status_code=status.HTTP_201_CREATED)
def create_map_layer(
    req: LayerCreate,
    current_user: User = Depends(require_permission("layer:manage")),
    db: Session = Depends(get_db)
):
    layer = Layer(
        name=req.name,
        description=req.description,
        dataset_id=req.dataset_id,
        layer_type=req.layer_type,
        style=req.style or {"color": "#3B82F6", "fillColor": "#60A5FA", "fillOpacity": 0.35, "weight": 2},
        is_enabled=req.is_enabled,
        visibility_scope=req.visibility_scope,
        created_by=current_user.id,
    )
    db.add(layer)
    db.commit()
    db.refresh(layer)

    log_audit_event(
        db,
        action="layer:create",
        resource_type="layer",
        resource_id=layer.id,
        actor_user_id=current_user.id,
        metadata={"name": req.name}
    )

    return layer

@router.get("/features", response_model=GeoJSONFeatureCollection)
def get_map_features_in_extent(
    min_lon: Optional[float] = Query(None, description="Bounding box minimum longitude"),
    min_lat: Optional[float] = Query(None, description="Bounding box minimum latitude"),
    max_lon: Optional[float] = Query(None, description="Bounding box maximum longitude"),
    max_lat: Optional[float] = Query(None, description="Bounding box maximum latitude"),
    land_use: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None),
    limit: int = Query(500, ge=1, le=1000),
    current_user: User = Depends(require_permission("map:view")),
    db: Session = Depends(get_db)
):
    query = db.query(Parcel).filter(Parcel.archived_at.is_(None), Parcel.geom.isnot(None))

    if land_use:
        query = query.filter(Parcel.land_use == land_use)
    if status_filter:
        query = query.filter(Parcel.status == status_filter)

    # Spatial Bounding Box Filter (Blueprint Section 10.1 & 10.2)
    # Checks if parcel bbox overlaps with queried viewport bbox:
    # (parcel.min_lon <= max_lon AND parcel.max_lon >= min_lon AND parcel.min_lat <= max_lat AND parcel.max_lat >= min_lat)
    if None not in (min_lon, min_lat, max_lon, max_lat):
        query = query.filter(
            and_(
                Parcel.min_lon <= max_lon,
                Parcel.max_lon >= min_lon,
                Parcel.min_lat <= max_lat,
                Parcel.max_lat >= min_lat,
            )
        )

    total_matched = query.count()
    parcels = query.limit(limit).all()

    features: List[GeoJSONFeature] = []
    for p in parcels:
        geom_dict = geom_to_geojson_dict(p.geom)
        if geom_dict:
            # Fetch linked property records count or main address
            prop = db.query(PropertyRecord).filter_by(parcel_id=p.id).first()
            address = prop.address_text if prop else None
            
            features.append(GeoJSONFeature(
                type="Feature",
                id=p.id,
                geometry=geom_dict,
                properties={
                    "parcel_code": p.parcel_code,
                    "display_label": p.display_label,
                    "administrative_area_id": p.administrative_area_id,
                    "land_use": p.land_use,
                    "reported_area": p.reported_area,
                    "computed_area": p.computed_area,
                    "area_unit": p.area_unit,
                    "status": p.status,
                    "address": address,
                    "updated_at": p.updated_at.isoformat() if p.updated_at else None,
                }
            ))

    return GeoJSONFeatureCollection(
        type="FeatureCollection",
        features=features,
        total=total_matched,
        crs={"type": "name", "properties": {"name": "EPSG:4326"}}
    )
