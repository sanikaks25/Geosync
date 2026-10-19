from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import require_permission, get_current_user
from app.db.session import get_db
from app.models import ProcessingJob, QualityIssue, User
from app.schemas.dataset import ProcessingJobOut
from app.schemas.quality import QualityIssueOut
from app.services.audit import log_audit_event

router = APIRouter(prefix="/jobs", tags=["Jobs"])

@router.get("/{id}", response_model=ProcessingJobOut)
def get_job(
    id: str,
    current_user: User = Depends(require_permission("job:view")),
    db: Session = Depends(get_db)
):
    job = db.query(ProcessingJob).filter_by(id=id).first()
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found")
    return job

@router.get("/{id}/issues", response_model=List[QualityIssueOut])
def get_job_issues(
    id: str,
    current_user: User = Depends(require_permission("issue:view")),
    db: Session = Depends(get_db)
):
    job = db.query(ProcessingJob).filter_by(id=id).first()
    if not job or not job.dataset_id:
        return []
    
    issues = (
        db.query(QualityIssue)
        .filter_by(dataset_id=job.dataset_id)
        .order_by(QualityIssue.created_at.desc())
        .all()
    )
    return issues

@router.post("/{id}/cancel", status_code=status.HTTP_200_OK)
def cancel_job(
    id: str,
    current_user: User = Depends(require_permission("job:cancel")),
    db: Session = Depends(get_db)
):
    job = db.query(ProcessingJob).filter_by(id=id).first()
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found")

    if job.status in ["succeeded", "failed", "cancelled"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Job cannot be cancelled because it is already {job.status}"
        )

    job.status = "cancelled"
    db.commit()

    log_audit_event(
        db,
        action="job:cancel",
        resource_type="job",
        resource_id=job.id,
        actor_user_id=current_user.id,
        outcome="success"
    )

    return {"message": "Job cancelled successfully"}
