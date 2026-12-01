from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field

class RtcDocumentData(BaseModel):
    district: Optional[str] = Field(None, description="District name (e.g., Bengaluru Urban, Mysuru)")
    taluk: Optional[str] = Field(None, description="Taluk name (e.g., Bengaluru North, Anekal)")
    hobli: Optional[str] = Field(None, description="Hobli / Revenue Circle name (e.g., Kasaba, Varthur)")
    village: Optional[str] = Field(None, description="Village name (e.g., Bellandur, Devanahalli)")
    survey_number: Optional[str] = Field(None, description="Survey number (e.g., 45, 102, 12)")
    hissa_number: Optional[str] = Field(None, description="Hissa / subdivision number (e.g., 1, 2, 1A, *)")
    extent_acres: Optional[float] = Field(None, description="Recorded extent in acres")
    extent_guntas: Optional[float] = Field(None, description="Recorded extent in guntas")
    extent_raw: Optional[str] = Field(None, description="Original raw extent string from RTC (e.g., 2-10-0)")
    extent_sqm: Optional[float] = Field(None, description="Normalized extent in square meters")
    land_classification: Optional[str] = Field(None, description="Land classification (e.g., Dry/Kushki, Wet/Tari, Garden, Residential)")
    record_date: Optional[str] = Field(None, description="Record year or date (e.g., 2024-2025)")
    khata_number: Optional[str] = Field(None, description="Khata number if present")

    # Metadata & Quality
    overall_confidence: float = Field(0.0, description="Overall confidence score (0.0 to 1.0)")
    fields_confidence: Dict[str, float] = Field(default_factory=dict, description="Confidence per field (0.0 to 1.0)")
    fields_status: Dict[str, str] = Field(default_factory=dict, description="Status per field ('verified', 'uncertain', 'missing')")
    raw_text_excerpt: Optional[str] = Field(None, description="Sanitized excerpt of original text without personal information")
    extraction_method: str = Field("deterministic_rule_based", description="Extraction engine used ('deterministic_rule_based' or 'gemini_ai_assisted')")
    warnings: List[str] = Field(default_factory=list, description="Parser warnings or unparsed sections")

class RtcUploadResponse(BaseModel):
    filename: str
    file_size_bytes: int
    content_type: str
    extraction: RtcDocumentData
    message: str

class FieldComparisonResult(BaseModel):
    field: str
    geosync_value: Optional[Any] = None
    rtc_value: Optional[Any] = None
    status: str = Field(..., description="Match, Mismatch, Missing in GeoSync, Missing in RTC, Unable to compare, Needs review")
    rule: str
    explanation: str

class SpatialValidationSummary(BaseModel):
    is_valid_geometry: bool
    geometry_type: Optional[str] = None
    crs: str = "EPSG:4326"
    bbox: Optional[List[float]] = None
    computed_area_sqm: Optional[float] = None
    reported_area_sqm: Optional[float] = None
    rtc_area_sqm: Optional[float] = None
    area_discrepancy_percent: Optional[float] = None
    area_tolerance_percent: float = 5.0
    overlaps_detected: int = 0
    boundary_disclaimer: str = (
        "CADASTRE NOTICE: This spatial check evaluates polygon topology and CRS validity in GeoSync. "
        "An RTC text document alone does not prove official cadastral boundary geometry; "
        "an authoritative ground survey / cadastral map is required for legal boundary verification."
    )

class BhoomiValidationRequest(BaseModel):
    parcel_id: str
    rtc_data: RtcDocumentData
    source_filename: Optional[str] = "uploaded_rtc.pdf"
    source_type: str = Field("document_upload", description="'document_upload' or 'demo_fixture'")
    notes: Optional[str] = None

class BhoomiValidationResponse(BaseModel):
    id: str
    parcel_id: Optional[str] = None
    parcel_code: Optional[str] = None
    source_type: str
    source_filename: Optional[str] = None
    is_official_source: bool
    verification_method: str
    record_date: Optional[str] = None
    overall_status: str
    recommended_action: str
    notes: Optional[str] = None
    extracted_fields: Dict[str, Any]
    geosync_fields: Dict[str, Any]
    field_comparisons: List[FieldComparisonResult]
    spatial_validation: Optional[SpatialValidationSummary] = None
    validated_by: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class BhoomiStatusResponse(BaseModel):
    official_api_available: bool
    official_api_message: str
    ai_provider_configured: bool
    ai_provider_name: str
    pypdf_ocr_available: bool
    supported_formats: List[str]
    system_notice: str
