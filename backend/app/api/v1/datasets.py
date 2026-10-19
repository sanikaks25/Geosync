import hashlib
import shutil
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.api.deps import require_permission, get_current_user
from app.db.session import get_db
from app.models import (
    Dataset,
    DatasetVersion,
    ProcessingJob,
    FieldMapping,
    User,
    Layer,
)
from app.schemas.common import PaginatedResponse
from app.schemas.dataset import (
    DatasetCreate,
    DatasetUpdate,
    DatasetOut,
    DatasetVersionOut,
    FieldMappingCreate,
    FieldMappingOut,
    UploadResponse,
)
from app.services.audit import log_audit_event
from app.services.ingestion.inspector import inspect_file
from app.services.ingestion.processor import process_dataset_job

router = APIRouter(prefix="/datasets", tags=["Datasets"])

@router.get("", response_model=PaginatedResponse[DatasetOut])
def list_datasets(
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
    search: Optional[str] = None,
    status_filter: Optional[str] = None,
    current_user: User = Depends(require_permission("dataset:view")),
    db: Session = Depends(get_db)
):
    query = db.query(Dataset).filter(Dataset.archived_at.is_(None))
    if search:
        query = query.filter(
            (Dataset.name.ilike(f"%{search}%")) |
            (Dataset.source_name.ilike(f"%{search}%")) |
            (Dataset.data_type.ilike(f"%{search}%"))
        )
    if status_filter:
        query = query.filter(Dataset.status == status_filter)

    total = query.count()
    items = query.order_by(Dataset.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return PaginatedResponse(items=items, page=page, page_size=page_size, total=total)

@router.post("", response_model=DatasetOut, status_code=status.HTTP_201_CREATED)
def create_dataset(
    req: DatasetCreate,
    current_user: User = Depends(require_permission("dataset:upload")),
    db: Session = Depends(get_db)
):
    dataset = Dataset(
        name=req.name,
        description=req.description,
        source_name=req.source_name,
        source_uri=req.source_uri,
        licence_note=req.licence_note,
        data_type=req.data_type,
        source_crs=req.source_crs,
        target_crs=req.target_crs,
        status="uploaded",
        created_by=current_user.id,
    )
    db.add(dataset)
    db.commit()
    db.refresh(dataset)

    log_audit_event(
        db,
        action="dataset:create",
        resource_type="dataset",
        resource_id=dataset.id,
        actor_user_id=current_user.id,
        metadata={"name": req.name, "data_type": req.data_type}
    )

    return dataset

@router.get("/{id}", response_model=DatasetOut)
def get_dataset(
    id: str,
    current_user: User = Depends(require_permission("dataset:view")),
    db: Session = Depends(get_db)
):
    dataset = db.query(Dataset).filter(Dataset.id == id, Dataset.archived_at.is_(None)).first()
    if not dataset:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dataset not found")
    return dataset

@router.post("/{id}/uploads", response_model=UploadResponse)
async def upload_dataset_file(
    id: str,
    file: UploadFile = File(...),
    source_crs: Optional[str] = Form(None),
    target_crs: Optional[str] = Form("EPSG:4326"),
    current_user: User = Depends(require_permission("dataset:upload")),
    db: Session = Depends(get_db)
):
    dataset = db.query(Dataset).filter(Dataset.id == id, Dataset.archived_at.is_(None)).first()
    if not dataset:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dataset not found")

    ext = Path(file.filename or "").suffix.lower()
    if ext not in settings.ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Unsupported file format '{ext}'. Allowed formats: {', '.join(settings.ALLOWED_EXTENSIONS)}"
        )

    # Save to storage with hash calculation
    upload_dir = settings.STORAGE_DIR / "uploads" / dataset.id
    upload_dir.mkdir(parents=True, exist_ok=True)
    stored_path = upload_dir / f"source_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}{ext}"

    hasher = hashlib.sha256()
    file_size = 0

    with open(stored_path, "wb") as buffer:
        while chunk := await file.read(1024 * 1024):  # 1MB chunk
            file_size += len(chunk)
            if file_size > settings.MAX_UPLOAD_SIZE_BYTES:
                buffer.close()
                stored_path.unlink(missing_ok=True)
                raise HTTPException(
                    status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                    detail=f"File exceeds maximum allowed size ({settings.MAX_UPLOAD_SIZE_BYTES // (1024*1024)} MB)"
                )
            hasher.update(chunk)
            buffer.write(chunk)

    checksum = hasher.hexdigest()

    # Create immutable DatasetVersion
    latest_version = db.query(DatasetVersion).filter_by(dataset_id=dataset.id).count()
    version = DatasetVersion(
        dataset_id=dataset.id,
        version_number=latest_version + 1,
        checksum=checksum,
        source_date=datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        created_by=current_user.id,
    )
    db.add(version)
    db.flush()

    # Update dataset record
    dataset.storage_key = str(stored_path)
    dataset.checksum = checksum
    if source_crs:
        dataset.source_crs = source_crs
    if target_crs:
        dataset.target_crs = target_crs
    dataset.status = "validating"
    db.commit()

    # Create inspection / processing job
    job = ProcessingJob(
        dataset_id=dataset.id,
        dataset_version_id=version.id,
        job_type="inspection",
        status="running",
        progress=20,
        started_at=datetime.now(timezone.utc),
        created_by=current_user.id,
    )
    db.add(job)
    db.commit()

    # Run inspection
    try:
        insp_result = inspect_file(stored_path)
        version.metadata_json = insp_result
        if not dataset.source_crs and insp_result.get("detected_crs"):
            dataset.source_crs = insp_result["detected_crs"]
        
        job.progress = 50
        job.counts_json = {"feature_count": insp_result.get("feature_count", 0)}
        job.status = "succeeded"
        job.completed_at = datetime.now(timezone.utc)
        
        # Check if CRS needs confirmation
        req_confirm = insp_result.get("requires_crs_confirmation", False)
        dataset.status = "needs_mapping" if not req_confirm else "review_required"
        db.commit()

        log_audit_event(
            db,
            action="dataset:upload",
            resource_type="dataset",
            resource_id=dataset.id,
            actor_user_id=current_user.id,
            metadata={"filename": file.filename, "checksum": checksum, "feature_count": insp_result.get("feature_count")}
        )

        return UploadResponse(
            dataset_id=dataset.id,
            dataset_version_id=version.id,
            job_id=job.id,
            filename=file.filename or "unknown",
            file_size_bytes=file_size,
            checksum=checksum,
            source_crs_detected=dataset.source_crs,
            requires_crs_confirmation=req_confirm,
            inferred_fields=insp_result.get("fields", []),
            status=dataset.status,
        )
    except Exception as e:
        job.status = "failed"
        job.error_summary = str(e)
        dataset.status = "failed"
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Inspection failed: {str(e)}"
        )

