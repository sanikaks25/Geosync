from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import require_permission, get_current_user
from app.db.session import get_db
from app.models import QualityIssue, User
from app.schemas.quality import QualityIssueOut, QualityIssueUpdate
from app.services.audit import log_audit_event

router = APIRouter(prefix="/quality", tags=["Quality"])

@router.get("/issues", response_model=List[QualityIssueOut])
def list_quality_issues(
    status_filter: Optional[str] = Query(None),
    severity_filter: Optional[str] = Query(None),
    issue_type: Optional[str] = Query(None),
    dataset_id: Optional[str] = Query(None),
    current_user: User = Depends(require_permission("issue:view")),
    db: Session = Depends(get_db)
):
    query = db.query(QualityIssue)
    if status_filter:
        query = query.filter(QualityIssue.status == status_filter)
    if severity_filter:
        query = query.filter(QualityIssue.severity == severity_filter)
    if issue_type:
        query = query.filter(QualityIssue.issue_type == issue_type)
    if dataset_id:
        query = query.filter(QualityIssue.dataset_id == dataset_id)

    return query.order_by(QualityIssue.created_at.desc()).limit(200).all()

@router.patch("/issues/{id}", response_model=QualityIssueOut)
def update_quality_issue(
    id: str,
    req: QualityIssueUpdate,
    current_user: User = Depends(require_permission("issue:manage")),
    db: Session = Depends(get_db)
):
    issue = db.query(QualityIssue).filter_by(id=id).first()
    if not issue:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quality issue not found")

    if req.status is not None:
        issue.status = req.status
        if req.status == "resolved":
            issue.resolved_at = datetime.now(timezone.utc)
        elif req.status in ["open", "reopened"]:
            issue.resolved_at = None

    if req.assigned_to is not None:
        issue.assigned_to = req.assigned_to

    if req.resolution_note is not None:
        issue.resolution_note = req.resolution_note

    issue.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(issue)

    log_audit_event(
        db,
        action="issue:update",
        resource_type="quality_issue",
        resource_id=issue.id,
        actor_user_id=current_user.id,
        metadata={"new_status": issue.status, "assigned_to": issue.assigned_to}
    )

    return issue
