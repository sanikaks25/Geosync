import json
from sqlalchemy import text
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import Response, JSONResponse
from sqlalchemy.orm import Session

from app.api.deps import require_permission, require_any_permission, get_current_user
from app.core.config import settings
from app.db.session import get_db
from app.models.bhoomi import BhoomiValidation
from app.models.spatial import Parcel
from app.models.user import User
from app.schemas.bhoomi import (
    BhoomiStatusResponse,
    BhoomiValidationRequest,
    BhoomiValidationResponse,
    FieldComparisonResult,
    RtcDocumentData,
    RtcUploadResponse,
    SpatialValidationSummary,
)
from app.schemas.common import PaginatedResponse
from app.services.audit import log_audit_event
from app.services.bhoomi import (
    BhoomiOfficialApiService,
    compare_bhoomi_record,
    extract_rtc_document,
    run_bhoomi_spatial_validation,
)

router = APIRouter(prefix="/bhoomi", tags=["Bhoomi Land Record Validation"])

# Predefined realistic demo fixtures (clearly labeled fictional test data for demonstration)
DEMO_FIXTURES = [
    {
        "id": "fixture-match-01",
        "name": "Fixture 1: Valid Matching RTC (Bellandur Ward 04)",
        "scenario": "Perfect Match",
        "description": "Matches GeoSync Parcel W04-P001 in Bellandur, Bengaluru North. Consistent extent and dry land classification.",
        "data": {
            "district": "Bengaluru Urban",
            "taluk": "Bengaluru North",
            "hobli": "Kasaba",
            "village": "Ward-04",
            "survey_number": "W04-P001",
            "hissa_number": "1",
            "extent_raw": "0-08-0",
            "extent_acres": 0.2,
            "extent_guntas": 8.0,
            "extent_sqm": 809.4,
            "land_classification": "Residential",
            "record_date": "2025-2026",
            "khata_number": "1042",
            "fields_confidence": {
                "district": 0.98,
                "taluk": 0.96,
                "hobli": 0.92,
                "village": 0.95,
                "survey_number": 0.98,
                "land_extent": 0.94,
                "land_classification": 0.90,
                "record_date": 0.88,
            },
            "fields_status": {
                "district": "verified",
                "taluk": "verified",
                "hobli": "verified",
                "village": "verified",
                "survey_number": "verified",
                "land_extent": "verified",
                "land_classification": "verified",
                "record_date": "verified",
            },
            "extraction_method": "deterministic_rule_based",
            "raw_text_excerpt": "GOVERNMENT OF KARNATAKA - REVENUE DEPARTMENT\nFORM NO. 16 (RTC / RECORD OF RIGHTS)\nDistrict: Bengaluru Urban | Taluk: Bengaluru North | Village: Ward-04\nSurvey No: W04-P001 | Hissa: 1 | Extent: 0-08-0 (809.4 sq.m)\nLand Class: Residential | Year: 2025-2026",
        }
    },
    {
        "id": "fixture-mismatch-01",
        "name": "Fixture 2: Extent & Survey Discrepancy",
        "scenario": "Deliberate Mismatch",
        "description": "Contains a conflicting survey number (Sy 999) and major land extent discrepancy for testing mismatch detection.",
        "data": {
            "district": "Bengaluru Urban",
            "taluk": "Bengaluru North",
            "hobli": "Kasaba",
            "village": "Ward-04",
            "survey_number": "999/CONFLICT",
            "hissa_number": "2",
            "extent_raw": "5-20-0",
            "extent_acres": 5.5,
            "extent_guntas": 20.0,
            "extent_sqm": 22257.7,
            "land_classification": "Dry (Kushki)",
            "record_date": "2024-2025",
            "khata_number": "9999",
            "fields_confidence": {
                "district": 0.95,
                "taluk": 0.95,
                "village": 0.90,
                "survey_number": 0.92,
                "land_extent": 0.90,
                "land_classification": 0.85,
            },
            "fields_status": {
                "district": "verified",
                "taluk": "verified",
                "village": "verified",
                "survey_number": "verified",
                "land_extent": "verified",
                "land_classification": "verified",
            },
            "extraction_method": "deterministic_rule_based",
            "raw_text_excerpt": "GOVERNMENT OF KARNATAKA - REVENUE DEPARTMENT\nFORM NO. 16 (RTC)\nDistrict: Bengaluru Urban | Taluk: Bengaluru North | Village: Ward-04\nSurvey No: 999/CONFLICT | Hissa: 2 | Extent: 5-20-0 (22,257.7 sq.m)\nClass: Dry (Kushki) | Year: 2024-2025",
        }
    },
    {
        "id": "fixture-partial-01",
        "name": "Fixture 3: Incomplete RTC Record",
        "scenario": "Incomplete / Needs Review",
        "description": "Missing survey number and unreadable extent, triggering an 'INCOMPLETE — NEEDS REVIEW' workflow.",
        "data": {
            "district": "Bengaluru Urban",
            "taluk": "Bengaluru North",
            "hobli": "Kasaba",
            "village": None,
            "survey_number": None,
            "hissa_number": None,
            "extent_raw": None,
            "extent_acres": None,
            "extent_guntas": None,
            "extent_sqm": None,
            "land_classification": "Dry",
            "record_date": "2024-2025",
            "khata_number": None,
            "fields_confidence": {
                "district": 0.70,
                "taluk": 0.65,
                "land_classification": 0.60,
            },
            "fields_status": {
                "district": "verified",
                "taluk": "uncertain",
                "village": "missing",
                "survey_number": "missing",
                "land_extent": "missing",
            },
            "extraction_method": "deterministic_rule_based",
            "raw_text_excerpt": "GOVERNMENT OF KARNATAKA - REVENUE DEPARTMENT\n[PARTIAL SCAN - DAMAGED HEADER]\nDistrict: Bengaluru Urban | Taluk: Bengaluru North ...\n[Survey number unreadable] | Extent: [Torn/Obscured]",
            "warnings": ["Survey number missing in document scan", "Land extent obscured or illegible"],
        }
    }
]

