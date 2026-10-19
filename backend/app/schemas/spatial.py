from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field

class GeoJSONGeometry(BaseModel):
    type: str
    coordinates: Any

class GeoJSONFeature(BaseModel):
    type: str = "Feature"
    id: str
    geometry: Optional[GeoJSONGeometry] = None
    properties: Dict[str, Any]

class GeoJSONFeatureCollection(BaseModel):
    type: str = "FeatureCollection"
    features: List[GeoJSONFeature]
    total: int = 0
    crs: Optional[Dict[str, Any]] = None

class PropertyRecordOut(BaseModel):
    id: str
    parcel_id: Optional[str] = None
    external_property_id: Optional[str] = None
    address_text: Optional[str] = None
    record_type: str
    attributes: Optional[Dict[str, Any]] = None
    status: str
    source_authority: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class ParcelOut(BaseModel):
    id: str
    parcel_code: Optional[str] = None
    administrative_area_id: Optional[str] = None
    display_label: str
    land_use: Optional[str] = None
    reported_area: Optional[float] = None
    area_unit: str = "sq_meters"
    computed_area: Optional[float] = None
    status: str
    geometry: Optional[Dict[str, Any]] = None
    min_lon: Optional[float] = None
    min_lat: Optional[float] = None
    max_lon: Optional[float] = None
    max_lat: Optional[float] = None
    current_version_id: Optional[str] = None
    created_by: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    archived_at: Optional[datetime] = None
    property_records: List[PropertyRecordOut] = []

    class Config:
        from_attributes = True

class ParcelCreate(BaseModel):
    parcel_code: Optional[str] = None
    administrative_area_id: Optional[str] = None
    display_label: str
    land_use: Optional[str] = "Residential"
    reported_area: Optional[float] = None
    area_unit: str = "sq_meters"
    geometry: Optional[Dict[str, Any]] = None

class ParcelUpdate(BaseModel):
    parcel_code: Optional[str] = None
    administrative_area_id: Optional[str] = None
    display_label: Optional[str] = None
    land_use: Optional[str] = None
    reported_area: Optional[float] = None
    area_unit: Optional[str] = None
    status: Optional[str] = None
    geometry: Optional[Dict[str, Any]] = None

class LayerOut(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    dataset_id: Optional[str] = None
    layer_type: str
    style: Optional[Dict[str, Any]] = None
    is_enabled: bool
    visibility_scope: str
    created_at: datetime

    class Config:
        from_attributes = True

class LayerCreate(BaseModel):
    name: str
    description: Optional[str] = None
    dataset_id: Optional[str] = None
    layer_type: str = "vector"
    style: Optional[Dict[str, Any]] = None
    is_enabled: bool = True
    visibility_scope: str = "public"
