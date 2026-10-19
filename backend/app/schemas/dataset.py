from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field

class DatasetCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    description: Optional[str] = None
    source_name: str = Field(..., min_length=2, max_length=255)
    source_uri: Optional[str] = None
    licence_note: Optional[str] = "Synthetic demonstration data; no real personal information"
    data_type: str = "cadastral_parcels"
    source_crs: Optional[str] = None
    target_crs: str = "EPSG:4326"

class DatasetUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    source_crs: Optional[str] = None
    target_crs: Optional[str] = None
    status: Optional[str] = None

class DatasetVersionOut(BaseModel):
    id: str
    dataset_id: str
    version_number: int
    checksum: Optional[str] = None
    source_date: Optional[str] = None
    metadata_json: Optional[Dict[str, Any]] = None
    created_at: datetime

    class Config:
        from_attributes = True

class DatasetOut(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    source_name: str
    source_uri: Optional[str] = None
    licence_note: Optional[str] = None
    data_type: str
    source_crs: Optional[str] = None
    target_crs: str
    status: str
    checksum: Optional[str] = None
    storage_key: Optional[str] = None
    feature_count: int
    created_by: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    archived_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class ProcessingJobOut(BaseModel):
    id: str
    dataset_id: Optional[str] = None
    dataset_version_id: Optional[str] = None
    job_type: str
    status: str
    progress: int
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    counts_json: Optional[Dict[str, Any]] = None
    error_summary: Optional[str] = None
    config_version: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class FieldMappingCreate(BaseModel):
    mapping_json: Dict[str, str]  # {"raw_col": "canonical_col"}
    target_schema_version: str = "1.0"

class FieldMappingOut(BaseModel):
    id: str
    dataset_version_id: str
    mapping_json: Dict[str, str]
    target_schema_version: str
    created_at: datetime

    class Config:
        from_attributes = True

class UploadResponse(BaseModel):
    dataset_id: str
    dataset_version_id: str
    job_id: str
    filename: str
    file_size_bytes: int
    checksum: str
    source_crs_detected: Optional[str] = None
    requires_crs_confirmation: bool = False
    inferred_fields: List[str] = []
    status: str