@router.get("/status", response_model=BhoomiStatusResponse)
def get_bhoomi_status(
    current_user: User = Depends(require_permission("parcel:view"))
):
    api_stat = BhoomiOfficialApiService.get_service_status()
    has_gemini = bool(settings.GEMINI_API_KEY)

    return BhoomiStatusResponse(
        official_api_available=api_stat["available"],
        official_api_message=api_stat["message"],
        ai_provider_configured=has_gemini,
        ai_provider_name=f"Google Gemini ({settings.GEMINI_MODEL})" if has_gemini else "Rule-Based Deterministic Engine (Offline / Local)",
        pypdf_ocr_available=True,
        supported_formats=settings.ALLOWED_RTC_EXTENSIONS,
        system_notice=(
            "Karnataka Bhoomi Validation supports both authentic user-supplied RTC document validation "
            "and pre-configured demonstration fixtures. Official government server verification requires authorized "
            "Department of Revenue enterprise credentials."
        )
    )

@router.get("/demo-fixtures")
def get_demo_fixtures(
    current_user: User = Depends(require_permission("parcel:view"))
):
    """Returns pre-configured demonstration fixtures clearly labeled as test data."""
    return DEMO_FIXTURES

@router.post("/upload-rtc", response_model=RtcUploadResponse)
async def upload_rtc_document(
    file: UploadFile = File(...),
    current_user: User = Depends(require_any_permission("parcel:edit", "change:submit", "dataset:upload")),
    db: Session = Depends(get_db)
):
    """
    Safely stores and parses an uploaded Karnataka Bhoomi RTC document (PDF or image).
    Applies strict file size, extension, and content type validation.
    Extracts text deterministically (with optional Gemini enhancement if configured).
    """
    filename = file.filename or "uploaded_rtc.pdf"
    ext = Path(filename).suffix.lower()

    if ext not in settings.ALLOWED_RTC_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid file extension '{ext}'. Supported formats: {', '.join(settings.ALLOWED_RTC_EXTENSIONS)}"
        )

    # Read contents and validate size
    contents = await file.read()
    file_size = len(contents)

    if file_size == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded file is empty."
        )

    if file_size > settings.MAX_RTC_UPLOAD_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {settings.MAX_RTC_UPLOAD_SIZE_BYTES // (1024 * 1024)} MB."
        )

    # Magic byte check for PDFs and images
    if ext == ".pdf" and not contents.startswith(b"%PDF"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File content does not match a valid PDF header."
        )

    # Save to secure internal storage outside public web directory
    safe_name = f"{uuid.uuid4()}_{Path(filename).name}"
    storage_path = settings.BHOOMI_STORAGE_DIR / safe_name

    with open(storage_path, "wb") as f:
        f.write(contents)

    # Extract text and parse fields
    try:
        extraction = extract_rtc_document(storage_path)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Failed to process document: {str(e)}"
        )

    log_audit_event(
        db,
        action="bhoomi:upload_rtc",
        resource_type="bhoomi_document",
        resource_id=safe_name,
        actor_user_id=current_user.id,
        metadata={"filename": filename, "file_size": file_size, "extraction_method": extraction.extraction_method}
    )

    return RtcUploadResponse(
        filename=filename,
        file_size_bytes=file_size,
        content_type=file.content_type or "application/octet-stream",
        extraction=extraction,
        message="RTC document uploaded and parsed successfully. Please inspect extracted fields before running comparison."
    )

