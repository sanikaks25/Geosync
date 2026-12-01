import uuid
from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, ForeignKey, JSON, String, Text
from sqlalchemy.orm import relationship
from app.models.user import Base

class BhoomiValidation(Base):
    __tablename__ = "bhoomi_validations"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    parcel_id = Column(String(36), ForeignKey("parcels.id", ondelete="SET NULL"), nullable=True, index=True)
    parcel_code = Column(String(100), nullable=True, index=True)

    # Source provenance
    source_type = Column(String(50), default="document_upload", nullable=False)  # document_upload, demo_fixture, official_api
    source_filename = Column(String(255), nullable=True)
    is_official_source = Column(Boolean, default=False, nullable=False)  # True only if direct authenticated government connection
    verification_method = Column(String(100), default="Document-based rule comparison", nullable=False)

    # Document metadata
    record_date = Column(String(50), nullable=True)  # e.g., "2024-2025" or extracted date

    # Structured data
    extracted_fields = Column(JSON, nullable=False)  # RTC fields: district, taluk, hobli, village, survey_no, hissa_no, extent, etc.
    geosync_fields = Column(JSON, nullable=False)    # Parcel fields at comparison time
    field_comparisons = Column(JSON, nullable=False) # List of field match results and explanations
    spatial_validation = Column(JSON, nullable=True) # Geometry checks, CRS check, area discrepancy

    # Outcomes
    overall_status = Column(String(100), nullable=False, index=True)
    # Statuses:
    # 'MATCHED — DOCUMENT-BASED COMPARISON'
    # 'MISMATCH FOUND'
    # 'INCOMPLETE — NEEDS REVIEW'
    # 'SOURCE NOT AUTHENTICATED'
    # 'OFFICIAL SOURCE VERIFIED'

    recommended_action = Column(Text, nullable=False)
    notes = Column(Text, nullable=True)

    # Audit & User tracking
    validated_by = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False, index=True)

    parcel = relationship("Parcel", foreign_keys=[parcel_id])
    validator = relationship("User", foreign_keys=[validated_by])
