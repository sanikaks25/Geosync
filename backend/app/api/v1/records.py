from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from shapely.geometry import shape

from app.api.deps import require_permission, get_current_user
from app.db.session import get_db
from app.models import (
    Parcel,
    PropertyRecord,
    RecordVersion,
    SourceRecordLink,
    SourceFeature,
    User,
)
from app.schemas.common import PaginatedResponse
from app.schemas.spatial import ParcelOut, ParcelCreate, ParcelUpdate
from app.schemas.governance import RecordVersionOut
from app.db.spatial import (
    geom_to_geojson_dict,
    compute_bbox,
    compute_geodesic_area_sqm,
    parse_geometry_input,
)
from app.services.audit import log_audit_event
from app.services.geospatial.validator import validate_geometry

router = APIRouter(prefix="/records", tags=["Records"])

@router.get("/parcels", response_model=PaginatedResponse[ParcelOut])
def list_parcels(
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    search: Optional[str] = Query(None, description="Search by parcel code, label, or address"),
    land_use: Optional[str] = Query(None),
    status_filter: Optional[str] = Query(None),
    administrative_area_id: Optional[str] = Query(None),
    current_user: User = Depends(require_permission("parcel:view")),
    db: Session = Depends(get_db)
):
    query = db.query(Parcel).filter(Parcel.archived_at.is_(None))

    if search:
        search_pattern = f"%{search.strip()}%"
        query = query.filter(
            (Parcel.parcel_code.ilike(search_pattern)) |
            (Parcel.display_label.ilike(search_pattern)) |
            (Parcel.property_records.any(PropertyRecord.address_text.ilike(search_pattern)))
        )
    if land_use:
        query = query.filter(Parcel.land_use == land_use)
    if status_filter:
        query = query.filter(Parcel.status == status_filter)
    if administrative_area_id:
        query = query.filter(Parcel.administrative_area_id == administrative_area_id)

    total = query.count()
    items = query.order_by(Parcel.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()

    # Format geometry to GeoJSON
    out_items = []
    for p in items:
        p_dict = {
            "id": p.id,
            "parcel_code": p.parcel_code,
            "administrative_area_id": p.administrative_area_id,
            "display_label": p.display_label,
            "land_use": p.land_use,
            "reported_area": (
                float(p.reported_area)
                if p.reported_area is not None
                    and str(p.reported_area).strip().replace(".", "", 1).isdigit()
                else None
            ),
            "area_unit": p.area_unit,
            "computed_area": p.computed_area,
            "status": p.status,
            "geometry": geom_to_geojson_dict(p.geom),
            "min_lon": p.min_lon,
            "min_lat": p.min_lat,
            "max_lon": p.max_lon,
            "max_lat": p.max_lat,
            "current_version_id": p.current_version_id,
            "created_by": p.created_by,
            "created_at": p.created_at,
            "updated_at": p.updated_at,
            "property_records": p.property_records,
        }
        out_items.append(ParcelOut(**p_dict))

    return PaginatedResponse(items=out_items, page=page, page_size=page_size, total=total)

@router.post("/parcels", response_model=ParcelOut, status_code=status.HTTP_201_CREATED)
def create_parcel_draft(
    req: ParcelCreate,
    current_user: User = Depends(require_permission("parcel:create")),
    db: Session = Depends(get_db)
):
    geom = None
    min_lon, min_lat, max_lon, max_lat = None, None, None, None
    computed_area = None

    if req.geometry:
        geom = parse_geometry_input(req.geometry)
        if geom:
            val = validate_geometry(geom)
            if not val.is_valid:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail=f"Invalid geometry: {val.message}"
                )
            b = compute_bbox(geom)
            min_lon, min_lat, max_lon, max_lat = b[0], b[1], b[2], b[3]
            computed_area = round(compute_geodesic_area_sqm(geom), 2)

    parcel = Parcel(
        parcel_code=req.parcel_code,
        administrative_area_id=req.administrative_area_id or "Ward-04",
        display_label=req.display_label,
        land_use=req.land_use or "Residential",
        reported_area=req.reported_area or computed_area,
        area_unit=req.area_unit,
        computed_area=computed_area,
        status="draft",
        geom=geom,
        min_lon=min_lon,
        min_lat=min_lat,
        max_lon=max_lon,
        max_lat=max_lat,
        created_by=current_user.id,
    )
    db.add(parcel)
    db.commit()
    db.refresh(parcel)

    # Initial version snapshot
    ver = RecordVersion(
        canonical_type="parcel",
        canonical_id=parcel.id,
        version_number=1,
        snapshot={
            "parcel_code": parcel.parcel_code,
            "display_label": parcel.display_label,
            "land_use": parcel.land_use,
            "status": parcel.status,
            "geometry": geom_to_geojson_dict(parcel.geom),
        },
        change_summary="Initial record draft created",
        changed_by=current_user.id,
    )
    db.add(ver)
    db.commit()

    log_audit_event(
        db,
        action="parcel:create",
        resource_type="parcel",
        resource_id=parcel.id,
        actor_user_id=current_user.id,
        metadata={"display_label": parcel.display_label}
    )

    p_dict = {
        "id": parcel.id,
        "parcel_code": parcel.parcel_code,
        "administrative_area_id": parcel.administrative_area_id,
        "display_label": parcel.display_label,
        "land_use": parcel.land_use,
        "reported_area": parcel.reported_area,
        "area_unit": parcel.area_unit,
        "computed_area": parcel.computed_area,
        "status": parcel.status,
        "geometry": geom_to_geojson_dict(parcel.geom),
        "min_lon": parcel.min_lon,
        "min_lat": parcel.min_lat,
        "max_lon": parcel.max_lon,
        "max_lat": parcel.max_lat,
        "current_version_id": ver.id,
        "created_by": parcel.created_by,
        "created_at": parcel.created_at,
        "updated_at": parcel.updated_at,
        "property_records": [],
    }
    return ParcelOut(**p_dict)