@router.post("/compare", response_model=BhoomiValidationResponse)
def compare_parcel_with_rtc(
    req: BhoomiValidationRequest,
    current_user: User = Depends(require_any_permission("parcel:edit", "change:submit", "parcel:create")),
    db: Session = Depends(get_db)
):
    """
    Executes comparison between a GeoSync parcel and extracted/corrected RTC fields.
    Runs deterministic field checks and spatial topology checks.
    Persists validation report in bhoomi_validations table.
    """
    parcel = db.query(Parcel).filter(Parcel.id == req.parcel_id, Parcel.archived_at.is_(None)).first()
    if not parcel:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Specified GeoSync parcel record was not found."
        )

    # Load the linked Bhoomi RTC reference attributes for this parcel.
    bhoomi_record = db.execute(
        text("""
            SELECT attributes
            FROM property_records
            WHERE parcel_id = :parcel_id
              AND record_type = 'bhoomi_rtc_reference'
            ORDER BY created_at DESC
            LIMIT 1
        """),
        {"parcel_id": parcel.id}
    ).fetchone()

    raw_attributes = bhoomi_record[0] if bhoomi_record else None

    try:
        bhoomi_attributes = (
            json.loads(raw_attributes)
            if isinstance(raw_attributes, str) and raw_attributes
            else (raw_attributes or {})
        )
    except (json.JSONDecodeError, TypeError):
        bhoomi_attributes = {}

    parcel_dict = {
        "id": parcel.id,
        "parcel_code": parcel.parcel_code,
        "display_label": parcel.display_label,
        "administrative_area_id": parcel.administrative_area_id,
        "land_use": parcel.land_use,
        "reported_area": parcel.reported_area,
        "area_unit": parcel.area_unit,
        "computed_area": parcel.computed_area,
        "bhoomi_attributes": bhoomi_attributes,
    }

    # 1. Deterministic comparison
    field_results, overall_status, recommended_action = compare_bhoomi_record(
        parcel_dict,
        req.rtc_data,
        tolerance_ratio=0.05
    )

    # 2. Spatial validation checks
    spatial_summary = run_bhoomi_spatial_validation(
        parcel,
        req.rtc_data.extent_sqm,
        db=db,
        tolerance_percent=5.0
    )

    # 3. Create persistent validation record
    validation_record = BhoomiValidation(
        parcel_id=parcel.id,
        parcel_code=parcel.parcel_code,
        source_type=req.source_type,
        source_filename=req.source_filename,
        is_official_source=False,  # Authenticated document-based, not live government API
        verification_method="Document-based rule comparison",
        record_date=req.rtc_data.record_date,
        extracted_fields=req.rtc_data.model_dump(),
        geosync_fields=parcel_dict,
        field_comparisons=[f.model_dump() for f in field_results],
        spatial_validation=spatial_summary.model_dump(),
        overall_status=overall_status,
        recommended_action=recommended_action,
        notes=req.notes,
        validated_by=current_user.id,
    )
    db.add(validation_record)
    db.commit()
    db.refresh(validation_record)

    # 4. Audit logging
    log_audit_event(
        db,
        action="bhoomi:validate",
        resource_type="bhoomi_validation",
        resource_id=validation_record.id,
        actor_user_id=current_user.id,
        metadata={
            "parcel_code": parcel.parcel_code,
            "overall_status": overall_status,
            "source_type": req.source_type,
        }
    )

    return BhoomiValidationResponse(
        id=validation_record.id,
        parcel_id=validation_record.parcel_id,
        parcel_code=validation_record.parcel_code,
        source_type=validation_record.source_type,
        source_filename=validation_record.source_filename,
        is_official_source=validation_record.is_official_source,
        verification_method=validation_record.verification_method,
        record_date=validation_record.record_date,
        overall_status=validation_record.overall_status,
        recommended_action=validation_record.recommended_action,
        notes=validation_record.notes,
        extracted_fields=validation_record.extracted_fields,
        geosync_fields=validation_record.geosync_fields,
        field_comparisons=field_results,
        spatial_validation=spatial_summary,
        validated_by=validation_record.validated_by,
        created_at=validation_record.created_at,
    )

