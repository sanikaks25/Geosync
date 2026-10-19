from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.api.deps import require_permission
from app.db.session import get_db
from app.models import (
    Parcel,
    Dataset,
    ProcessingJob,
    QualityIssue,
    MatchCandidate,
    ChangeProposal,
    AuditEvent,
    Layer,
    User,
)
from app.schemas.governance import DashboardSummary

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

@router.get("/summary", response_model=DashboardSummary)
def get_dashboard_summary(
    current_user: User = Depends(require_permission("dashboard:view")),
    db: Session = Depends(get_db)
):
    total_parcels = db.query(Parcel).filter(Parcel.archived_at.is_(None)).count()
    total_datasets = db.query(Dataset).filter(Dataset.archived_at.is_(None)).count()
    open_quality_issues = db.query(QualityIssue).filter(QualityIssue.status.in_(["open", "assigned", "in_review"])).count()
    pending_match_candidates = db.query(MatchCandidate).filter(MatchCandidate.status == "pending").count()
    pending_change_proposals = db.query(ChangeProposal).filter(ChangeProposal.status == "pending").count()
    total_audit_events = db.query(AuditEvent).count()

    # Calculate real quality metrics
    parcels_with_geom = db.query(Parcel).filter(Parcel.geom.isnot(None), Parcel.archived_at.is_(None)).count()
    parcels_with_code = db.query(Parcel).filter(Parcel.parcel_code.isnot(None), Parcel.archived_at.is_(None)).count()
    
    geom_validity_pct = round((parcels_with_geom / max(total_parcels, 1)) * 100, 1)
    code_completeness_pct = round((parcels_with_code / max(total_parcels, 1)) * 100, 1)

    # Recent processing jobs
    jobs = (
        db.query(ProcessingJob)
        .order_by(ProcessingJob.created_at.desc())
        .limit(5)
        .all()
    )
    recent_jobs = [
        {
            "id": j.id,
            "job_type": j.job_type,
            "status": j.status,
            "progress": j.progress,
            "dataset_id": j.dataset_id,
            "created_at": j.created_at.isoformat() if j.created_at else None,
            "completed_at": j.completed_at.isoformat() if j.completed_at else None,
            "counts": j.counts_json or {},
            "error_summary": j.error_summary,
        }
        for j in jobs
    ]

    # Recent quality issues
    issues = (
        db.query(QualityIssue)
        .order_by(QualityIssue.created_at.desc())
        .limit(5)
        .all()
    )
    recent_issues = [
        {
            "id": i.id,
            "issue_type": i.issue_type,
            "severity": i.severity,
            "title": i.title,
            "status": i.status,
            "created_at": i.created_at.isoformat() if i.created_at else None,
        }
        for i in issues
    ]

    # Active layers
    layers = db.query(Layer).filter(Layer.is_enabled == True).all()
    layers_summary = [
        {
            "id": l.id,
            "name": l.name,
            "layer_type": l.layer_type,
            "dataset_id": l.dataset_id,
            "style": l.style,
        }
        for l in layers
    ]

    return DashboardSummary(
        total_parcels=total_parcels,
        total_datasets=total_datasets,
        open_quality_issues=open_quality_issues,
        pending_match_candidates=pending_match_candidates,
        pending_change_proposals=pending_change_proposals,
        total_audit_events=total_audit_events,
        quality_metrics={
            "geometry_validity_percent": geom_validity_pct,
            "identifier_completeness_percent": code_completeness_pct,
            "open_issues_count": open_quality_issues,
            "pending_matches_count": pending_match_candidates,
        },
        recent_jobs=recent_jobs,
        recent_issues=recent_issues,
        layers_summary=layers_summary,
    )