@router.get("/parcels/{id}", response_model=ParcelOut)
def get_parcel(
    id: str,
    current_user: User = Depends(require_permission("parcel:view")),
    db: Session = Depends(get_db)
):
    parcel = db.query(Parcel).filter(Parcel.id == id, Parcel.archived_at.is_(None)).first()
    if not parcel:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Parcel record not found")

    p_dict = {
        "id": parcel.id,
        "parcel_code": parcel.parcel_code,
        "administrative_area_id": parcel.administrative_area_id,
        "display_label": parcel.display_label,
        "land_use": parcel.land_use,
        "reported_area": parcel.reported_area,
        "area_unit": parcel.area_unit,
        "computed_area": parcel.computed_area,
        "status": parcel.status,
        "geometry": geom_to_geojson_dict(parcel.geom),
        "min_lon": parcel.min_lon,
        "min_lat": parcel.min_lat,
        "max_lon": parcel.max_lon,
        "max_lat": parcel.max_lat,
        "current_version_id": parcel.current_version_id,
        "created_by": parcel.created_by,
        "created_at": parcel.created_at,
        "updated_at": parcel.updated_at,
        "property_records": parcel.property_records,
    }
    return ParcelOut(**p_dict)

@router.patch("/parcels/{id}", response_model=ParcelOut)
def update_parcel(
    id: str,
    req: ParcelUpdate,
    current_user: User = Depends(require_permission("parcel:edit")),
    db: Session = Depends(get_db)
):
    parcel = db.query(Parcel).filter(Parcel.id == id, Parcel.archived_at.is_(None)).first()
    if not parcel:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Parcel record not found")

    changed_fields = []
    if req.display_label is not None:
        parcel.display_label = req.display_label
        changed_fields.append("display_label")
    if req.parcel_code is not None:
        parcel.parcel_code = req.parcel_code
        changed_fields.append("parcel_code")
    if req.administrative_area_id is not None:
        parcel.administrative_area_id = req.administrative_area_id
        changed_fields.append("administrative_area_id")
    if req.land_use is not None:
        parcel.land_use = req.land_use
        changed_fields.append("land_use")
    if req.reported_area is not None:
        parcel.reported_area = req.reported_area
        changed_fields.append("reported_area")
    if req.status is not None:
        parcel.status = req.status
        changed_fields.append("status")

    if req.geometry is not None:
        new_geom = parse_geometry_input(req.geometry)
        if new_geom:
            val = validate_geometry(new_geom)
            if not val.is_valid:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail=f"Invalid updated geometry: {val.message}"
                )
            parcel.geom = new_geom
            b = compute_bbox(new_geom)
            parcel.min_lon, parcel.min_lat, parcel.max_lon, parcel.max_lat = b[0], b[1], b[2], b[3]
            parcel.computed_area = round(compute_geodesic_area_sqm(new_geom), 2)
            changed_fields.append("geometry")

    parcel.updated_at = datetime.now(timezone.utc)
    db.commit()

    # Create immutable RecordVersion snapshot
    latest_ver_count = db.query(RecordVersion).filter_by(canonical_id=parcel.id).count()
    ver = RecordVersion(
        canonical_type="parcel",
        canonical_id=parcel.id,
        version_number=latest_ver_count + 1,
        snapshot={
            "parcel_code": parcel.parcel_code,
            "display_label": parcel.display_label,
            "land_use": parcel.land_use,
            "status": parcel.status,
            "geometry": geom_to_geojson_dict(parcel.geom),
        },
        change_summary=f"Updated: {', '.join(changed_fields)}",
        changed_by=current_user.id,
    )
    db.add(ver)
    parcel.current_version_id = ver.id
    db.commit()

    log_audit_event(
        db,
        action="parcel:edit",
        resource_type="parcel",
        resource_id=parcel.id,
        actor_user_id=current_user.id,
        metadata={"changed_fields": changed_fields, "version": ver.version_number}
    )

    p_dict = {
        "id": parcel.id,
        "parcel_code": parcel.parcel_code,
        "administrative_area_id": parcel.administrative_area_id,
        "display_label": parcel.display_label,
        "land_use": parcel.land_use,
        "reported_area": parcel.reported_area,
        "area_unit": parcel.area_unit,
        "computed_area": parcel.computed_area,
        "status": parcel.status,
        "geometry": geom_to_geojson_dict(parcel.geom),
        "min_lon": parcel.min_lon,
        "min_lat": parcel.min_lat,
        "max_lon": parcel.max_lon,
        "max_lat": parcel.max_lat,
        "current_version_id": ver.id,
        "created_by": parcel.created_by,
        "created_at": parcel.created_at,
        "updated_at": parcel.updated_at,
        "property_records": parcel.property_records,
    }
    return ParcelOut(**p_dict)

@router.get("/parcels/{id}/versions", response_model=List[RecordVersionOut])
def get_parcel_version_history(
    id: str,
    current_user: User = Depends(require_permission("parcel:view_history")),
    db: Session = Depends(get_db)
):
    return (
        db.query(RecordVersion)
        .filter_by(canonical_id=id)
        .order_by(RecordVersion.version_number.desc())
        .all()
    )