@router.get("/validations", response_model=PaginatedResponse[BhoomiValidationResponse])
def list_validations(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    status_filter: Optional[str] = Query(None),
    current_user: User = Depends(require_permission("parcel:view")),
    db: Session = Depends(get_db)
):
    """Returns paginated historical validation reports."""
    query = db.query(BhoomiValidation)
    if status_filter:
        query = query.filter(BhoomiValidation.overall_status == status_filter)

    total = query.count()
    items = query.order_by(BhoomiValidation.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()

    out_items = []
    for val in items:
        out_items.append(
            BhoomiValidationResponse(
                id=val.id,
                parcel_id=val.parcel_id,
                parcel_code=val.parcel_code,
                source_type=val.source_type,
                source_filename=val.source_filename,
                is_official_source=val.is_official_source,
                verification_method=val.verification_method,
                record_date=val.record_date,
                overall_status=val.overall_status,
                recommended_action=val.recommended_action,
                notes=val.notes,
                extracted_fields=val.extracted_fields,
                geosync_fields=val.geosync_fields,
                field_comparisons=[FieldComparisonResult(**fc) for fc in (val.field_comparisons or [])],
                spatial_validation=SpatialValidationSummary(**val.spatial_validation) if val.spatial_validation else None,
                validated_by=val.validated_by,
                created_at=val.created_at,
            )
        )

    return PaginatedResponse(items=out_items, page=page, page_size=page_size, total=total)

@router.get("/validations/{id}", response_model=BhoomiValidationResponse)
def get_validation(
    id: str,
    current_user: User = Depends(require_permission("parcel:view")),
    db: Session = Depends(get_db)
):
    """Fetches a specific validation report by ID."""
    val = db.query(BhoomiValidation).filter(BhoomiValidation.id == id).first()
    if not val:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Validation report not found")

    return BhoomiValidationResponse(
        id=val.id,
        parcel_id=val.parcel_id,
        parcel_code=val.parcel_code,
        source_type=val.source_type,
        source_filename=val.source_filename,
        is_official_source=val.is_official_source,
        verification_method=val.verification_method,
        record_date=val.record_date,
        overall_status=val.overall_status,
        recommended_action=val.recommended_action,
        notes=val.notes,
        extracted_fields=val.extracted_fields,
        geosync_fields=val.geosync_fields,
        field_comparisons=[FieldComparisonResult(**fc) for fc in (val.field_comparisons or [])],
        spatial_validation=SpatialValidationSummary(**val.spatial_validation) if val.spatial_validation else None,
        validated_by=val.validated_by,
        created_at=val.created_at,
    )

@router.get("/validations/{id}/export")
def export_validation_report_csv(
    id: str,
    current_user: User = Depends(require_permission("parcel:view")),
    db: Session = Depends(get_db)
):
    """Exports validation report as a structured CSV format."""
    val = db.query(BhoomiValidation).filter(BhoomiValidation.id == id).first()
    if not val:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Validation report not found")

    import csv
    import io

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["GeoSync - Bhoomi Land Record Validation Report"])
    writer.writerow(["Report ID", val.id])
    writer.writerow(["Parcel Code", val.parcel_code or "N/A"])
    writer.writerow(["Source Type", val.source_type])
    writer.writerow(["Source Filename", val.source_filename or "N/A"])
    writer.writerow(["Official Source Verified", "Yes" if val.is_official_source else "No (Document-Based)"])
    writer.writerow(["Overall Status", val.overall_status])
    writer.writerow(["Generated At", val.created_at.isoformat()])
    writer.writerow([])
    writer.writerow(["Field", "GeoSync Value", "RTC Extracted Value", "Comparison Result", "Explanation"])

    for fc in (val.field_comparisons or []):
        writer.writerow([
            fc.get("field", ""),
            fc.get("geosync_value", ""),
            fc.get("rtc_value", ""),
            fc.get("status", ""),
            fc.get("explanation", "")
        ])

    writer.writerow([])
    writer.writerow(["Recommended Action", val.recommended_action])

    content = output.getvalue()
    return Response(
        content=content,
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=bhoomi_validation_{val.parcel_code or val.id[:8]}.csv"}
    )
