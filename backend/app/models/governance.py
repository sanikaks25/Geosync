import uuid
from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import relationship
from app.models.user import Base

class RecordVersion(Base):
    __tablename__ = "record_versions"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    canonical_type = Column(String(50), default="parcel", nullable=False)
    canonical_id = Column(String(36), nullable=False, index=True)
    version_number = Column(Integer, nullable=False)
    snapshot = Column(JSON, nullable=False)  # full attributes and geometry GeoJSON
    change_summary = Column(String(500), nullable=True)
    changed_by = Column(String(36), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    approval_status = Column(String(50), default="approved", nullable=False)

class ChangeProposal(Base):
    __tablename__ = "change_proposals"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    canonical_type = Column(String(50), default="parcel", nullable=False)
    canonical_id = Column(String(36), nullable=False, index=True)
    proposed_patch = Column(JSON, nullable=False)
    status = Column(String(50), default="pending", nullable=False, index=True)  # pending, approved, rejected, cancelled
    submitted_by = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    reviewer_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    rationale = Column(Text, nullable=False)
    decision_note = Column(Text, nullable=True)
    submitted_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    decided_at = Column(DateTime, nullable=True)

class SavedFilter(Base):
    __tablename__ = "saved_filters"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    owner_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(255), nullable=False)
    resource_type = Column(String(50), nullable=False)
    filter_definition = Column(JSON, nullable=False)
    is_shared = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

class Report(Base):
    __tablename__ = "reports"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String(255), nullable=False)
    report_type = Column(String(100), nullable=False)  # quality_summary, completeness, discrepancy_analysis, processing_status
    parameters = Column(JSON, nullable=True)
    result_summary = Column(JSON, nullable=True)
    created_by = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

class Export(Base):
    __tablename__ = "exports"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    requested_by = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    format = Column(String(50), nullable=False)  # geojson, csv, shapefile_zip
    filters = Column(JSON, nullable=True)
    status = Column(String(50), default="queued", nullable=False)  # queued, processing, completed, failed
    storage_key = Column(String(500), nullable=True)
    expires_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    completed_at = Column(DateTime, nullable=True)

class Notification(Base):
    __tablename__ = "notifications"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    type = Column(String(50), default="info", nullable=False)  # info, success, warning, error
    title = Column(String(255), nullable=False)
    body = Column(Text, nullable=False)
    resource_type = Column(String(50), nullable=True)
    resource_id = Column(String(36), nullable=True)
    read_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

class AuditEvent(Base):
    __tablename__ = "audit_events"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    actor_user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    action = Column(String(100), nullable=False, index=True)  # auth:login, parcel:edit, change:approve, dataset:upload, etc.
    resource_type = Column(String(50), nullable=False)
    resource_id = Column(String(36), nullable=True, index=True)
    outcome = Column(String(50), default="success", nullable=False)  # success, failure, denied
    request_id = Column(String(100), nullable=True)
    ip_hash_or_redacted = Column(String(100), nullable=True)
    metadata_json = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False, index=True)

class SystemSetting(Base):
    __tablename__ = "system_settings"
    key = Column(String(100), primary_key=True)
    value_json = Column(JSON, nullable=False)
    updated_by = Column(String(36), nullable=True)
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)
