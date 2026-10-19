import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import relationship
from app.models.user import Base

class Dataset(Base):
    __tablename__ = "datasets"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String(255), nullable=False, index=True)
    description = Column(Text, nullable=True)
    source_name = Column(String(255), nullable=False)
    source_uri = Column(String(500), nullable=True)
    licence_note = Column(String(500), nullable=True)
    data_type = Column(String(100), nullable=False)  # cadastral_parcels, property_register, survey_observations, etc.
    source_crs = Column(String(50), nullable=True)   # EPSG:4326, etc.
    target_crs = Column(String(50), default="EPSG:4326", nullable=False)
    status = Column(String(50), default="uploaded", nullable=False, index=True)  # uploaded, queued, validating, needs_mapping, processing, review_required, ready, archived, failed
    checksum = Column(String(64), nullable=True)
    storage_key = Column(String(500), nullable=True)
    feature_count = Column(Integer, default=0, nullable=False)
    created_by = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)
    archived_at = Column(DateTime, nullable=True)

    creator = relationship("User", back_populates="datasets")
    versions = relationship("DatasetVersion", back_populates="dataset", cascade="all, delete-orphan")
    jobs = relationship("ProcessingJob", back_populates="dataset", cascade="all, delete-orphan")

class DatasetVersion(Base):
    __tablename__ = "dataset_versions"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    dataset_id = Column(String(36), ForeignKey("datasets.id", ondelete="CASCADE"), nullable=False, index=True)
    version_number = Column(Integer, default=1, nullable=False)
    checksum = Column(String(64), nullable=True)
    source_date = Column(String(50), nullable=True)
    metadata_json = Column(JSON, nullable=True)  # schema, encoding, bounds, geometry_types
    created_by = Column(String(36), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    dataset = relationship("Dataset", back_populates="versions")
    features = relationship("SourceFeature", back_populates="version", cascade="all, delete-orphan")
    field_mappings = relationship("FieldMapping", back_populates="version", cascade="all, delete-orphan")

class ProcessingJob(Base):
    __tablename__ = "processing_jobs"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    dataset_id = Column(String(36), ForeignKey("datasets.id", ondelete="CASCADE"), nullable=True, index=True)
    dataset_version_id = Column(String(36), ForeignKey("dataset_versions.id", ondelete="SET NULL"), nullable=True)
    job_type = Column(String(50), nullable=False)  # inspection, validation, mapping, publish, matching, export
    status = Column(String(50), default="queued", nullable=False, index=True)  # queued, running, succeeded, succeeded_with_warnings, failed, cancelled
    progress = Column(Integer, default=0, nullable=False)  # 0 to 100
    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    counts_json = Column(JSON, nullable=True)  # {"total": 100, "valid": 95, "invalid": 5}
    error_summary = Column(Text, nullable=True)
    config_version = Column(String(50), nullable=True)
    created_by = Column(String(36), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    dataset = relationship("Dataset", back_populates="jobs")

class FieldMapping(Base):
    __tablename__ = "field_mappings"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    dataset_version_id = Column(String(36), ForeignKey("dataset_versions.id", ondelete="CASCADE"), nullable=False, index=True)
    mapping_json = Column(JSON, nullable=False)  # {"source_field": "canonical_field"}
    target_schema_version = Column(String(50), default="1.0", nullable=False)
    created_by = Column(String(36), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    version = relationship("DatasetVersion", back_populates="field_mappings")
