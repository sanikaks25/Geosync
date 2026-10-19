from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import require_permission, get_current_user
from app.db.session import get_db
from app.models import (
    MatchCandidate,
    SourceFeature,
    SourceRecordLink,
    User,
    ProcessingJob,
)
from app.schemas.quality import MatchCandidateOut, MatchCandidateDecision
from app.services.matching.engine import run_candidate_matching_job
from app.services.audit import log_audit_event
from app.db.spatial import geom_to_geojson_dict

router = APIRouter(prefix="/matching", tags=["Intelligent Candidate Matching"])

@router.post("/jobs", status_code=status.HTTP_202_ACCEPTED)
def queue_matching_job(
    dataset_version_id: Optional[str] = Query(None),
    current_user: User = Depends(require_permission("matching:run")),
    db: Session = Depends(get_db)
):
    count_created = run_candidate_matching_job(
        db,
        dataset_version_id=dataset_version_id,
        created_by=current_user.id
    )

    log_audit_event(
        db,
        action="matching:run",
        resource_type="matching",
        actor_user_id=current_user.id,
        metadata={"candidates_found": count_created, "dataset_version_id": dataset_version_id}
    )

    return {
        "status": "succeeded",
        "candidates_created": count_created,
        "message": f"Matching scan complete. {count_created} potential candidate pairs identified."
    }

@router.get("/candidates", response_model=List[MatchCandidateOut])
def list_match_candidates(
    status_filter: Optional[str] = Query(None),
    score_band: Optional[str] = Query(None),
    current_user: User = Depends(require_permission("matching:view")),
    db: Session = Depends(get_db)
):
    query = db.query(MatchCandidate)
    if status_filter:
        query = query.filter(MatchCandidate.status == status_filter)
    if score_band:
        query = query.filter(MatchCandidate.score_band == score_band)

    candidates = query.order_by(MatchCandidate.score.desc()).limit(100).all()

    # Enrich with summary of left and right features
    out = []
    for c in candidates:
        left = db.query(SourceFeature).filter_by(id=c.left_source_feature_id).first()
        right = db.query(SourceFeature).filter_by(id=c.right_source_feature_id).first()

        left_summary = {
            "key": left.source_feature_key if left else "Unknown",
            "attributes": left.attributes if left else {},
            "geometry": geom_to_geojson_dict(left.geom) if left and left.geom else None,
        } if left else None

        right_summary = {
            "key": right.source_feature_key if right else "Unknown",
            "attributes": right.attributes if right else {},
            "geometry": geom_to_geojson_dict(right.geom) if right and right.geom else None,
        } if right else None

        c_dict = {
            "id": c.id,
            "left_source_feature_id": c.left_source_feature_id,
            "right_source_feature_id": c.right_source_feature_id,
            "score": c.score,
            "score_band": c.score_band,
            "evidence": c.evidence,
            "rules_version": c.rules_version,
            "status": c.status,
            "reviewed_by": c.reviewed_by,
            "reviewed_at": c.reviewed_at,
            "decision_note": c.decision_note,
            "created_at": c.created_at,
            "left_feature_summary": left_summary,
            "right_feature_summary": right_summary,
        }
        out.append(MatchCandidateOut(**c_dict))

    return out

@router.post("/candidates/{id}/decision", response_model=MatchCandidateOut)
def decide_match_candidate(
    id: str,
    req: MatchCandidateDecision,
    current_user: User = Depends(require_permission("matching:review")),
    db: Session = Depends(get_db)
):
    candidate = db.query(MatchCandidate).filter_by(id=id).first()
    if not candidate:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Match candidate not found")

    candidate.status = req.decision
    candidate.reviewed_by = current_user.id
    candidate.reviewed_at = datetime.now(timezone.utc)
    candidate.decision_note = req.decision_note

    # If accepted, establish a link between the features
    if req.decision == "accepted":
        # Check if left already has a canonical link
        left_link = db.query(SourceRecordLink).filter_by(source_feature_id=candidate.left_source_feature_id).first()
        canonical_id = left_link.canonical_id if left_link else candidate.left_source_feature_id
        
        # Create link for right feature
        right_link = SourceRecordLink(
            source_feature_id=candidate.right_source_feature_id,
            canonical_type="parcel",
            canonical_id=canonical_id,
            link_type="matched_link",
            match_score=candidate.score,
            evidence=candidate.evidence,
            decision_status="approved",
            decided_by=current_user.id,
            decided_at=datetime.now(timezone.utc),
        )
        db.add(right_link)

    db.commit()
    db.refresh(candidate)

    log_audit_event(
        db,
        action=f"matching:{req.decision}",
        resource_type="match_candidate",
        resource_id=candidate.id,
        actor_user_id=current_user.id,
        outcome=req.decision,
        metadata={"decision_note": req.decision_note, "score": candidate.score}
    )
    left = db.query(SourceFeature).filter_by(id=candidate.left_source_feature_id).first()
    right = db.query(SourceFeature).filter_by(id=candidate.right_source_feature_id).first()

    return MatchCandidateOut(
        id=candidate.id,
        left_source_feature_id=candidate.left_source_feature_id,
        right_source_feature_id=candidate.right_source_feature_id,
        score=candidate.score,
        score_band=candidate.score_band,
        evidence=candidate.evidence,
        rules_version=candidate.rules_version,
        status=candidate.status,
        reviewed_by=candidate.reviewed_by,
        reviewed_at=candidate.reviewed_at,
        decision_note=candidate.decision_note,
        created_at=candidate.created_at,
        left_feature_summary={"key": left.source_feature_key if left else "Unknown"} if left else None,
        right_feature_summary={"key": right.source_feature_key if right else "Unknown"} if right else None,
    )
