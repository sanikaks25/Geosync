from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field

class QualityIssueOut(BaseModel):
    id: str
    dataset_id: Optional[str] = None
    source_feature_id: Optional[str] = None
    canonical_type: Optional[str] = None
    canonical_id: Optional[str] = None
    issue_type: str
    severity: str
    title: str
    details: Optional[Dict[str, Any]] = None
    status: str
    assigned_to: Optional[str] = None
    resolution_note: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    resolved_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class QualityIssueUpdate(BaseModel):
    status: Optional[str] = None  # open, assigned, in_review, resolved, dismissed, reopened
    assigned_to: Optional[str] = None
    resolution_note: Optional[str] = None

class MatchCandidateOut(BaseModel):
    id: str
    left_source_feature_id: str
    right_source_feature_id: str
    score: float
    score_band: str
    evidence: Dict[str, Any]
    rules_version: str
    status: str
    reviewed_by: Optional[str] = None
    reviewed_at: Optional[datetime] = None
    decision_note: Optional[str] = None
    created_at: datetime
    left_feature_summary: Optional[Dict[str, Any]] = None
    right_feature_summary: Optional[Dict[str, Any]] = None

    class Config:
        from_attributes = True

class MatchCandidateDecision(BaseModel):
    decision: str = Field(..., pattern="^(accepted|rejected|deferred)$")
    decision_note: Optional[str] = None
