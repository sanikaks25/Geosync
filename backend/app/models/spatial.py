import uuid
from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, JSON, Numeric, String, Text
from sqlalchemy.orm import relationship
from app.models.user import Base
from app.db.spatial import GeometryType

class SourceFeature(Base):
    __tablename__ = "source_features"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    dataset_version_id = Column(String(36), ForeignKey("dataset_versions.id", ondelete="CASCADE"), nullable=False, index=True)
    source_feature_key = Column(String(255), nullable=True, index=True)
    attributes = Column(JSON, nullable=True)
    geom = Column(GeometryType, nullable=True)
    validation_status = Column(String(50), default="valid", nullable=False)  # valid, invalid_geom, missing_fields, warning
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    version = relationship("DatasetVersion", back_populates="features")
    links = relationship("SourceRecordLink", back_populates="source_feature", cascade="all, delete-orphan")

class Parcel(Base):
    __tablename__ = "parcels"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    parcel_code = Column(String(100), nullable=True, index=True)
    administrative_area_id = Column(String(100), nullable=True, index=True)  # Ward / Zone identifier
    display_label = Column(String(255), nullable=False)
    land_use = Column(String(100), nullable=True, index=True)  # Residential, Commercial, Industrial, Mixed, Public/Civic, Agricultural
    reported_area = Column(Float, nullable=True)
    area_unit = Column(String(50), default="sq_meters", nullable=False)
    computed_area = Column(Float, nullable=True)
    status = Column(String(50), default="approved", nullable=False, index=True)  # draft, pending_review, approved, rejected, archived
    geom = Column(GeometryType, nullable=True)
    
    # Bounding box coordinates for spatial filtering & index
    min_lon = Column(Float, nullable=True, index=True)
    min_lat = Column(Float, nullable=True, index=True)
    max_lon = Column(Float, nullable=True, index=True)
    max_lat = Column(Float, nullable=True, index=True)
    
    current_version_id = Column(String(36), nullable=True)
    created_by = Column(String(36), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)
    archived_at = Column(DateTime, nullable=True)

    property_records = relationship("PropertyRecord", back_populates="parcel", cascade="all, delete-orphan")

class PropertyRecord(Base):
    __tablename__ = "property_records"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    parcel_id = Column(String(36), ForeignKey("parcels.id", ondelete="SET NULL"), nullable=True, index=True)
    external_property_id = Column(String(100), nullable=True, index=True)
    address_text = Column(String(500), nullable=True, index=True)
    record_type = Column(String(50), default="municipal_tax", nullable=False)  # municipal_tax, registry, utility_survey
    attributes = Column(JSON, nullable=True)
    status = Column(String(50), default="approved", nullable=False)
    source_authority = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    parcel = relationship("Parcel", back_populates="property_records")

class SourceRecordLink(Base):
    __tablename__ = "source_record_links"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    source_feature_id = Column(String(36), ForeignKey("source_features.id", ondelete="CASCADE"), nullable=False, index=True)
    canonical_type = Column(String(50), default="parcel", nullable=False)
    canonical_id = Column(String(36), nullable=False, index=True)
    link_type = Column(String(50), default="derived", nullable=False)  # exact, manual, fuzzy_match, spatial_intersection
    match_score = Column(Float, nullable=True)
    evidence = Column(JSON, nullable=True)
    decision_status = Column(String(50), default="approved", nullable=False)  # approved, pending, rejected
    decided_by = Column(String(36), nullable=True)
    decided_at = Column(DateTime, nullable=True)

    source_feature = relationship("SourceFeature", back_populates="links")

class Layer(Base):
    __tablename__ = "layers"
    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String(255), nullable=False)
    description = Column(String(500), nullable=True)
    dataset_id = Column(String(36), ForeignKey("datasets.id", ondelete="CASCADE"), nullable=True, index=True)
    layer_type = Column(String(50), default="vector", nullable=False)  # vector, base, boundary, overlay
    style = Column(JSON, nullable=True)  # color, fillOpacity, strokeWidth
    is_enabled = Column(Boolean, default=True, nullable=False)
    visibility_scope = Column(String(50), default="public", nullable=False)
    created_by = Column(String(36), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
