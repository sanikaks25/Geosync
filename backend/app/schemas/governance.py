from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field

class ChangeProposalCreate(BaseModel):
    canonical_type: str = "parcel"
    canonical_id: str
    proposed_patch: Dict[str, Any]
    rationale: str = Field(..., min_length=5)

class ChangeProposalDecision(BaseModel):
    decision: str = Field(..., pattern="^(approved|rejected)$")
    decision_note: Optional[str] = None

class ChangeProposalOut(BaseModel):
    id: str
    canonical_type: str
    canonical_id: str
    proposed_patch: Dict[str, Any]
    status: str
    submitted_by: Optional[str] = None
    reviewer_id: Optional[str] = None
    rationale: str
    decision_note: Optional[str] = None
    submitted_at: datetime
    decided_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class RecordVersionOut(BaseModel):
    id: str
    canonical_type: str
    canonical_id: str
    version_number: int
    snapshot: Dict[str, Any]
    change_summary: Optional[str] = None
    changed_by: Optional[str] = None
    created_at: datetime
    approval_status: str

    class Config:
        from_attributes = True

class SavedFilterCreate(BaseModel):
    name: str
    resource_type: str
    filter_definition: Dict[str, Any]
    is_shared: bool = False

class SavedFilterOut(BaseModel):
    id: str
    owner_id: str
    name: str
    resource_type: str
    filter_definition: Dict[str, Any]
    is_shared: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class ReportOut(BaseModel):
    id: str
    name: str
    report_type: str
    parameters: Optional[Dict[str, Any]] = None
    result_summary: Optional[Dict[str, Any]] = None
    created_by: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class ExportCreate(BaseModel):
    format: str = Field(..., pattern="^(geojson|csv|shapefile_zip)$")
    filters: Optional[Dict[str, Any]] = None

class ExportOut(BaseModel):
    id: str
    requested_by: Optional[str] = None
    format: str
    filters: Optional[Dict[str, Any]] = None
    status: str
    storage_key: Optional[str] = None
    expires_at: Optional[datetime] = None
    created_at: datetime
    completed_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class NotificationOut(BaseModel):
    id: str
    user_id: str
    type: str
    title: str
    body: str
    resource_type: Optional[str] = None
    resource_id: Optional[str] = None
    read_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True

class AuditEventOut(BaseModel):
    id: str
    actor_user_id: Optional[str] = None
    action: str
    resource_type: str
    resource_id: Optional[str] = None
    outcome: str
    request_id: Optional[str] = None
    ip_hash_or_redacted: Optional[str] = None
    metadata_json: Optional[Dict[str, Any]] = None
    created_at: datetime

    class Config:
        from_attributes = True

class SystemSettingOut(BaseModel):
    key: str
    value_json: Any
    updated_by: Optional[str] = None
    updated_at: datetime

    class Config:
        from_attributes = True

class DashboardSummary(BaseModel):
    total_parcels: int
    total_datasets: int
    open_quality_issues: int
    pending_match_candidates: int
    pending_change_proposals: int
    total_audit_events: int
    quality_metrics: Dict[str, Any]
    recent_jobs: List[Dict[str, Any]]
    recent_issues: List[Dict[str, Any]]
    layers_summary: List[Dict[str, Any]]