@router.get("/{id}/versions", response_model=List[DatasetVersionOut])
def get_dataset_versions(
    id: str,
    current_user: User = Depends(require_permission("dataset:view")),
    db: Session = Depends(get_db)
):
    return (
        db.query(DatasetVersion)
        .filter_by(dataset_id=id)
        .order_by(DatasetVersion.version_number.desc())
        .all()
    )

@router.post("/{id}/field-mapping", response_model=FieldMappingOut)
def save_field_mapping(
    id: str,
    req: FieldMappingCreate,
    current_user: User = Depends(require_permission("dataset:configure")),
    db: Session = Depends(get_db)
):
    dataset = db.query(Dataset).filter_by(id=id).first()
    if not dataset:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dataset not found")

    version = (
        db.query(DatasetVersion)
        .filter_by(dataset_id=dataset.id)
        .order_by(DatasetVersion.version_number.desc())
        .first()
    )
    if not version:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Dataset has no versions uploaded yet")

    fm = FieldMapping(
        dataset_version_id=version.id,
        mapping_json=req.mapping_json,
        target_schema_version=req.target_schema_version,
        created_by=current_user.id,
    )
    db.add(fm)
    db.commit()
    db.refresh(fm)

    log_audit_event(
        db,
        action="dataset:field_mapping_saved",
        resource_type="dataset",
        resource_id=dataset.id,
        actor_user_id=current_user.id,
        metadata={"mapping": req.mapping_json}
    )

    return fm

@router.post("/{id}/process", status_code=status.HTTP_202_ACCEPTED)
def trigger_dataset_processing(
    id: str,
    current_user: User = Depends(require_permission("dataset:process")),
    db: Session = Depends(get_db)
):
    dataset = db.query(Dataset).filter_by(id=id).first()
    if not dataset:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dataset not found")

    version = (
        db.query(DatasetVersion)
        .filter_by(dataset_id=dataset.id)
        .order_by(DatasetVersion.version_number.desc())
        .first()
    )
    if not version:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Dataset has no uploaded version to process")

    # Create Processing Job
    job = ProcessingJob(
        dataset_id=dataset.id,
        dataset_version_id=version.id,
        job_type="publish",
        status="queued",
        progress=0,
        created_by=current_user.id,
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    # Process job synchronously or via worker
    processed_job = process_dataset_job(db, job.id)

    log_audit_event(
        db,
        action="dataset:process_completed",
        resource_type="dataset",
        resource_id=dataset.id,
        actor_user_id=current_user.id,
        outcome=processed_job.status,
        metadata={"job_id": job.id, "counts": processed_job.counts_json}
    )

    return {
        "job_id": processed_job.id,
        "status": processed_job.status,
        "counts": processed_job.counts_json,
        "message": f"Processing finished with status: {processed_job.status}"
    }

@router.delete("/{id}", status_code=status.HTTP_200_OK)
def archive_dataset(
    id: str,
    current_user: User = Depends(require_permission("dataset:delete")),
    db: Session = Depends(get_db)
):
    dataset = db.query(Dataset).filter_by(id=id).first()
    if not dataset:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dataset not found")

    dataset.archived_at = datetime.now(timezone.utc)
    dataset.status = "archived"
    db.commit()

    log_audit_event(
        db,
        action="dataset:archive",
        resource_type="dataset",
        resource_id=dataset.id,
        actor_user_id=current_user.id,
        outcome="success"
    )

    return {"message": "Dataset archived successfully"}
