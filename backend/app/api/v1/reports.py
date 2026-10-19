from datetime import datetime, timezone
from typing import Any, Dict
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.api.deps import require_permission, get_current_user
from app.db.session import get_db
from app.models import (
    Parcel,
    Dataset,
    ProcessingJob,
    QualityIssue,
    MatchCandidate,
    User,
)

router = APIRouter(prefix="/reports", tags=["Reports & Analytics"])

@router.get("/quality")
def get_quality_report(
    current_user: User = Depends(require_permission("report:view")),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    total_parcels = db.query(Parcel).filter(Parcel.archived_at.is_(None)).count()
    with_geometry = db.query(Parcel).filter(Parcel.geom.isnot(None), Parcel.archived_at.is_(None)).count()
    with_code = db.query(Parcel).filter(Parcel.parcel_code.isnot(None), Parcel.archived_at.is_(None)).count()
    with_reported_area = db.query(Parcel).filter(Parcel.reported_area.isnot(None), Parcel.archived_at.is_(None)).count()
    with_computed_area = db.query(Parcel).filter(Parcel.computed_area.isnot(None), Parcel.archived_at.is_(None)).count()

    # Severity distribution
    severity_counts = (
        db.query(QualityIssue.severity, func.count(QualityIssue.id))
        .group_by(QualityIssue.severity)
        .all()
    )
    severity_map = {sev: count for sev, count in severity_counts}

    # Issue type distribution
    type_counts = (
        db.query(QualityIssue.issue_type, func.count(QualityIssue.id))
        .group_by(QualityIssue.issue_type)
        .all()
    )
    type_map = {itype: count for itype, count in type_counts}

    # Match Candidate distribution
    match_bands = (
        db.query(MatchCandidate.score_band, func.count(MatchCandidate.id))
        .group_by(MatchCandidate.score_band)
        .all()
    )
    band_map = {band: count for band, count in match_bands}

    # Land use distribution
    land_use_counts = (
        db.query(Parcel.land_use, func.count(Parcel.id))
        .filter(Parcel.archived_at.is_(None))
        .group_by(Parcel.land_use)
        .all()
    )
    land_use_map = {lu or "Unspecified": count for lu, count in land_use_counts}

    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "summary": {
            "total_parcels": total_parcels,
            "geometry_validity_percent": round((with_geometry / max(total_parcels, 1)) * 100, 1),
            "identifier_completeness_percent": round((with_code / max(total_parcels, 1)) * 100, 1),
            "area_metrics_completeness_percent": round((with_reported_area / max(total_parcels, 1)) * 100, 1),
        },
        "issues_by_severity": {
            "critical": severity_map.get("critical", 0),
            "error": severity_map.get("error", 0),
            "warning": severity_map.get("warning", 0),
            "info": severity_map.get("info", 0),
        },
        "issues_by_type": type_map,
        "matching_candidate_bands": band_map,
        "land_use_distribution": land_use_map,
    }
