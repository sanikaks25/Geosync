import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, Float, ForeignKey, JSON, String, Text
from sqlalchemy.orm import relationship
from app.models.user import Base

class QualityIssue(Base):
    __tablename__ = "quality_issues"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    dataset_id = Column(String(36), ForeignKey("datasets.id", ondelete="SET NULL"), nullable=True, index=True)
    source_feature_id = Column(String(36), ForeignKey("source_features.id", ondelete="SET NULL"), nullable=True, index=True)
    canonical_type = Column(String(50), nullable=True)  # parcel, property
    canonical_id = Column(String(36), nullable=True, index=True)
    issue_type = Column(String(100), nullable=False, index=True)  # invalid_geometry, spatial_overlap, missing_attribute, duplicate_identifier, area_discrepancy, crs_mismatch
    severity = Column(String(50), default="warning", nullable=False, index=True)  # info, warning, error, critical
    title = Column(String(255), nullable=False)
    details = Column(JSON, nullable=True)
    status = Column(String(50), default="open", nullable=False, index=True)  # open, assigned, in_review, resolved, dismissed, reopened
    assigned_to = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    resolution_note = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)
    resolved_at = Column(DateTime, nullable=True)

class MatchCandidate(Base):
    __tablename__ = "match_candidates"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    left_source_feature_id = Column(String(36), ForeignKey("source_features.id", ondelete="CASCADE"), nullable=False, index=True)
    right_source_feature_id = Column(String(36), ForeignKey("source_features.id", ondelete="CASCADE"), nullable=False, index=True)
    score = Column(Float, nullable=False)  # 0.00 to 1.00
    score_band = Column(String(50), nullable=False, index=True)  # high, medium, low
    evidence = Column(JSON, nullable=False)  # identifier_match, address_similarity, spatial_iou, centroid_dist
    rules_version = Column(String(50), default="v1.0", nullable=False)
    status = Column(String(50), default="pending", nullable=False, index=True)  # pending, accepted, rejected, deferred
    reviewed_by = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    reviewed_at = Column(DateTime, nullable=True)
    decision_note = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
