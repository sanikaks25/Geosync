from datetime import datetime, timezone
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.deps import require_permission, get_current_user
from app.db.session import get_db
from app.models import Export, User
from app.schemas.governance import ExportCreate, ExportOut
from app.services.reporting.export import generate_export_file
from app.services.audit import log_audit_event

router = APIRouter(prefix="/exports", tags=["Exports"])

@router.post("", response_model=ExportOut, status_code=status.HTTP_201_CREATED)
def create_export_job(
    req: ExportCreate,
    current_user: User = Depends(require_permission("export:create")),
    db: Session = Depends(get_db)
):
    export = Export(
        requested_by=current_user.id,
        format=req.format,
        filters=req.filters,
        status="queued",
    )
    db.add(export)
    db.commit()
    db.refresh(export)

    # Generate export file
    completed_export = generate_export_file(db, export.id)

    log_audit_event(
        db,
        action="export:create",
        resource_type="export",
        resource_id=export.id,
        actor_user_id=current_user.id,
        metadata={"format": req.format, "filters": req.filters}
    )

    return completed_export

@router.get("/{id}", response_model=ExportOut)
def get_export_status(
    id: str,
    current_user: User = Depends(require_permission("export:view")),
    db: Session = Depends(get_db)
):
    export = db.query(Export).filter_by(id=id).first()
    if not export:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Export job not found")
    return export

@router.get("/{id}/download")
def download_export_file(
    id: str,
    current_user: User = Depends(require_permission("export:view")),
    db: Session = Depends(get_db)
):
    export = db.query(Export).filter_by(id=id).first()
    if not export:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Export job not found")

    if export.status != "completed" or not export.storage_key:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Export is not ready for download (status: {export.status})"
        )

    file_path = Path(export.storage_key)
    if not file_path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Export file missing on server")

    media_type = "application/geo+json" if export.format == "geojson" else "text/csv"
    return FileResponse(
        path=file_path,
        media_type=media_type,
        filename=file_path.name
    )
